import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { slugify } from "@/lib/constants";
import { AuthError, requireStaffPermission } from "@/lib/server/auth";
import { recordAuditLog } from "@/lib/server/audit";
import type { Product, ProductVariant } from "@/types";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireStaffPermission(req, "products:write");
    const { id } = await context.params;
    const body = await req.json();

    const db = getAdminDb();
    const docRef = db.collection("products").doc(id);
    const snap = await docRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const existing = { id: snap.id, ...snap.data() } as Product;
    const nowIso = new Date().toISOString();

    const variants: ProductVariant[] = Array.isArray(body.variants)
      ? body.variants.map((v: Partial<ProductVariant>, idx: number) => ({
          id: v.id || `var_${idx + 1}`,
          sku: v.sku || `${existing.sku}-${idx + 1}`,
          size: v.size || "Standard",
          color: v.color || "Default",
          colorHex: v.colorHex || "#18181B",
          stock: Math.max(0, Math.floor(Number(v.stock ?? 0))),
          reserved: v.reserved ?? 0,
          priceOverride: v.priceOverride ? Number(v.priceOverride) : null,
        }))
      : existing.variants;

    const totalStock = variants.reduce((s, v) => s + v.stock, 0);

    const updates: Partial<Product> = {
      title: body.title !== undefined ? String(body.title).trim() : existing.title,
      slug: body.slug ? slugify(body.slug) : existing.slug,
      shortDescription:
        body.shortDescription !== undefined
          ? String(body.shortDescription).trim()
          : existing.shortDescription,
      description:
        body.description !== undefined ? String(body.description).trim() : existing.description,
      categoryId: body.categoryId !== undefined ? body.categoryId : existing.categoryId,
      categoryName: body.categoryName !== undefined ? body.categoryName : existing.categoryName,
      subcategoryId:
        body.subcategoryId !== undefined ? body.subcategoryId : existing.subcategoryId,
      subcategoryName:
        body.subcategoryName !== undefined ? body.subcategoryName : existing.subcategoryName,
      price: body.price !== undefined ? Number(body.price) : existing.price,
      discountedPrice:
        body.discountedPrice !== undefined
          ? body.discountedPrice
            ? Number(body.discountedPrice)
            : null
          : existing.discountedPrice,
      sku: body.sku !== undefined ? String(body.sku) : existing.sku,
      variants,
      totalStock,
      lowStockThreshold:
        body.lowStockThreshold !== undefined
          ? Math.max(1, Number(body.lowStockThreshold))
          : existing.lowStockThreshold,
      images: Array.isArray(body.images) ? body.images : existing.images,
      tags: Array.isArray(body.tags) ? body.tags : existing.tags,
      isFeatured: body.isFeatured !== undefined ? Boolean(body.isFeatured) : existing.isFeatured,
      isBestSeller:
        body.isBestSeller !== undefined ? Boolean(body.isBestSeller) : existing.isBestSeller,
      isNewArrival:
        body.isNewArrival !== undefined ? Boolean(body.isNewArrival) : existing.isNewArrival,
      status: body.status || existing.status,
      updatedAt: nowIso,
    };

    const batch = db.batch();
    batch.update(docRef, updates);

    for (const v of variants) {
      const invId = `${id}_${v.id}`;
      batch.set(
        db.collection("inventory").doc(invId),
        {
          id: invId,
          productId: id,
          variantId: v.id,
          productTitle: updates.title,
          sku: v.sku,
          size: v.size,
          color: v.color,
          stock: v.stock,
          lowStockThreshold: updates.lowStockThreshold,
          updatedAt: nowIso,
        },
        { merge: true }
      );
    }

    await batch.commit();

    await recordAuditLog({
      actorId: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.staff.role,
      action: "product.updated",
      resourceType: "product",
      resourceId: id,
      details: { title: updates.title, status: updates.status, totalStock },
    });

    return NextResponse.json({ product: { ...existing, ...updates } });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update product." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireStaffPermission(req, "products:write");
    const { id } = await context.params;
    const db = getAdminDb();

    const docRef = db.collection("products").doc(id);
    const snap = await docRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    await docRef.delete();

    await recordAuditLog({
      actorId: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.staff.role,
      action: "product.deleted",
      resourceType: "product",
      resourceId: id,
      details: { title: snap.data()?.title },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete product." },
      { status: 500 }
    );
  }
}
