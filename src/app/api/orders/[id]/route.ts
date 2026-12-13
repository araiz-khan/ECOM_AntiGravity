import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { AuthError, requireAuthenticatedUser, requireStaffPermission } from "@/lib/server/auth";
import { OrderValidationError, updateOrderStatusTransaction } from "@/lib/server/orders";
import { ORDER_STATUSES, type CourierProvider, type Order, type OrderStatus } from "@/types";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json({ error: "Database not configured." }, { status: 503 });
    }
    const { id } = await context.params;
    const actor = await requireAuthenticatedUser(req);
    const db = getAdminDb();
    const snap = await db.collection("orders").doc(id).get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    const order = { id: snap.id, ...snap.data() } as Order;

    const isOwner = order.userId && order.userId === actor.uid;
    const canReadAll = Boolean(actor.staff && actor.staff.isActive);

    if (!isOwner && !canReadAll) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }

    return NextResponse.json({ order });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load order." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json({ error: "Database not configured." }, { status: 503 });
    }
    const { id } = await context.params;
    const body = await req.json();

    // Customer cancellation request path
    if (body?.action === "request_cancellation") {
      const actor = await requireAuthenticatedUser(req);
      const db = getAdminDb();
      const orderRef = db.collection("orders").doc(id);
      const snap = await orderRef.get();
      if (!snap.exists) {
        return NextResponse.json({ error: "Order not found." }, { status: 404 });
      }
      const order = { id: snap.id, ...snap.data() } as Order;
      if (order.userId !== actor.uid) {
        return NextResponse.json({ error: "Forbidden." }, { status: 403 });
      }
      if (!["Pending", "Confirmed"].includes(order.status)) {
        return NextResponse.json(
          { error: `Orders in "${order.status}" status cannot be cancelled online.` },
          { status: 400 }
        );
      }
      const reason = typeof body.reason === "string" && body.reason.trim()
        ? body.reason.trim()
        : "Customer requested cancellation";
      const nowIso = new Date().toISOString();

      await orderRef.update({
        cancellationRequest: {
          requested: true,
          reason,
          requestedAt: nowIso,
          resolved: false,
        },
        updatedAt: nowIso,
      });

      const updatedSnap = await orderRef.get();
      return NextResponse.json({ order: { id: updatedSnap.id, ...updatedSnap.data() } });
    }

    // Admin status & courier update path
    const staffActor = await requireStaffPermission(req, "orders:write");
    const nextStatus = body?.status as OrderStatus;
    if (!ORDER_STATUSES.includes(nextStatus)) {
      return NextResponse.json({ error: "Invalid order status." }, { status: 400 });
    }

    const updatedOrder = await updateOrderStatusTransaction({
      orderId: id,
      nextStatus,
      note: typeof body.note === "string" ? body.note : undefined,
      courierProvider: body.courierProvider as CourierProvider | undefined,
      trackingNumber: typeof body.trackingNumber === "string" ? body.trackingNumber : undefined,
      actorId: staffActor.uid,
      actorEmail: staffActor.email,
      actorRole: staffActor.staff.role,
    });

    return NextResponse.json({ order: updatedOrder });
  } catch (err) {
    if (err instanceof AuthError || err instanceof OrderValidationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update order." },
      { status: 500 }
    );
  }
}
