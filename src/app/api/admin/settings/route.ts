import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { AuthError, requireStaffPermission } from "@/lib/server/auth";
import { recordAuditLog } from "@/lib/server/audit";
import { getPublicSettings } from "@/lib/server/catalog";

export async function GET(req: NextRequest) {
  try {
    await requireStaffPermission(req, "settings:read");
    const settings = await getPublicSettings();
    return NextResponse.json(settings);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load settings." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const actor = await requireStaffPermission(req, "settings:write");
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json({ error: "Database not configured." }, { status: 503 });
    }

    const body = await req.json();
    const section = body?.section as "general" | "shipping" | "meta";
    const data = body?.data;

    if (!["general", "shipping", "meta"].includes(section) || !data) {
      return NextResponse.json({ error: "Invalid settings payload." }, { status: 400 });
    }

    const db = getAdminDb();

    if (section === "meta") {
      const { capiAccessToken, ...publicMeta } = data;
      await db.collection("settings").doc("meta").set(publicMeta, { merge: true });
      if (typeof capiAccessToken === "string" && capiAccessToken.trim()) {
        await db
          .collection("settingsPrivate")
          .doc("meta")
          .set({ capiAccessToken: capiAccessToken.trim() }, { merge: true });
      }
    } else {
      const normalizedData =
        section === "general"
          ? { ...data, currency: "PKR", currencySymbol: "Rs." }
          : data;
      await db.collection("settings").doc(section).set(normalizedData, { merge: true });
    }

    await recordAuditLog({
      actorId: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.staff.role,
      action: `settings.${section}_updated`,
      resourceType: "settings",
      resourceId: section,
      details: { section },
    });

    const refreshed = await getPublicSettings();
    return NextResponse.json(refreshed);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update settings." }, { status: 500 });
  }
}
