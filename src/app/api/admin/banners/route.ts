import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { AuthError, requireStaffPermission } from "@/lib/server/auth";
import { recordAuditLog } from "@/lib/server/audit";
import type { Banner } from "@/types";

export async function GET(req: NextRequest) {
  try {
    await requireStaffPermission(req, "marketing:read");
    if (!isFirebaseAdminConfigured()) return NextResponse.json({ banners: [] });
    const db = getAdminDb();
    const snap = await db.collection("banners").orderBy("sortOrder", "asc").get();
    return NextResponse.json({
      banners: snap.docs.map((d) => ({ id: d.id, ...d.data() } as Banner)),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load banners." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireStaffPermission(req, "marketing:write");
    const body = await req.json();
    const title = String(body?.title || "").trim();
    const imageUrl = String(body?.imageUrl || "").trim();
    if (!title || !imageUrl) {
      return NextResponse.json({ error: "Title and imageUrl are required." }, { status: 400 });
    }

    const db = getAdminDb();
    const docRef = db.collection("banners").doc();
    const banner: Banner = {
      id: docRef.id,
      title,
      subtitle: String(body.subtitle || "").trim(),
      badgeText: String(body.badgeText || "").trim(),
      ctaText: String(body.ctaText || "Shop Collection").trim(),
      ctaLink: String(body.ctaLink || "/shop").trim(),
      imageUrl,
      publicId: String(body.publicId || ""),
      placement: body.placement === "promo" ? "promo" : "hero",
      sortOrder: Number(body.sortOrder || 0),
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
      createdAt: new Date().toISOString(),
    };

    await docRef.set(banner);
    await recordAuditLog({
      actorId: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.staff.role,
      action: "banner.created",
      resourceType: "banner",
      resourceId: banner.id,
      details: { title: banner.title },
    });

    return NextResponse.json({ banner }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to create banner." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const actor = await requireStaffPermission(req, "marketing:write");
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Banner id required." }, { status: 400 });

    const db = getAdminDb();
    await db.collection("banners").doc(id).delete();
    await recordAuditLog({
      actorId: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.staff.role,
      action: "banner.deleted",
      resourceType: "banner",
      resourceId: id,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete banner." }, { status: 500 });
  }
}
