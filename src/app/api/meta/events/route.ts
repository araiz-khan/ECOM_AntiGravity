import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { sendMetaCapiEvent, type MetaStandardEventName } from "@/lib/meta/events";

const ALLOWED_BROWSER_EVENTS: MetaStandardEventName[] = [
  "PageView",
  "ViewContent",
  "Search",
  "AddToCart",
  "InitiateCheckout",
];

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const eventName = body?.eventName as MetaStandardEventName;
    const eventId = typeof body?.eventId === "string" ? body.eventId.trim() : "";

    // Purchase events are strictly dispatched server-side inside createOrderTransaction
    if (!ALLOWED_BROWSER_EVENTS.includes(eventName) || !eventId) {
      return NextResponse.json({ error: "Invalid Meta event payload." }, { status: 400 });
    }

    let pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID;
    let accessToken = process.env.META_CONVERSIONS_API_TOKEN;
    let testEventCode = process.env.META_TEST_EVENT_CODE;

    if (isFirebaseAdminConfigured()) {
      const db = getAdminDb();
      const [pubSnap, privSnap] = await Promise.all([
        db.collection("settings").doc("meta").get(),
        db.collection("settingsPrivate").doc("meta").get(),
      ]);
      if (pubSnap.exists) {
        if (pubSnap.data()?.capiEnabled === false) {
          return NextResponse.json({ sent: false, skipped: true, reason: "CAPI disabled in settings." });
        }
        pixelId = pubSnap.data()?.pixelId || pixelId;
        testEventCode = pubSnap.data()?.testEventCode || testEventCode;
      }
      if (privSnap.exists) {
        accessToken = privSnap.data()?.capiAccessToken || accessToken;
      }
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    const userAgent = req.headers.get("user-agent") || undefined;

    const result = await sendMetaCapiEvent({
      eventName,
      eventId,
      eventSourceUrl: typeof body.eventSourceUrl === "string" ? body.eventSourceUrl : undefined,
      pixelId,
      accessToken,
      testEventCode,
      userData: {
        clientIpAddress: ip,
        clientUserAgent: userAgent,
        fbp: req.cookies.get("_fbp")?.value,
        fbc: req.cookies.get("_fbc")?.value,
      },
      customData: body.customData,
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to dispatch Meta CAPI event." },
      { status: 500 }
    );
  }
}
