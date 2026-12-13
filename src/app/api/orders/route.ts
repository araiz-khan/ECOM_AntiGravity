import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { AuthError, getOptionalActor, requireStaffPermission } from "@/lib/server/auth";
import { createOrderTransaction, OrderValidationError } from "@/lib/server/orders";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import type { Order } from "@/types";

export async function GET(req: NextRequest) {
  try {
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json({ orders: [] });
    }

    const db = getAdminDb();
    const scope = req.nextUrl.searchParams.get("scope");

    if (scope === "admin") {
      await requireStaffPermission(req, "orders:read");
      const statusFilter = req.nextUrl.searchParams.get("status");
      const search = req.nextUrl.searchParams.get("q")?.trim().toLowerCase();

      const snap = await db.collection("orders").orderBy("createdAt", "desc").limit(300).get();
      let orders = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Order));

      if (statusFilter && statusFilter !== "all") {
        orders = orders.filter((o) => o.status === statusFilter);
      }
      if (search) {
        orders = orders.filter(
          (o) =>
            o.orderNumber.toLowerCase().includes(search) ||
            o.customer.fullName.toLowerCase().includes(search) ||
            o.customer.phone.toLowerCase().includes(search) ||
            (o.customer.email || "").toLowerCase().includes(search)
        );
      }
      return NextResponse.json({ orders });
    }

    // Customer's own orders
    const actor = await getOptionalActor(req);
    if (!actor) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const snap = await db
      .collection("orders")
      .where("userId", "==", actor.uid)
      .orderBy("createdAt", "desc")
      .limit(100)
      .get();

    const orders = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Order));
    return NextResponse.json({ orders });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch orders." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json(
        { error: "Firebase Admin SDK is not configured. Please complete environment setup." },
        { status: 503 }
      );
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const rl = await enforceRateLimit({
      key: `create_order_${ip}`,
      maxRequests: 15,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many checkout attempts. Please wait a minute and try again." },
        { status: 429 }
      );
    }

    const actor = await getOptionalActor(req);
    const body = await req.json();

    const fbpCookie = req.cookies.get("_fbp")?.value;
    const fbcCookie = req.cookies.get("_fbc")?.value;

    const { order, duplicate } = await createOrderTransaction({
      idempotencyKey: body.idempotencyKey,
      userId: actor?.uid || null,
      customer: body.customer,
      items: body.items,
      couponCode: body.couponCode,
      metaEventId: body.metaEventId,
      clientIp: ip !== "unknown" ? ip : undefined,
      userAgent: req.headers.get("user-agent") || undefined,
      fbp: fbpCookie,
      fbc: fbcCookie,
      eventSourceUrl: body.eventSourceUrl,
    });

    return NextResponse.json({ order, duplicate }, { status: duplicate ? 200 : 201 });
  } catch (err) {
    if (err instanceof OrderValidationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Order placement failed." },
      { status: 500 }
    );
  }
}
