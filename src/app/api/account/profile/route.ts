import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { AuthError, requireAuthenticatedUser } from "@/lib/server/auth";
import type { SavedAddress, UserProfile } from "@/types";

export async function GET(req: NextRequest) {
  try {
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json({ error: "Database not configured." }, { status: 503 });
    }
    const actor = await requireAuthenticatedUser(req);
    const db = getAdminDb();
    const userRef = db.collection("users").doc(actor.uid);
    const snap = await userRef.get();

    if (!snap.exists) {
      const nowIso = new Date().toISOString();
      const freshProfile: UserProfile = {
        uid: actor.uid,
        email: actor.email,
        fullName: actor.email.split("@")[0] || "Customer",
        phone: "",
        savedAddresses: [],
        fcmTokens: [],
        totalSpent: 0,
        orderCount: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await userRef.set(freshProfile);
      return NextResponse.json({ profile: freshProfile, notifications: [] });
    }

    const notifSnap = await db
      .collection("notifications")
      .where("userId", "==", actor.uid)
      .limit(20)
      .get();

    const notifications = notifSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a: Record<string, unknown>, b: Record<string, unknown>) =>
        String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
      );

    return NextResponse.json({
      profile: { uid: snap.id, ...snap.data() },
      notifications,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to fetch profile." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json({ error: "Database not configured." }, { status: 503 });
    }
    const actor = await requireAuthenticatedUser(req);
    const body = await req.json();
    const db = getAdminDb();
    const userRef = db.collection("users").doc(actor.uid);
    const nowIso = new Date().toISOString();

    const snap = await userRef.get();
    const existing = snap.exists ? (snap.data() as UserProfile) : null;

    const updates: Record<string, unknown> = {
      updatedAt: nowIso,
    };

    if (typeof body.fullName === "string" && body.fullName.trim()) {
      updates.fullName = body.fullName.trim();
    }
    if (typeof body.phone === "string") {
      updates.phone = body.phone.trim();
    }
    if (Array.isArray(body.savedAddresses)) {
      updates.savedAddresses = body.savedAddresses as SavedAddress[];
    }
    if (typeof body.fcmToken === "string" && body.fcmToken.trim()) {
      const currentTokens = existing?.fcmTokens || [];
      if (!currentTokens.includes(body.fcmToken.trim())) {
        updates.fcmTokens = [...currentTokens.slice(-4), body.fcmToken.trim()];
      }
    }

    if (!snap.exists) {
      await userRef.set({
        uid: actor.uid,
        email: actor.email,
        fullName: (updates.fullName as string) || actor.email.split("@")[0] || "Customer",
        phone: (updates.phone as string) || "",
        savedAddresses: (updates.savedAddresses as SavedAddress[]) || [],
        fcmTokens: (updates.fcmTokens as string[]) || [],
        totalSpent: 0,
        orderCount: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    } else {
      await userRef.update(updates);
    }

    const updated = await userRef.get();
    return NextResponse.json({ profile: { uid: updated.id, ...updated.data() } });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update profile." }, { status: 500 });
  }
}
