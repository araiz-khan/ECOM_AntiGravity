import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { AuthError, requireStaffPermission } from "@/lib/server/auth";
import { recordAuditLog } from "@/lib/server/audit";
import type { Coupon } from "@/types";

export async function GET(req: NextRequest) {
  try {
    await requireStaffPermission(req, "marketing:read");
    if (!isFirebaseAdminConfigured()) return NextResponse.json({ coupons: [] });
    const db = getAdminDb();
    const snap = await db.collection("coupons").orderBy("createdAt", "desc").get();
    return NextResponse.json({
      coupons: snap.docs.map((d) => ({ id: d.id, ...d.data() } as Coupon)),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to fetch coupons." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireStaffPermission(req, "marketing:write");
    const body = await req.json();
    const code = String(body?.code || "").trim().toUpperCase();
    const value = Number(body?.value || 0);
    if (!code || value <= 0) {
      return NextResponse.json({ error: "Valid coupon code and value required." }, { status: 400 });
    }

    const db = getAdminDb();
    const existing = await db.collection("coupons").where("code", "==", code).limit(1).get();
    if (!existing.empty) {
      return NextResponse.json({ error: "Coupon code already exists." }, { status: 409 });
    }

    const nowIso = new Date().toISOString();
    const docRef = db.collection("coupons").doc();
    const coupon: Coupon = {
      id: docRef.id,
      code,
      description: String(body.description || "").trim(),
      type: body.type === "fixed" ? "fixed" : "percentage",
      value,
      minOrderAmount: Math.max(0, Number(body.minOrderAmount || 0)),
      maxDiscount: body.maxDiscount ? Number(body.maxDiscount) : null,
      usageLimit: body.usageLimit ? Number(body.usageLimit) : null,
      usedCount: 0,
      expiresAt: body.expiresAt || null,
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await docRef.set(coupon);
    await recordAuditLog({
      actorId: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.staff.role,
      action: "coupon.created",
      resourceType: "coupon",
      resourceId: coupon.id,
      details: { code: coupon.code, type: coupon.type, value: coupon.value },
    });

    return NextResponse.json({ coupon }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to create coupon." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const actor = await requireStaffPermission(req, "marketing:write");
    const body = await req.json();
    const id = String(body?.id || "");
    if (!id) return NextResponse.json({ error: "Coupon id required." }, { status: 400 });

    const db = getAdminDb();
    await db.collection("coupons").doc(id).update({
      isActive: Boolean(body.isActive),
      updatedAt: new Date().toISOString(),
    });
    await recordAuditLog({
      actorId: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.staff.role,
      action: "coupon.toggled",
      resourceType: "coupon",
      resourceId: id,
      details: { isActive: Boolean(body.isActive) },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update coupon." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const actor = await requireStaffPermission(req, "marketing:write");
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Coupon id required." }, { status: 400 });

    const db = getAdminDb();
    await db.collection("coupons").doc(id).delete();
    await recordAuditLog({
      actorId: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.staff.role,
      action: "coupon.deleted",
      resourceType: "coupon",
      resourceId: id,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete coupon." }, { status: 500 });
  }
}
