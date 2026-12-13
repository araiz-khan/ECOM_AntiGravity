import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { slugify } from "@/lib/constants";
import { AuthError, requireStaffPermission } from "@/lib/server/auth";
import { recordAuditLog } from "@/lib/server/audit";
import type { Category } from "@/types";

export async function GET(req: NextRequest) {
  try {
    await requireStaffPermission(req, "products:read");
    if (!isFirebaseAdminConfigured()) return NextResponse.json({ categories: [] });
    const db = getAdminDb();
    const snap = await db.collection("categories").orderBy("sortOrder", "asc").get();
    return NextResponse.json({
      categories: snap.docs.map((d) => ({ id: d.id, ...d.data() } as Category)),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to fetch categories." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireStaffPermission(req, "products:write");
    const body = await req.json();
    const name = String(body?.name || "").trim();
    if (!name) {
      return NextResponse.json({ error: "Category name is required." }, { status: 400 });
    }

    const db = getAdminDb();
    const nowIso = new Date().toISOString();
    const docRef = db.collection("categories").doc();
    const category: Category = {
      id: docRef.id,
      name,
      slug: slugify(body.slug || name),
      description: String(body.description || "").trim(),
      image: body.image || null,
      parentId: body.parentId || null,
      sortOrder: Number(body.sortOrder || 0),
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await docRef.set(category);
    await recordAuditLog({
      actorId: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.staff.role,
      action: "category.created",
      resourceType: "category",
      resourceId: category.id,
      details: { name: category.name },
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to create category." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const actor = await requireStaffPermission(req, "products:write");
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Category id required." }, { status: 400 });

    const db = getAdminDb();
    await db.collection("categories").doc(id).delete();
    await recordAuditLog({
      actorId: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.staff.role,
      action: "category.deleted",
      resourceType: "category",
      resourceId: id,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete category." }, { status: 500 });
  }
}
