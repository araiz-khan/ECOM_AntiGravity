import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";

export async function recordAuditLog(params: {
  actorId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  details?: Record<string, unknown>;
}) {
  if (!isFirebaseAdminConfigured()) return;
  try {
    const db = getAdminDb();
    await db.collection("auditLogs").add({
      actorId: params.actorId,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
      details: params.details || {},
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Failed to write audit log:", err);
  }
}
