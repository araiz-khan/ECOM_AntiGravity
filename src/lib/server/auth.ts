import { NextRequest } from "next/server";
import { getAdminAuth, getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { ROLE_PERMISSIONS, type StaffMember, type StaffPermission } from "@/types";

export interface AuthenticatedActor {
  uid: string;
  email: string;
  staff?: StaffMember | null;
}

export async function getOptionalActor(req: NextRequest): Promise<AuthenticatedActor | null> {
  if (!isFirebaseAdminConfigured()) return null;

  const authHeader = req.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.slice(7).trim();
  if (!token) return null;

  try {
    const decoded = await getAdminAuth().verifyIdToken(token);
    const db = getAdminDb();
    const staffSnap = await db.collection("staff").doc(decoded.uid).get();
    const staff = staffSnap.exists ? (staffSnap.data() as StaffMember) : null;

    return {
      uid: decoded.uid,
      email: decoded.email || "",
      staff: staff && staff.isActive ? staff : null,
    };
  } catch {
    return null;
  }
}

export async function requireAuthenticatedUser(req: NextRequest): Promise<AuthenticatedActor> {
  const actor = await getOptionalActor(req);
  if (!actor) {
    throw new AuthError("Authentication required.", 401);
  }
  return actor;
}

export async function requireStaffPermission(
  req: NextRequest,
  permission: StaffPermission
): Promise<AuthenticatedActor & { staff: StaffMember }> {
  const actor = await requireAuthenticatedUser(req);
  if (!actor.staff || !actor.staff.isActive) {
    throw new AuthError("Staff access required.", 403);
  }

  const effectivePermissions =
    actor.staff.role === "super_admin"
      ? ROLE_PERMISSIONS.super_admin
      : actor.staff.permissions?.length
      ? actor.staff.permissions
      : ROLE_PERMISSIONS[actor.staff.role] || [];

  if (!effectivePermissions.includes(permission)) {
    throw new AuthError(`Missing required permission: ${permission}`, 403);
  }

  return actor as AuthenticatedActor & { staff: StaffMember };
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 403) {
    super(message);
    this.status = status;
  }
}
