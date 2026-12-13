import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { slugify } from "@/lib/constants";
import { AuthError, requireStaffPermission } from "@/lib/server/auth";
import { recordAuditLog } from "@/lib/server/audit";
import type { Product, ProductVariant } from "@/types";

export async function GET(req: NextRequest) {
  try {
    await requireStaffPermission(req, "products:read");
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json({ products: [] });
    }
    const db = getAdminDb();
    const snap = await db.collection("products").orderBy("createdAt", "desc").get();
    const products = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product));
    return NextResponse.json({ products });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load products." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireStaffPermission(req, "products:write");
    const body = await req.json();

    const title = String(body?.title || "").trim();
    const price = Number(body?.price || 0);
    if (!title || price <= 0) {
      return NextResponse.json(
        { error: "Product title and positive price are required." },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const nowIso = new Date().toISOString();
    const docRef = db.collection("products").doc();
    const baseSlug = slugify(body.slug || title) || docRef.id;

    // Ensure unique slug
    const slugCheck = await db.collection("products").where("slug", "==", baseSlug).limit(1).get();
    const slug = slugCheck.empty ? baseSlug : `${baseSlug}-${docRef.id.slice(0, 4)}`;

    const rawVariants: ProductVariant[] = Array.isArray(body.variants) && body.variants.length > 0
      ? body.variants.map((v: Partial<ProductVariant>, idx: number) => ({
          id: v.id || `var_${idx + 1}`,
          sku: v.sku || `${body.sku || "SKU"}-${idx + 1}`,
          size: v.size || "Standard",
          color: v.color || "Default",
          colorHex: v.colorHex || "#18181B",
          stock: Math.max(0, Math.floor(Number(v.stock || 0))),
          reserved: 0,
          priceOverride: v.priceOverride ? Number(v.priceOverride) : null,
        }))
      : [
          {
            id: "default",
            sku: body.sku || `KA-${docRef.id.slice(0, 6).toUpperCase()}`,
            size: "Standard",
            color: "Default",
            colorHex: "#18181B",
            stock: Math.max(0, Math.floor(Number(body.stock || 0))),
            reserved: 0,
            priceOverride: null,
          },
        ];

    const totalStock = rawVariants.reduce((sum, v) => sum + v.stock, 0);

    const product: Product = {
      id: docRef.id,
      title,
      slug,
      shortDescription: String(body.shortDescription || "").trim(),
      description: String(body.description || "").trim(),
      categoryId: String(body.categoryId || ""),
      categoryName: String(body.categoryName || ""),
      subcategoryId: body.subcategoryId || null,
      subcategoryName: body.subcategoryName || null,
      price,
      discountedPrice: body.discountedPrice ? Number(body.discountedPrice) : null,
      sku: String(body.sku || `KA-${docRef.id.slice(0, 6).toUpperCase()}`),
      variants: rawVariants,
      totalStock,
      lowStockThreshold: Math.max(1, Math.floor(Number(body.lowStockThreshold || 5))),
      images: Array.isArray(body.images) ? body.images : [],
      tags: Array.isArray(body.tags) ? body.tags : [],
      isFeatured: Boolean(body.isFeatured),
      isBestSeller: Boolean(body.isBestSeller),
      isNewArrival: body.isNewArrival !== undefined ? Boolean(body.isNewArrival) : true,
      status: body.status === "draft" || body.status === "archived" ? body.status : "active",
      ratingAvg: 0,
      ratingCount: 0,
      salesCount: 0,
      metaTitle: body.metaTitle || title,
      metaDescription: body.metaDescription || String(body.shortDescription || "").slice(0, 160),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const batch = db.batch();
    batch.set(docRef, product);

    for (const v of rawVariants) {
      const invId = `${product.id}_${v.id}`;
      batch.set(db.collection("inventory").doc(invId), {
        id: invId,
        productId: product.id,
        variantId: v.id,
        productTitle: product.title,
        sku: v.sku,
        size: v.size,
        color: v.color,
        stock: v.stock,
        reserved: 0,
        lowStockThreshold: product.lowStockThreshold,
        updatedAt: nowIso,
      });

      if (v.stock > 0) {
        const movRef = db.collection("inventoryMovements").doc();
        batch.set(movRef, {
          id: movRef.id,
          productId: product.id,
          variantId: v.id,
          productTitle: product.title,
          sku: v.sku,
          type: "in",
          quantityDelta: v.stock,
          previousStock: 0,
          newStock: v.stock,
          reason: "Initial product stock",
          performedBy: actor.email,
          createdAt: nowIso,
        });
      }
    }

    await batch.commit();

    await recordAuditLog({
      actorId: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.staff.role,
      action: "product.created",
      resourceType: "product",
      resourceId: product.id,
      details: { title: product.title, price: product.price, totalStock },
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create product." },
      { status: 500 }
    );
  }
}
