import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { AuthError, requireStaffPermission } from "@/lib/server/auth";
import type { Order, UserProfile } from "@/types";

export async function GET(req: NextRequest) {
  try {
    await requireStaffPermission(req, "customers:read");
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json({ customers: [] });
    }

    const db = getAdminDb();
    const uid = req.nextUrl.searchParams.get("uid");

    if (uid) {
      const [userSnap, ordersSnap] = await Promise.all([
        db.collection("users").doc(uid).get(),
        db
          .collection("orders")
          .where("userId", "==", uid)
          .orderBy("createdAt", "desc")
          .limit(50)
          .get(),
      ]);
      if (!userSnap.exists) {
        return NextResponse.json({ error: "Customer not found." }, { status: 404 });
      }
      return NextResponse.json({
        customer: { uid: userSnap.id, ...userSnap.data() } as UserProfile,
        orders: ordersSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Order)),
      });
    }

    const search = req.nextUrl.searchParams.get("q")?.trim().toLowerCase();
    const snap = await db.collection("users").orderBy("createdAt", "desc").limit(300).get();
    let customers = snap.docs.map((d) => ({ uid: d.id, ...d.data() } as UserProfile));

    if (search) {
      customers = customers.filter(
        (c) =>
          (c.fullName || "").toLowerCase().includes(search) ||
          (c.email || "").toLowerCase().includes(search) ||
          (c.phone || "").toLowerCase().includes(search)
      );
    }

    return NextResponse.json({ customers });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load customers." }, { status: 500 });
  }
}
