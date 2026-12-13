import { getAdminDb, getAdminMessaging, isFirebaseAdminConfigured } from "@/lib/firebase/admin";

export async function sendUserNotification(params: {
  userId: string;
  title: string;
  body: string;
  type: "order" | "stock" | "system";
  link?: string;
}) {
  if (!isFirebaseAdminConfigured()) return;
  const db = getAdminDb();
  const nowIso = new Date().toISOString();

  await db.collection("notifications").add({
    userId: params.userId,
    title: params.title,
    body: params.body,
    type: params.type,
    read: false,
    link: params.link || "",
    createdAt: nowIso,
  });

  try {
    const userSnap = await db.collection("users").doc(params.userId).get();
    const tokens = (userSnap.data()?.fcmTokens as string[] | undefined) || [];
    if (tokens.length > 0) {
      await getAdminMessaging().sendEachForMulticast({
        tokens,
        notification: {
          title: params.title,
          body: params.body,
        },
        data: {
          link: params.link || "/",
          type: params.type,
        },
      });
    }
  } catch (err) {
    console.error("FCM push dispatch skipped/failed:", err);
  }
}
