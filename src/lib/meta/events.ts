import crypto from "crypto";
import type { Product } from "@/types";

export type MetaStandardEventName =
  | "PageView"
  | "ViewContent"
  | "Search"
  | "AddToCart"
  | "InitiateCheckout"
  | "Purchase";

export interface MetaCapiUserData {
  email?: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
  city?: string;
  country?: string;
  clientIpAddress?: string;
  clientUserAgent?: string;
  fbp?: string;
  fbc?: string;
}

export interface MetaCapiEventInput {
  eventName: MetaStandardEventName;
  eventId: string;
  eventSourceUrl?: string;
  userData?: MetaCapiUserData;
  customData?: {
    currency?: string;
    value?: number;
    content_ids?: string[];
    content_type?: "product" | "product_group";
    contents?: Array<{ id: string; quantity: number; item_price?: number }>;
    num_items?: number;
    search_string?: string;
    order_id?: string;
  };
  pixelId?: string;
  accessToken?: string;
  testEventCode?: string;
}

export function generateMetaEventId(prefix = "evt"): string {
  return `${prefix}_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
}

export function normalizeAndHashPii(value?: string): string | undefined {
  if (!value) return undefined;
  const normalized = value.trim().toLowerCase();
  if (!normalized) return undefined;
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

export function normalizePhoneForMeta(phone?: string): string | undefined {
  if (!phone) return undefined;
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("03")) {
    digits = `92${digits.slice(1)}`;
  } else if (digits.startsWith("0")) {
    digits = `92${digits.slice(1)}`;
  }
  return digits ? normalizeAndHashPii(digits) : undefined;
}

export function buildMetaCapiPayload(input: MetaCapiEventInput) {
  const user_data: Record<string, unknown> = {};
  if (input.userData?.email) user_data.em = [normalizeAndHashPii(input.userData.email)];
  if (input.userData?.phone) user_data.ph = [normalizePhoneForMeta(input.userData.phone)];
  if (input.userData?.firstName) user_data.fn = [normalizeAndHashPii(input.userData.firstName)];
  if (input.userData?.lastName) user_data.ln = [normalizeAndHashPii(input.userData.lastName)];
  if (input.userData?.city) user_data.ct = [normalizeAndHashPii(input.userData.city)];
  user_data.country = [normalizeAndHashPii(input.userData?.country || "pk")];
  if (input.userData?.clientIpAddress) user_data.client_ip_address = input.userData.clientIpAddress;
  if (input.userData?.clientUserAgent) user_data.client_user_agent = input.userData.clientUserAgent;
  if (input.userData?.fbp) user_data.fbp = input.userData.fbp;
  if (input.userData?.fbc) user_data.fbc = input.userData.fbc;

  const eventPayload: Record<string, unknown> = {
    event_name: input.eventName,
    event_time: Math.floor(Date.now() / 1000),
    event_id: input.eventId,
    action_source: "website",
    user_data,
  };

  if (input.eventSourceUrl) {
    eventPayload.event_source_url = input.eventSourceUrl;
  }

  if (input.customData) {
    eventPayload.custom_data = input.customData;
  }

  const body: Record<string, unknown> = {
    data: [eventPayload],
  };

  if (input.testEventCode) {
    body.test_event_code = input.testEventCode;
  }

  return body;
}

export async function sendMetaCapiEvent(
  input: MetaCapiEventInput
): Promise<{ sent: boolean; skipped?: boolean; reason?: string; response?: unknown }> {
  const pixelId = input.pixelId || process.env.NEXT_PUBLIC_META_PIXEL_ID;
  const accessToken = input.accessToken || process.env.META_CONVERSIONS_API_TOKEN;
  const testEventCode = input.testEventCode || process.env.META_TEST_EVENT_CODE;

  if (!pixelId || !accessToken) {
    return {
      sent: false,
      skipped: true,
      reason: "Meta Pixel ID or CAPI Access Token is not configured.",
    };
  }

  const payload = buildMetaCapiPayload({ ...input, testEventCode });
  const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(
    pixelId
  )}/events?access_token=${encodeURIComponent(accessToken)}`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      return { sent: false, reason: json?.error?.message || `HTTP ${res.status}`, response: json };
    }
    return { sent: true, response: json };
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "Network error sending Meta CAPI event.",
    };
  }
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function buildMetaCatalogXml(
  products: Product[],
  siteUrl: string,
  storeName: string
): string {
  const itemsXml = products
    .filter((p) => p.status === "active")
    .map((p) => {
      const effectivePrice = p.discountedPrice && p.discountedPrice > 0 && p.discountedPrice < p.price
        ? p.discountedPrice
        : p.price;
      const availability = p.totalStock > 0 ? "in stock" : "out of stock";
      const primaryImg = p.images.find((i) => i.isPrimary)?.url || p.images[0]?.url || "";
      const link = `${siteUrl}/products/${encodeURIComponent(p.slug)}`;

      return `
    <item>
      <g:id>${escapeXml(p.id)}</g:id>
      <g:title>${escapeXml(p.title)}</g:title>
      <g:description>${escapeXml(p.shortDescription || p.description.slice(0, 500))}</g:description>
      <g:link>${escapeXml(link)}</g:link>
      <g:image_link>${escapeXml(primaryImg)}</g:image_link>
      <g:brand>${escapeXml(storeName)}</g:brand>
      <g:condition>new</g:condition>
      <g:availability>${availability}</g:availability>
      <g:price>${p.price} PKR</g:price>
      ${
        effectivePrice < p.price
          ? `<g:sale_price>${effectivePrice} PKR</g:sale_price>`
          : ""
      }
      <g:product_type>${escapeXml(p.categoryName || "General")}</g:product_type>
    </item>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
  <channel>
    <title>${escapeXml(storeName)} Product Catalog</title>
    <link>${escapeXml(siteUrl)}</link>
    <description>Automated Meta Commerce Catalog Feed</description>
    ${itemsXml}
  </channel>
</rss>`;
}
