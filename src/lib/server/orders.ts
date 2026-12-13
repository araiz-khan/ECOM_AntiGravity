import crypto from "crypto";
import { getAdminDb } from "@/lib/firebase/admin";
import { DEFAULT_SHIPPING_SETTINGS, isValidPakistaniPhone } from "@/lib/constants";
import { calculateOrderTotals, validateCouponForSubtotal } from "@/lib/pricing";
import { getCourierAdapter } from "@/lib/shipping/couriers";
import { generateMetaEventId, sendMetaCapiEvent } from "@/lib/meta/events";
import { recordAuditLog } from "@/lib/server/audit";
import { sendUserNotification } from "@/lib/server/notifications";
import type {
  Coupon,
  CourierProvider,
  Order,
  OrderCustomerInfo,
  OrderItem,
  OrderStatus,
  Product,
  ShippingSettings,
} from "@/types";

export interface CreateOrderInput {
  idempotencyKey: string;
  userId?: string | null;
  customer: OrderCustomerInfo;
  items: Array<{
    productId: string;
    variantId: string;
    quantity: number;
  }>;
  couponCode?: string | null;
  metaEventId?: string;
  clientIp?: string;
  userAgent?: string;
  fbp?: string;
  fbc?: string;
  eventSourceUrl?: string;
}

export class OrderValidationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function createOrderTransaction(input: CreateOrderInput): Promise<{
  order: Order;
  duplicate: boolean;
}> {
  if (!input.idempotencyKey || input.idempotencyKey.trim().length < 8) {
    throw new OrderValidationError("Valid idempotencyKey is required.");
  }
  if (!input.items || input.items.length === 0) {
    throw new OrderValidationError("Order must contain at least one item.");
  }
  if (!input.customer?.fullName?.trim() || input.customer.fullName.trim().length < 2) {
    throw new OrderValidationError("Customer full name is required.");
  }
  if (!isValidPakistaniPhone(input.customer.phone || "")) {
    throw new OrderValidationError("Please enter a valid Pakistani phone number.");
  }
  if (!input.customer?.address?.trim() || input.customer.address.trim().length < 5) {
    throw new OrderValidationError("Complete delivery address is required.");
  }
  if (!input.customer?.city?.trim()) {
    throw new OrderValidationError("Delivery city is required.");
  }

  const db = getAdminDb();
  const idempotencyDocRef = db.collection("idempotencyKeys").doc(input.idempotencyKey.trim());
  const nowIso = new Date().toISOString();
  const eventId = input.metaEventId || generateMetaEventId("purchase");

  // Deduplicate repeated items by (productId, variantId)
  const mergedRequests = new Map<string, { productId: string; variantId: string; quantity: number }>();
  for (const rawItem of input.items) {
    const qty = Math.floor(Number(rawItem.quantity));
    if (!rawItem.productId || !rawItem.variantId || qty <= 0 || qty > 50) {
      throw new OrderValidationError("Invalid product quantity requested.");
    }
    const key = `${rawItem.productId}::${rawItem.variantId}`;
    const existing = mergedRequests.get(key);
    if (existing) {
      existing.quantity += qty;
    } else {
      mergedRequests.set(key, {
        productId: rawItem.productId,
        variantId: rawItem.variantId,
        quantity: qty,
      });
    }
  }

  const result = await db.runTransaction(async (tx) => {
    // 1. Check idempotency key inside transaction
    const idemSnap = await tx.get(idempotencyDocRef);
    if (idemSnap.exists) {
      const existingOrderId = idemSnap.data()?.orderId as string | undefined;
      if (existingOrderId) {
        const existingOrderSnap = await tx.get(db.collection("orders").doc(existingOrderId));
        if (existingOrderSnap.exists) {
          return {
            order: { id: existingOrderSnap.id, ...existingOrderSnap.data() } as Order,
            duplicate: true,
          };
        }
      }
    }

    // 2. Load shipping settings
    const shippingSnap = await tx.get(db.collection("settings").doc("shipping"));
    const shippingSettings: ShippingSettings = shippingSnap.exists
      ? ({ ...DEFAULT_SHIPPING_SETTINGS, ...shippingSnap.data() } as ShippingSettings)
      : DEFAULT_SHIPPING_SETTINGS;

    // 3. Load coupon if provided
    let couponDocId: string | null = null;
    let couponData: Coupon | null = null;
    const normalizedCode = input.couponCode?.trim().toUpperCase();
    if (normalizedCode) {
      const couponQuery = await tx.get(
        db.collection("coupons").where("code", "==", normalizedCode).limit(1)
      );
      if (couponQuery.empty) {
        throw new OrderValidationError(`Coupon "${normalizedCode}" does not exist.`);
      }
      const cSnap = couponQuery.docs[0];
      couponDocId = cSnap.id;
      couponData = { id: cSnap.id, ...cSnap.data() } as Coupon;
    }

    // 4. Load all referenced products (deduplicated)
    const uniqueProductIds = Array.from(
      new Set(Array.from(mergedRequests.values()).map((i) => i.productId))
    );
    const productDocs = new Map<string, Product>();
    for (const pid of uniqueProductIds) {
      const pSnap = await tx.get(db.collection("products").doc(pid));
      if (!pSnap.exists) {
        throw new OrderValidationError("One or more requested products no longer exist.", 404);
      }
      const pData = { id: pSnap.id, ...pSnap.data() } as Product;
      if (pData.status !== "active") {
        throw new OrderValidationError(`"${pData.title}" is currently unavailable.`);
      }
      productDocs.set(pid, pData);
    }

    // 5. Validate stock and compute authoritative unit prices from DB
    const orderItems: OrderItem[] = [];
    const movementsToCreate: Array<{
      productId: string;
      variantId: string;
      productTitle: string;
      sku: string;
      quantityDelta: number;
      previousStock: number;
      newStock: number;
    }> = [];

    for (const reqItem of mergedRequests.values()) {
      const product = productDocs.get(reqItem.productId)!;
      const variantIndex = product.variants.findIndex((v) => v.id === reqItem.variantId);
      if (variantIndex === -1) {
        throw new OrderValidationError(
          `Selected option for "${product.title}" is no longer available.`
        );
      }
      const variant = product.variants[variantIndex];
      if (variant.stock < reqItem.quantity) {
        throw new OrderValidationError(
          `Insufficient stock for "${product.title}" (${variant.size} / ${variant.color}). Only ${variant.stock} remaining.`,
          409
        );
      }

      const basePrice =
        typeof variant.priceOverride === "number" && variant.priceOverride > 0
          ? variant.priceOverride
          : product.price;
      const effectivePrice =
        product.discountedPrice &&
        product.discountedPrice > 0 &&
        product.discountedPrice < basePrice
          ? product.discountedPrice
          : basePrice;

      const primaryImg =
        product.images.find((img) => img.isPrimary)?.url || product.images[0]?.url || "";

      orderItems.push({
        productId: product.id,
        variantId: variant.id,
        title: product.title,
        slug: product.slug,
        sku: variant.sku || product.sku,
        size: variant.size,
        color: variant.color,
        unitPrice: effectivePrice,
        originalPrice: basePrice,
        quantity: reqItem.quantity,
        imageUrl: primaryImg,
      });

      const previousStock = variant.stock;
      const newStock = previousStock - reqItem.quantity;
      product.variants[variantIndex] = { ...variant, stock: newStock };
      product.totalStock = product.variants.reduce((sum, v) => sum + Math.max(0, v.stock), 0);
      product.salesCount = (product.salesCount || 0) + reqItem.quantity;

      movementsToCreate.push({
        productId: product.id,
        variantId: variant.id,
        productTitle: product.title,
        sku: variant.sku || product.sku,
        quantityDelta: -reqItem.quantity,
        previousStock,
        newStock,
      });
    }

    // 6. Validate coupon against authoritative subtotal
    const subtotalCheck = orderItems.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
    if (couponData) {
      const couponCheck = validateCouponForSubtotal(couponData, subtotalCheck);
      if (!couponCheck.valid) {
        throw new OrderValidationError(couponCheck.reason || "Invalid coupon.");
      }
    }

    const pricing = calculateOrderTotals({
      items: orderItems,
      city: input.customer.city,
      coupon: couponData,
      shippingSettings,
    });

    // 7. Create unique Order document & Order Number
    const orderRef = db.collection("orders").doc();
    const shortRandom = crypto.randomBytes(2).toString("hex").toUpperCase();
    const dateStamp = nowIso.slice(2, 10).replace(/-/g, "");
    const orderNumber = `KA-${dateStamp}-${shortRandom}`;

    const newOrder: Order = {
      id: orderRef.id,
      orderNumber,
      idempotencyKey: input.idempotencyKey.trim(),
      userId: input.userId || null,
      customer: {
        fullName: input.customer.fullName.trim(),
        phone: input.customer.phone.trim(),
        email: input.customer.email?.trim() || "",
        address: input.customer.address.trim(),
        city: input.customer.city.trim(),
        postalCode: input.customer.postalCode?.trim() || "",
        notes: input.customer.notes?.trim() || "",
      },
      items: orderItems,
      subtotal: pricing.subtotal,
      discountAmount: pricing.discountAmount,
      couponCode: couponData ? couponData.code : null,
      shippingFee: pricing.shippingFee,
      total: pricing.total,
      paymentMethod: "cod",
      paymentStatus: "unpaid",
      status: "Pending",
      statusHistory: [
        {
          status: "Pending",
          timestamp: nowIso,
          note: "Order placed via Cash on Delivery.",
          updatedBy: input.userId || "customer",
        },
      ],
      courier: {
        provider: shippingSettings.defaultCourier || "TCS",
        shipmentStatus: "Pending Booking",
      },
      cancellationRequest: null,
      metaEventId: eventId,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    // 8. Commit all writes atomically
    tx.set(orderRef, newOrder);
    tx.set(idempotencyDocRef, {
      orderId: orderRef.id,
      orderNumber,
      createdAt: nowIso,
    });

    for (const product of productDocs.values()) {
      tx.update(db.collection("products").doc(product.id), {
        variants: product.variants,
        totalStock: product.totalStock,
        salesCount: product.salesCount,
        updatedAt: nowIso,
      });
    }

    for (const mov of movementsToCreate) {
      const invId = `${mov.productId}_${mov.variantId}`;
      tx.set(
        db.collection("inventory").doc(invId),
        {
          id: invId,
          productId: mov.productId,
          variantId: mov.variantId,
          productTitle: mov.productTitle,
          sku: mov.sku,
          stock: mov.newStock,
          updatedAt: nowIso,
        },
        { merge: true }
      );

      const movRef = db.collection("inventoryMovements").doc();
      tx.set(movRef, {
        id: movRef.id,
        productId: mov.productId,
        variantId: mov.variantId,
        productTitle: mov.productTitle,
        sku: mov.sku,
        type: "out",
        quantityDelta: mov.quantityDelta,
        previousStock: mov.previousStock,
        newStock: mov.newStock,
        reason: `Order ${orderNumber}`,
        referenceId: orderRef.id,
        performedBy: input.userId || "checkout",
        createdAt: nowIso,
      });
    }

    if (couponDocId && couponData) {
      tx.update(db.collection("coupons").doc(couponDocId), {
        usedCount: (couponData.usedCount || 0) + 1,
        updatedAt: nowIso,
      });
    }

    if (input.userId) {
      const userRef = db.collection("users").doc(input.userId);
      const userSnap = await tx.get(userRef);
      if (userSnap.exists) {
        const uData = userSnap.data() || {};
        tx.update(userRef, {
          totalSpent: (uData.totalSpent || 0) + newOrder.total,
          orderCount: (uData.orderCount || 0) + 1,
          updatedAt: nowIso,
        });
      }
    }

    return { order: newOrder, duplicate: false };
  });

  // Post-transaction non-blocking side effects (Meta CAPI + FCM / In-App notification)
  if (!result.duplicate) {
    const order = result.order;
    const nameParts = order.customer.fullName.split(" ");
    const firstName = nameParts[0];
    const lastName = nameParts.slice(1).join(" ") || undefined;

    // Fetch Meta CAPI credentials from private settings if not in env
    let pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID;
    let capiToken = process.env.META_CONVERSIONS_API_TOKEN;
    let testEventCode = process.env.META_TEST_EVENT_CODE;

    try {
      const [metaPubSnap, metaPrivSnap] = await Promise.all([
        db.collection("settings").doc("meta").get(),
        db.collection("settingsPrivate").doc("meta").get(),
      ]);
      if (metaPubSnap.exists) {
        pixelId = metaPubSnap.data()?.pixelId || pixelId;
        testEventCode = metaPubSnap.data()?.testEventCode || testEventCode;
      }
      if (metaPrivSnap.exists) {
        capiToken = metaPrivSnap.data()?.capiAccessToken || capiToken;
      }
    } catch {
      // Fallback to env vars
    }

    // Send Meta Purchase CAPI event once per genuine order
    sendMetaCapiEvent({
      eventName: "Purchase",
      eventId: order.metaEventId || eventId,
      eventSourceUrl: input.eventSourceUrl,
      pixelId,
      accessToken: capiToken,
      testEventCode,
      userData: {
        email: order.customer.email,
        phone: order.customer.phone,
        firstName,
        lastName,
        city: order.customer.city,
        country: "pk",
        clientIpAddress: input.clientIp,
        clientUserAgent: input.userAgent,
        fbp: input.fbp,
        fbc: input.fbc,
      },
      customData: {
        currency: "PKR",
        value: order.total,
        order_id: order.orderNumber,
        content_type: "product",
        content_ids: order.items.map((i) => i.productId),
        contents: order.items.map((i) => ({
          id: i.productId,
          quantity: i.quantity,
          item_price: i.unitPrice,
        })),
        num_items: order.items.reduce((s, i) => s + i.quantity, 0),
      },
    }).catch((err) => console.error("Meta CAPI Purchase dispatch error:", err));

    if (order.userId) {
      sendUserNotification({
        userId: order.userId,
        title: `Order ${order.orderNumber} Confirmed`,
        body: `Thank you ${firstName}! Your COD order of Rs. ${order.total.toLocaleString(
          "en-PK"
        )} has been received.`,
        type: "order",
        link: `/account/orders/${order.id}`,
      }).catch(() => {});
    }
  }

  return result;
}

const RESTOCK_STATUSES: OrderStatus[] = ["Cancelled", "Returned", "Refunded"];

export async function updateOrderStatusTransaction(params: {
  orderId: string;
  nextStatus: OrderStatus;
  note?: string;
  courierProvider?: CourierProvider;
  trackingNumber?: string;
  actorId: string;
  actorEmail: string;
  actorRole: string;
}): Promise<Order> {
  const db = getAdminDb();
  const nowIso = new Date().toISOString();
  const orderRef = db.collection("orders").doc(params.orderId);

  const updatedOrder = await db.runTransaction(async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists) {
      throw new OrderValidationError("Order not found.", 404);
    }
    const order = { id: snap.id, ...snap.data() } as Order;
    const prevStatus = order.status;

    const wasRestocked = RESTOCK_STATUSES.includes(prevStatus);
    const willBeRestocked = RESTOCK_STATUSES.includes(params.nextStatus);

    // Restore inventory once when transitioning into Cancelled/Returned/Refunded
    if (!wasRestocked && willBeRestocked) {
      const uniquePids = Array.from(new Set(order.items.map((i) => i.productId)));
      const prodMap = new Map<string, Product>();
      for (const pid of uniquePids) {
        const pSnap = await tx.get(db.collection("products").doc(pid));
        if (pSnap.exists) {
          prodMap.set(pid, { id: pSnap.id, ...pSnap.data() } as Product);
        }
      }

      for (const item of order.items) {
        const product = prodMap.get(item.productId);
        if (!product) continue;
        const vIdx = product.variants.findIndex((v) => v.id === item.variantId);
        if (vIdx === -1) continue;
        const prevStock = product.variants[vIdx].stock;
        const nextStock = prevStock + item.quantity;
        product.variants[vIdx] = { ...product.variants[vIdx], stock: nextStock };
        product.totalStock = product.variants.reduce((sum, v) => sum + Math.max(0, v.stock), 0);

        const invId = `${item.productId}_${item.variantId}`;
        tx.set(
          db.collection("inventory").doc(invId),
          { stock: nextStock, updatedAt: nowIso },
          { merge: true }
        );
        const movRef = db.collection("inventoryMovements").doc();
        tx.set(movRef, {
          id: movRef.id,
          productId: item.productId,
          variantId: item.variantId,
          productTitle: item.title,
          sku: item.sku,
          type: "release",
          quantityDelta: item.quantity,
          previousStock: prevStock,
          newStock: nextStock,
          reason: `Order ${order.orderNumber} marked ${params.nextStatus}`,
          referenceId: order.id,
          performedBy: params.actorEmail,
          createdAt: nowIso,
        });
      }

      for (const product of prodMap.values()) {
        tx.update(db.collection("products").doc(product.id), {
          variants: product.variants,
          totalStock: product.totalStock,
          updatedAt: nowIso,
        });
      }
    }

    let nextCourier = order.courier || null;
    if (params.courierProvider || params.trackingNumber) {
      const provider = params.courierProvider || order.courier?.provider || "TCS";
      const adapter = getCourierAdapter(provider);
      const booking = await adapter.bookShipment(order, params.trackingNumber);
      nextCourier = {
        provider,
        trackingNumber: booking.trackingNumber,
        trackingUrl: booking.trackingUrl,
        shipmentStatus:
          params.nextStatus === "Delivered"
            ? "Delivered"
            : params.nextStatus === "Shipped" || params.nextStatus === "Out for delivery"
            ? "In Transit"
            : booking.shipmentStatus,
        bookedAt: order.courier?.bookedAt || booking.bookedAt,
        shippedAt:
          params.nextStatus === "Shipped"
            ? order.courier?.shippedAt || nowIso
            : order.courier?.shippedAt,
        deliveredAt:
          params.nextStatus === "Delivered" ? nowIso : order.courier?.deliveredAt,
      };
    }

    const nextPaymentStatus =
      params.nextStatus === "Delivered"
        ? "paid"
        : params.nextStatus === "Refunded"
        ? "refunded"
        : order.paymentStatus;

    const historyEntry = {
      status: params.nextStatus,
      timestamp: nowIso,
      note: params.note || `Status updated from ${prevStatus} to ${params.nextStatus}.`,
      updatedBy: params.actorEmail,
    };

    const updated: Order = {
      ...order,
      status: params.nextStatus,
      paymentStatus: nextPaymentStatus,
      courier: nextCourier,
      statusHistory: [...(order.statusHistory || []), historyEntry],
      updatedAt: nowIso,
    };

    tx.update(orderRef, {
      status: updated.status,
      paymentStatus: updated.paymentStatus,
      courier: updated.courier,
      statusHistory: updated.statusHistory,
      updatedAt: updated.updatedAt,
    });

    return updated;
  });

  await recordAuditLog({
    actorId: params.actorId,
    actorEmail: params.actorEmail,
    actorRole: params.actorRole,
    action: "order.status_updated",
    resourceType: "order",
    resourceId: updatedOrder.id,
    details: {
      orderNumber: updatedOrder.orderNumber,
      status: params.nextStatus,
      trackingNumber: updatedOrder.courier?.trackingNumber,
    },
  });

  if (updatedOrder.userId) {
    sendUserNotification({
      userId: updatedOrder.userId,
      title: `Order ${updatedOrder.orderNumber}: ${updatedOrder.status}`,
      body: params.note || `Your order status is now ${updatedOrder.status}.`,
      type: "order",
      link: `/account/orders/${updatedOrder.id}`,
    }).catch(() => {});
  }

  return updatedOrder;
}
