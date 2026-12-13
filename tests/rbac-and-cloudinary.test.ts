import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { ROLE_PERMISSIONS } from "../src/types/index.ts";
import { getOptimizedImageUrl, getThumbnailUrl } from "../src/lib/cloudinary.ts";
import { createSignedUploadParams } from "../src/lib/server/cloudinary.ts";

test("Staff RBAC role permissions isolate order_staff and inventory_staff scopes", () => {
  assert.ok(ROLE_PERMISSIONS.super_admin.includes("staff:write"));
  assert.ok(ROLE_PERMISSIONS.order_staff.includes("orders:write"));
  assert.equal(ROLE_PERMISSIONS.order_staff.includes("products:write"), false);
  assert.equal(ROLE_PERMISSIONS.order_staff.includes("settings:write"), false);

  assert.ok(ROLE_PERMISSIONS.inventory_staff.includes("inventory:write"));
  assert.equal(ROLE_PERMISSIONS.inventory_staff.includes("orders:write"), false);
});

test("Cloudinary helper injects f_auto,q_auto and sizing transforms cleanly", () => {
  const raw = "https://res.cloudinary.com/demo/image/upload/v1234/shirt.jpg";
  const opt = getOptimizedImageUrl(raw, { width: 800, crop: "fill" });
  assert.equal(
    opt,
    "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_800,c_fill/v1234/shirt.jpg"
  );

  const thumb = getThumbnailUrl(raw, 200);
  assert.ok(thumb.includes("w_200,h_200,c_fill,g_auto"));

  const nonCloud = "https://images.unsplash.com/photo-123";
  assert.equal(getOptimizedImageUrl(nonCloud, { width: 400 }), nonCloud);
});

test("Cloudinary upload signature uses Cloudinary's SHA-1 request signing format", () => {
  const previous = {
    cloudName: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  };
  const secret = "test-cloudinary-secret";
  process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = "test-cloud";
  process.env.CLOUDINARY_API_KEY = "test-api-key";
  process.env.CLOUDINARY_API_SECRET = secret;

  try {
    const signed = createSignedUploadParams("khaas-atelier/products");
    const canonicalParams = `folder=${signed.folder}&timestamp=${signed.timestamp}`;
    const expected = crypto
      .createHash("sha1")
      .update(`${canonicalParams}${secret}`)
      .digest("hex");

    assert.equal(signed.signature, expected);
    assert.equal(signed.signature.length, 40);
  } finally {
    if (previous.cloudName === undefined) delete process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
    else process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = previous.cloudName;
    if (previous.apiKey === undefined) delete process.env.CLOUDINARY_API_KEY;
    else process.env.CLOUDINARY_API_KEY = previous.apiKey;
    if (previous.apiSecret === undefined) delete process.env.CLOUDINARY_API_SECRET;
    else process.env.CLOUDINARY_API_SECRET = previous.apiSecret;
  }
});
