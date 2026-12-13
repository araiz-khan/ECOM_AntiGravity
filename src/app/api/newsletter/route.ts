import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { enforceRateLimit } from "@/lib/server/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = await enforceRateLimit({
      key: `newsletter_${ip}`,
      maxRequests: 10,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
    }

    const body = await req.json();
    const email = String(body?.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }

    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json(
        { error: "Newsletter storage requires Firebase configuration." },
        { status: 503 }
      );
    }

    const db = getAdminDb();
    await db.collection("newsletter").doc(email).set(
      {
        email,
        subscribedAt: new Date().toISOString(),
        source: "storefront_footer",
      },
      { merge: true }
    );

    return NextResponse.json({ ok: true, message: "Subscribed successfully." });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Subscription failed." },
      { status: 500 }
    );
  }
}
