import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import type { Order } from "@/types";

export async function POST(req: NextRequest) {
  try {
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json({ error: "Database not configured." }, { status: 503 });
    }

    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = await enforceRateLimit({
      key: `track_order_${ip}`,
      maxRequests: 20,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many tracking requests." }, { status: 429 });
    }

    const body = await req.json();
    const orderNumber = typeof body?.orderNumber === "string" ? body.orderNumber.trim().toUpperCase() : "";
    const phone = typeof body?.phone === "string" ? body.phone.replace(/\D/g, "").slice(-10) : "";

    if (!orderNumber || phone.length < 7) {
      return NextResponse.json(
        { error: "Please provide both your Order Number and Phone Number." },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const snap = await db
      .collection("orders")
      .where("orderNumber", "==", orderNumber)
      .limit(1)
      .get();

    if (snap.empty) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const order = { id: snap.docs[0].id, ...snap.docs[0].data() } as Order;
    const orderPhoneTail = order.customer.phone.replace(/\D/g, "").slice(-10);

    if (orderPhoneTail !== phone) {
      return NextResponse.json(
        { error: "Phone number does not match this order." },
        { status: 403 }
      );
    }

    // Return sanitized tracking summary without exposing sensitive internal fields
    return NextResponse.json({
      order: {
        id: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        statusHistory: order.statusHistory,
        courier: order.courier,
        items: order.items,
        subtotal: order.subtotal,
        discountAmount: order.discountAmount,
        shippingFee: order.shippingFee,
        total: order.total,
        city: order.customer.city,
        createdAt: order.createdAt,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Tracking lookup failed." },
      { status: 500 }
    );
  }
}
