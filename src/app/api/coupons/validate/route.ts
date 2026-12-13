import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { validateCouponForSubtotal } from "@/lib/pricing";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import type { Coupon } from "@/types";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = await enforceRateLimit({
      key: `coupon_${ip}`,
      maxRequests: 25,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many coupon attempts. Please wait a minute." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const code = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
    const subtotal = Number(body?.subtotal || 0);

    if (!code) {
      return NextResponse.json({ error: "Please enter a coupon code." }, { status: 400 });
    }

    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json(
        { error: "Backend database is not configured yet." },
        { status: 503 }
      );
    }

    const db = getAdminDb();
    const snap = await db.collection("coupons").where("code", "==", code).limit(1).get();
    if (snap.empty) {
      return NextResponse.json({ valid: false, error: "Invalid coupon code." }, { status: 404 });
    }

    const coupon = { id: snap.docs[0].id, ...snap.docs[0].data() } as Coupon;
    const validation = validateCouponForSubtotal(coupon, subtotal);

    if (!validation.valid) {
      return NextResponse.json({ valid: false, error: validation.reason }, { status: 400 });
    }

    return NextResponse.json({
      valid: true,
      code: coupon.code,
      type: coupon.type,
      value: coupon.value,
      discountAmount: validation.discountAmount,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Coupon validation failed." },
      { status: 500 }
    );
  }
}
