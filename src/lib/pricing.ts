import type { Coupon, ShippingSettings } from "@/types";
import { DEFAULT_SHIPPING_SETTINGS } from "./constants.ts";

export interface PricedLineItem {
  unitPrice: number;
  quantity: number;
}

export interface OrderPricingBreakdown {
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  total: number;
  freeShippingApplied: boolean;
  estimatedDelivery: string;
}

export function calculateSubtotal(items: PricedLineItem[]): number {
  return items.reduce((sum, item) => {
    const qty = Math.max(0, Math.floor(item.quantity));
    const price = Math.max(0, Math.round(item.unitPrice));
    return sum + qty * price;
  }, 0);
}

export function validateCouponForSubtotal(
  coupon: Coupon | null | undefined,
  subtotal: number,
  now: Date = new Date()
): { valid: boolean; discountAmount: number; reason?: string } {
  if (!coupon) {
    return { valid: false, discountAmount: 0, reason: "Coupon code not found." };
  }
  if (!coupon.isActive) {
    return { valid: false, discountAmount: 0, reason: "This coupon is no longer active." };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < now.getTime()) {
    return { valid: false, discountAmount: 0, reason: "This coupon has expired." };
  }
  if (
    typeof coupon.usageLimit === "number" &&
    coupon.usageLimit > 0 &&
    coupon.usedCount >= coupon.usageLimit
  ) {
    return { valid: false, discountAmount: 0, reason: "Coupon usage limit has been reached." };
  }
  if (subtotal < (coupon.minOrderAmount || 0)) {
    return {
      valid: false,
      discountAmount: 0,
      reason: `Minimum order of Rs. ${coupon.minOrderAmount.toLocaleString("en-PK")} is required for this coupon.`,
    };
  }

  let discount = 0;
  if (coupon.type === "percentage") {
    discount = Math.round((subtotal * coupon.value) / 100);
    if (typeof coupon.maxDiscount === "number" && coupon.maxDiscount > 0) {
      discount = Math.min(discount, coupon.maxDiscount);
    }
  } else {
    discount = Math.round(coupon.value);
  }

  discount = Math.max(0, Math.min(discount, subtotal));
  return { valid: true, discountAmount: discount };
}

export function calculateShippingFee(
  city: string,
  subtotalAfterDiscount: number,
  settings: ShippingSettings = DEFAULT_SHIPPING_SETTINGS
): { fee: number; freeShippingApplied: boolean; estimatedDelivery: string } {
  const normalizedCity = city.trim().toLowerCase();
  const matchedRule = settings.cityRules.find(
    (rule) => rule.city.trim().toLowerCase() === normalizedCity
  );

  const baseFee = matchedRule ? matchedRule.fee : settings.defaultFee;
  const estimatedDelivery = matchedRule ? matchedRule.estimatedDays : "2-4 business days";

  if (
    settings.freeShippingThreshold > 0 &&
    subtotalAfterDiscount >= settings.freeShippingThreshold
  ) {
    return {
      fee: 0,
      freeShippingApplied: true,
      estimatedDelivery,
    };
  }

  return {
    fee: Math.max(0, Math.round(baseFee)),
    freeShippingApplied: false,
    estimatedDelivery,
  };
}

export function calculateOrderTotals(params: {
  items: PricedLineItem[];
  city: string;
  coupon?: Coupon | null;
  shippingSettings?: ShippingSettings;
  now?: Date;
}): OrderPricingBreakdown {
  const subtotal = calculateSubtotal(params.items);
  const couponResult = params.coupon
    ? validateCouponForSubtotal(params.coupon, subtotal, params.now)
    : { valid: false, discountAmount: 0 };

  const discountAmount = couponResult.valid ? couponResult.discountAmount : 0;
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);

  const shipping = calculateShippingFee(
    params.city,
    discountedSubtotal,
    params.shippingSettings || DEFAULT_SHIPPING_SETTINGS
  );

  return {
    subtotal,
    discountAmount,
    shippingFee: shipping.fee,
    total: discountedSubtotal + shipping.fee,
    freeShippingApplied: shipping.freeShippingApplied,
    estimatedDelivery: shipping.estimatedDelivery,
  };
}
