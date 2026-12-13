import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateOrderTotals,
  calculateShippingFee,
  calculateSubtotal,
  validateCouponForSubtotal,
} from "../src/lib/pricing.ts";
import { DEFAULT_SHIPPING_SETTINGS, isValidPakistaniPhone } from "../src/lib/constants.ts";
import type { Coupon } from "../src/types/index.ts";

test("calculateSubtotal sums integer line items safely", () => {
  const subtotal = calculateSubtotal([
    { unitPrice: 4950, quantity: 2 },
    { unitPrice: 1500, quantity: 1 },
  ]);
  assert.equal(subtotal, 11400);
});

test("validateCouponForSubtotal enforces minOrderAmount, maxDiscount, and expiry", () => {
  const pctCoupon: Coupon = {
    id: "c1",
    code: "EID20",
    type: "percentage",
    value: 20,
    minOrderAmount: 3000,
    maxDiscount: 1500,
    usageLimit: 100,
    usedCount: 5,
    expiresAt: "2099-01-01T00:00:00.000Z",
    isActive: true,
    createdAt: "",
    updatedAt: "",
  };

  // Below minimum order
  const tooLow = validateCouponForSubtotal(pctCoupon, 2500);
  assert.equal(tooLow.valid, false);
  assert.equal(tooLow.discountAmount, 0);

  // Capped at maxDiscount (20% of 10000 = 2000 -> capped at 1500)
  const capped = validateCouponForSubtotal(pctCoupon, 10000);
  assert.equal(capped.valid, true);
  assert.equal(capped.discountAmount, 1500);

  // Expired coupon
  const expired = validateCouponForSubtotal(
    { ...pctCoupon, expiresAt: "2020-01-01T00:00:00.000Z" },
    5000
  );
  assert.equal(expired.valid, false);
});

test("calculateShippingFee applies Pakistani city rules and free-shipping threshold", () => {
  const lahoreBelow = calculateShippingFee("Lahore", 2500, DEFAULT_SHIPPING_SETTINGS);
  assert.equal(lahoreBelow.fee, 180);
  assert.equal(lahoreBelow.freeShippingApplied, false);

  const quettaBelow = calculateShippingFee("Quetta", 3000, DEFAULT_SHIPPING_SETTINGS);
  assert.equal(quettaBelow.fee, 350);

  const freeOverThreshold = calculateShippingFee("Karachi", 5500, DEFAULT_SHIPPING_SETTINGS);
  assert.equal(freeOverThreshold.fee, 0);
  assert.equal(freeOverThreshold.freeShippingApplied, true);
});

test("calculateOrderTotals computes full COD breakdown", () => {
  const fixedCoupon: Coupon = {
    id: "c2",
    code: "FLAT500",
    type: "fixed",
    value: 500,
    minOrderAmount: 2000,
    usedCount: 0,
    isActive: true,
    createdAt: "",
    updatedAt: "",
  };

  const totals = calculateOrderTotals({
    items: [{ unitPrice: 2500, quantity: 2 }],
    city: "Karachi",
    coupon: fixedCoupon,
    shippingSettings: DEFAULT_SHIPPING_SETTINGS,
  });

  // Subtotal = 5000, Discount = 500 -> Net = 4500 (< 5000 threshold -> Karachi fee 220)
  assert.equal(totals.subtotal, 5000);
  assert.equal(totals.discountAmount, 500);
  assert.equal(totals.shippingFee, 220);
  assert.equal(totals.total, 4720);
});

test("isValidPakistaniPhone validates PK mobile numbers", () => {
  assert.equal(isValidPakistaniPhone("03001234567"), true);
  assert.equal(isValidPakistaniPhone("+92 321 9876543"), true);
  assert.equal(isValidPakistaniPhone("12345"), false);
});
