import { NextRequest, NextResponse } from "next/server";
import { SITE_URL, STORE_NAME } from "@/lib/constants";
import { buildMetaCatalogXml } from "@/lib/meta/events";
import { getActiveProducts, getPublicSettings } from "@/lib/server/catalog";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const secret = process.env.META_CATALOG_FEED_SECRET;
  if (secret) {
    const provided = req.nextUrl.searchParams.get("token");
    if (provided !== secret) {
      return NextResponse.json({ error: "Unauthorized catalog feed access." }, { status: 401 });
    }
  }

  const [products, settings] = await Promise.all([
    getActiveProducts(500),
    getPublicSettings(),
  ]);

  const xml = buildMetaCatalogXml(
    products,
    SITE_URL,
    settings.general.storeName || STORE_NAME
  );

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
