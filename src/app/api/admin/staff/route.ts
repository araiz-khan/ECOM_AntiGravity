import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { AuthError, requireAuthenticatedUser, requireStaffPermission } from "@/lib/server/auth";
import { recordAuditLog } from "@/lib/server/audit";
import { ROLE_PERMISSIONS, type AuditLog, type StaffMember, type StaffRole } from "@/types";

export async function GET(req: NextRequest) {
  try {
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json({ staff: [], auditLogs: [], bootstrapAllowed: false });
    }

    const type = req.nextUrl.searchParams.get("type");
    const db = getAdminDb();

    // Check current actor's own staff profile (used by AdminAuthGate)
    if (type === "me") {
      const actor = await requireAuthenticatedUser(req);
      const staffColSnap = await db.collection("staff").limit(1).get();
      return NextResponse.json({
        staff: actor.staff || null,
        bootstrapAllowed: staffColSnap.empty,
      });
    }

    if (type === "audit") {
      await requireStaffPermission(req, "audit:read");
      const snap = await db.collection("auditLogs").orderBy("createdAt", "desc").limit(150).get();
      return NextResponse.json({
        auditLogs: snap.docs.map((d) => ({ id: d.id, ...d.data() } as AuditLog)),
      });
    }

    await requireStaffPermission(req, "staff:read");
    const snap = await db.collection("staff").orderBy("createdAt", "desc").get();
    return NextResponse.json({
      staff: snap.docs.map((d) => ({ uid: d.id, ...d.data() } as StaffMember)),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load staff." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json({ error: "Database not configured." }, { status: 503 });
    }
    const db = getAdminDb();
    const body = await req.json();

    // Allow claiming initial super_admin ONLY if the staff collection has 0 documents
    if (body?.action === "bootstrap_super_admin") {
      const actor = await requireAuthenticatedUser(req);
      const existingStaff = await db.collection("staff").limit(1).get();
      if (!existingStaff.empty) {
        return NextResponse.json(
          { error: "Staff already initialized. Ask a Super Admin to invite you." },
          { status: 403 }
        );
      }

      const nowIso = new Date().toISOString();
      const member: StaffMember = {
        uid: actor.uid,
        email: actor.email,
        name: String(body.name || actor.email.split("@")[0] || "Owner"),
        role: "super_admin",
        permissions: ROLE_PERMISSIONS.super_admin,
        isActive: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await db.collection("staff").doc(actor.uid).set(member);
      await getAdminAuth().setCustomUserClaims(actor.uid, { role: "super_admin", staff: true });

      await recordAuditLog({
        actorId: actor.uid,
        actorEmail: actor.email,
        actorRole: "super_admin",
        action: "staff.bootstrapped",
        resourceType: "staff",
        resourceId: actor.uid,
        details: { email: actor.email },
      });

      return NextResponse.json({ staff: member }, { status: 201 });
    }

    const actor = await requireStaffPermission(req, "staff:write");
    const email = String(body?.email || "").trim().toLowerCase();
    const name = String(body?.name || "").trim();
    const role = body?.role as StaffRole;

    if (!email || !ROLE_PERMISSIONS[role]) {
      return NextResponse.json({ error: "Valid email and staff role are required." }, { status: 400 });
    }

    const auth = getAdminAuth();
    let userRecord;
    try {
      userRecord = await auth.getUserByEmail(email);
    } catch {
      return NextResponse.json(
        {
          error:
            "No Firebase Auth account found for this email. Have the staff member register first, then assign their role.",
        },
        { status: 404 }
      );
    }

    const nowIso = new Date().toISOString();
    const member: StaffMember = {
      uid: userRecord.uid,
      email,
      name: name || userRecord.displayName || email.split("@")[0],
      role,
      permissions:
        Array.isArray(body.permissions) && body.permissions.length > 0
          ? body.permissions
          : ROLE_PERMISSIONS[role],
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await db.collection("staff").doc(userRecord.uid).set(member, { merge: true });
    await auth.setCustomUserClaims(userRecord.uid, { role, staff: member.isActive });

    await recordAuditLog({
      actorId: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.staff.role,
      action: "staff.assigned",
      resourceType: "staff",
      resourceId: userRecord.uid,
      details: { email, role, isActive: member.isActive },
    });

    return NextResponse.json({ staff: member }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save staff member." },
      { status: 500 }
    );
  }
}
