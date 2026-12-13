import * as crypto from "crypto";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { onDocumentCreated, onDocumentUpdated } from "firebase-functions/v2/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";

initializeApp();

const db = getFirestore();
const auth = getAuth();
const messaging = getMessaging();

async function assertStaffRole(uid: string | undefined, requiredPermission?: string) {
  if (!uid) {
    throw new HttpsError("unauthenticated", "Authentication is required.");
  }
  const staffSnap = await db.collection("staff").doc(uid).get();
  if (!staffSnap.exists || staffSnap.data()?.isActive !== true) {
    throw new HttpsError("permission-denied", "Active staff role required.");
  }
  const staff = staffSnap.data()!;
  if (
    requiredPermission &&
    staff.role !== "super_admin" &&
    !(staff.permissions || []).includes(requiredPermission)
  ) {
    throw new HttpsError("permission-denied", `Missing permission: ${requiredPermission}`);
  }
  return staff;
}

/**
 * Callable: Generate signed Cloudinary upload signature for admin users.
 */
export const generateCloudinaryUploadSignature = onCall(async (request) => {
  await assertStaffRole(request.auth?.uid, "products:write");

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new HttpsError("failed-precondition", "Cloudinary environment secrets not configured.");
  }

  const folder =
    typeof request.data?.folder === "string" && request.data.folder.startsWith("khaas-atelier/")
      ? request.data.folder
      : "khaas-atelier/products";

  const timestamp = Math.round(Date.now() / 1000);
  const query = `folder=${folder}&timestamp=${timestamp}`;
  const signature = crypto
    .createHash("sha1")
    .update(query + apiSecret)
    .digest("hex");

  return { cloudName, apiKey, timestamp, folder, signature };
});

/**
 * Callable: Assign or update staff role and Firebase Auth custom claims.
 */
export const setStaffRole = onCall(async (request) => {
  const actor = await assertStaffRole(request.auth?.uid, "staff:write");
  const { targetUid, role, permissions, isActive } = request.data || {};
  if (!targetUid || !role) {
    throw new HttpsError("invalid-argument", "targetUid and role are required.");
  }

  const nowIso = new Date().toISOString();
  await db.collection("staff").doc(targetUid).set(
    {
      role,
      permissions: Array.isArray(permissions) ? permissions : [],
      isActive: isActive !== false,
      updatedAt: nowIso,
    },
    { merge: true }
  );

  await auth.setCustomUserClaims(targetUid, {
    role,
    staff: isActive !== false,
  });

  await db.collection("auditLogs").add({
    actorId: request.auth!.uid,
    actorEmail: actor.email || "",
    actorRole: actor.role || "staff",
    action: "cloud_function.staff_role_updated",
    resourceType: "staff",
    resourceId: targetUid,
    details: { role, isActive: isActive !== false },
    createdAt: nowIso,
  });

  return { ok: true };
});

/**
 * Firestore Trigger: Notify admins on new order & dispatch low-stock alerts if threshold crossed.
 */
export const onOrderCreated = onDocumentCreated("orders/{orderId}", async (event) => {
  const order = event.data?.data();
  if (!order) return;

  const staffSnap = await db.collection("staff").where("isActive", "==", true).get();
  const staffTokens: string[] = [];

  for (const sDoc of staffSnap.docs) {
    const userDoc = await db.collection("users").doc(sDoc.id).get();
    const tokens = (userDoc.data()?.fcmTokens as string[] | undefined) || [];
    staffTokens.push(...tokens);
  }

  if (staffTokens.length > 0) {
    await messaging.sendEachForMulticast({
      tokens: staffTokens.slice(0, 500),
      notification: {
        title: `New Order ${order.orderNumber}`,
        body: `Rs. ${Number(order.total || 0).toLocaleString("en-PK")} COD from ${order.customer?.city || "Pakistan"}`,
      },
      data: {
        orderId: event.params.orderId,
        link: "/admin/orders",
      },
    });
  }
});

/**
 * Firestore Trigger: Notify customer via FCM when order status changes.
 */
export const onOrderStatusUpdated = onDocumentUpdated("orders/{orderId}", async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!before || !after || before.status === after.status) return;

  if (!after.userId) return;
  const userSnap = await db.collection("users").doc(after.userId).get();
  const tokens = (userSnap.data()?.fcmTokens as string[] | undefined) || [];
  if (tokens.length === 0) return;

  await messaging.sendEachForMulticast({
    tokens,
    notification: {
      title: `Order ${after.orderNumber} is ${after.status}`,
      body: after.courier?.trackingNumber
        ? `Tracking (${after.courier.provider}): ${after.courier.trackingNumber}`
        : `Your order status has been updated to ${after.status}.`,
    },
    data: {
      orderId: event.params.orderId,
      link: `/account/orders/${event.params.orderId}`,
    },
  });
});
