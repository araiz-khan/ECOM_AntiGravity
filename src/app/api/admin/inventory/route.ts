import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { AuthError, requireStaffPermission } from "@/lib/server/auth";
import { adjustInventoryStock } from "@/lib/server/inventory";
import type { InventoryMovement, InventoryRecord } from "@/types";

export async function GET(req: NextRequest) {
  try {
    await requireStaffPermission(req, "inventory:read");
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json({ inventory: [], movements: [] });
    }
    const db = getAdminDb();
    const [invSnap, movSnap] = await Promise.all([
      db.collection("inventory").orderBy("updatedAt", "desc").limit(500).get(),
      db.collection("inventoryMovements").orderBy("createdAt", "desc").limit(200).get(),
    ]);

    return NextResponse.json({
      inventory: invSnap.docs.map((d) => ({ id: d.id, ...d.data() } as InventoryRecord)),
      movements: movSnap.docs.map((d) => ({ id: d.id, ...d.data() } as InventoryMovement)),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to fetch inventory." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireStaffPermission(req, "inventory:write");
    const body = await req.json();

    const result = await adjustInventoryStock({
      productId: String(body.productId || ""),
      variantId: String(body.variantId || ""),
      type: body.type === "in" || body.type === "out" ? body.type : "adjustment",
      quantity: Number(body.quantity || 0),
      reason: String(body.reason || ""),
      actorId: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.staff.role,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to adjust inventory." },
      { status: 400 }
    );
  }
}
