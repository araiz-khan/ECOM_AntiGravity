import test from "node:test";
import assert from "node:assert/strict";
import {
  buildMetaCapiPayload,
  buildMetaCatalogXml,
  generateMetaEventId,
  normalizeAndHashPii,
  normalizePhoneForMeta,
} from "../src/lib/meta/events.ts";
import { getCourierAdapter } from "../src/lib/shipping/couriers.ts";
import type { Order, Product } from "../src/types/index.ts";

test("Meta CAPI hashes PII deterministically and shares matching event_id for deduplication", () => {
  const eventId = generateMetaEventId("purchase");
  const payload = buildMetaCapiPayload({
    eventName: "Purchase",
    eventId,
    userData: {
      email: "  Customer@Example.com ",
      phone: "0300 1234567",
      city: "Lahore",
    },
    customData: {
      currency: "PKR",
      value: 4950,
      content_ids: ["prod_1"],
      order_id: "KA-261210-1A2B",
    },
  });

  const events = payload.data as Array<Record<string, unknown>>;
  const evt = events[0];
  assert.equal(evt.event_id, eventId);
  assert.equal(evt.event_name, "Purchase");

  const userData = evt.user_data as Record<string, string[]>;
  assert.equal(userData.em[0], normalizeAndHashPii("customer@example.com"));
  assert.equal(userData.ph[0], normalizePhoneForMeta("+923001234567"));
  assert.equal(userData.country[0], normalizeAndHashPii("pk"));
});

test("Meta Catalog XML feed matches exact website product IDs", () => {
  const products: Product[] = [
    {
      id: "prod_abc_123",
      title: "Cotton Kurta",
      slug: "cotton-kurta",
      shortDescription: "Breathable cotton",
      description: "Full description",
      categoryId: "cat1",
      categoryName: "Apparel",
      price: 5000,
      discountedPrice: 4200,
      sku: "SKU-1",
      variants: [],
      totalStock: 10,
      lowStockThreshold: 5,
      images: [{ url: "https://res.cloudinary.com/demo/image/upload/sample.jpg", publicId: "sample", isPrimary: true }],
      tags: [],
      isFeatured: true,
      isBestSeller: false,
      isNewArrival: true,
      status: "active",
      ratingAvg: 5,
      ratingCount: 1,
      salesCount: 2,
      createdAt: "",
      updatedAt: "",
    },
  ];

  const xml = buildMetaCatalogXml(products, "https://example.pk", "Khaas Atelier");
  assert.ok(xml.includes("<g:id>prod_abc_123</g:id>"));
  assert.ok(xml.includes("<g:sale_price>4200 PKR</g:sale_price>"));
  assert.ok(xml.includes("<g:availability>in stock</g:availability>"));
});

test("Pakistani courier adapters support manual booking and tracking URLs", async () => {
  const mockOrder = {
    id: "ord_1",
    orderNumber: "KA-261210-ABCD",
  } as Order;

  const tcs = getCourierAdapter("TCS");
  const tcsRes = await tcs.bookShipment(mockOrder, "77889900");
  assert.equal(tcsRes.trackingNumber, "77889900");
  assert.ok(tcsRes.trackingUrl.includes("tcsexpress.com"));

  const leopards = getCourierAdapter("Leopards");
  const leoRes = await leopards.bookShipment(mockOrder);
  assert.ok(leoRes.trackingNumber.startsWith("LEO-"));
  assert.ok(leoRes.trackingUrl.includes("leopardscourier.com"));

  const mp = getCourierAdapter("M&P");
  assert.ok(mp.getTrackingUrl("MP123").includes("mulphilog.com"));

  const trax = getCourierAdapter("Trax");
  assert.ok(trax.getTrackingUrl("TRX123").includes("sonic.pk"));
});
