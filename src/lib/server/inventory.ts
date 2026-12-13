import { getAdminDb } from "@/lib/firebase/admin";
import { recordAuditLog } from "@/lib/server/audit";
import type { Product } from "@/types";

export async function adjustInventoryStock(params: {
  productId: string;
  variantId: string;
  type: "in" | "out" | "adjustment";
  quantity: number; // positive delta for 'in', positive quantity to subtract for 'out', or target stock for 'adjustment'
  reason: string;
  actorId: string;
  actorEmail: string;
  actorRole: string;
}): Promise<{ previousStock: number; newStock: number }> {
  if (!params.reason || params.reason.trim().length < 2) {
    throw new Error("Adjustment reason is required.");
  }

  const db = getAdminDb();
  const nowIso = new Date().toISOString();

  const result = await db.runTransaction(async (tx) => {
    const productRef = db.collection("products").doc(params.productId);
    const pSnap = await tx.get(productRef);
    if (!pSnap.exists) {
      throw new Error("Product not found.");
    }

    const product = { id: pSnap.id, ...pSnap.data() } as Product;
    const vIdx = product.variants.findIndex((v) => v.id === params.variantId);
    if (vIdx === -1) {
      throw new Error("Product variant not found.");
    }

    const variant = product.variants[vIdx];
    const previousStock = variant.stock;
    let newStock = previousStock;

    if (params.type === "in") {
      newStock = previousStock + Math.max(0, Math.floor(params.quantity));
    } else if (params.type === "out") {
      newStock = previousStock - Math.max(0, Math.floor(params.quantity));
    } else {
      newStock = Math.max(0, Math.floor(params.quantity));
    }

    if (newStock < 0) {
      throw new Error("Stock cannot be reduced below zero.");
    }

    const delta = newStock - previousStock;
    product.variants[vIdx] = { ...variant, stock: newStock };
    product.totalStock = product.variants.reduce((sum, v) => sum + Math.max(0, v.stock), 0);

    tx.update(productRef, {
      variants: product.variants,
      totalStock: product.totalStock,
      updatedAt: nowIso,
    });

    const invId = `${product.id}_${variant.id}`;
    tx.set(
      db.collection("inventory").doc(invId),
      {
        id: invId,
        productId: product.id,
        variantId: variant.id,
        productTitle: product.title,
        sku: variant.sku || product.sku,
        size: variant.size,
        color: variant.color,
        stock: newStock,
        reserved: variant.reserved || 0,
        lowStockThreshold: product.lowStockThreshold || 5,
        updatedAt: nowIso,
      },
      { merge: true }
    );

    const movRef = db.collection("inventoryMovements").doc();
    tx.set(movRef, {
      id: movRef.id,
      productId: product.id,
      variantId: variant.id,
      productTitle: product.title,
      sku: variant.sku || product.sku,
      type: params.type,
      quantityDelta: delta,
      previousStock,
      newStock,
      reason: params.reason.trim(),
      performedBy: params.actorEmail,
      createdAt: nowIso,
    });

    return { previousStock, newStock };
  });

  await recordAuditLog({
    actorId: params.actorId,
    actorEmail: params.actorEmail,
    actorRole: params.actorRole,
    action: "inventory.adjusted",
    resourceType: "inventory",
    resourceId: `${params.productId}_${params.variantId}`,
    details: {
      type: params.type,
      previousStock: result.previousStock,
      newStock: result.newStock,
      reason: params.reason,
    },
  });

  return result;
}
