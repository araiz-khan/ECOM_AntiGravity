"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2 } from "lucide-react";
import { useCart, useStoreSettings, useToast } from "@/components/providers/AppProviders";
import { formatPKR } from "@/lib/constants";
import { getThumbnailUrl } from "@/lib/cloudinary";

export default function CartPage() {
  const {
    items,
    updateQuantity,
    removeItem,
    subtotal,
    appliedCoupon,
    setAppliedCoupon,
  } = useCart();
  const { shipping } = useStoreSettings();
  const { showToast } = useToast();

  const [couponCode, setCouponCode] = useState("");
  const [validating, setValidating] = useState(false);

  const discount = appliedCoupon ? Math.min(appliedCoupon.discountAmount, subtotal) : 0;
  const netSubtotal = Math.max(0, subtotal - discount);
  const freeShippingRemaining = Math.max(0, shipping.freeShippingThreshold - netSubtotal);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) return;
    setValidating(true);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponCode.trim(), subtotal }),
      });
      const json = await res.json();
      if (!res.ok || !json.valid) {
        showToast(json.error || "Invalid coupon code.", "error");
      } else {
        setAppliedCoupon({
          code: json.code,
          type: json.type,
          value: json.value,
          discountAmount: json.discountAmount,
        });
        showToast(`Coupon ${json.code} applied!`);
        setCouponCode("");
      }
    } catch {
      showToast("Failed to validate coupon.", "error");
    } finally {
      setValidating(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <ShoppingBag className="mx-auto h-14 w-14 text-zinc-300" />
        <h1 className="mt-4 font-serif-display text-3xl font-semibold text-zinc-900">
          Your Shopping Bag is Empty
        </h1>
        <p className="mt-2 text-sm text-zinc-500">
          Discover our latest seasonal drops and everyday essentials.
        </p>
        <Link
          href="/shop"
          className="mt-7 inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-6 py-3 text-sm font-semibold text-white hover:bg-zinc-800"
        >
          <span>Continue Shopping</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-serif-display text-3xl font-semibold text-zinc-900">Shopping Bag</h1>

      {/* Free shipping meter */}
      {shipping.freeShippingThreshold > 0 && (
        <div className="mt-4 rounded-xl border border-zinc-200 bg-white p-4">
          <p className="text-xs font-medium text-zinc-700">
            {freeShippingRemaining === 0
              ? "You've unlocked Free Nationwide Shipping!"
              : `Add ${formatPKR(freeShippingRemaining)} more to unlock Free Nationwide Shipping.`}
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
            <div
              className="h-full bg-zinc-900 transition-all duration-300"
              style={{
                width: `${Math.min(
                  100,
                  Math.round((netSubtotal / shipping.freeShippingThreshold) * 100)
                )}%`,
              }}
            />
          </div>
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <div className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white">
            {items.map((item) => (
              <div
                key={`${item.productId}_${item.variantId}`}
                className="flex gap-4 p-4 sm:p-6"
              >
                <Image
                  src={getThumbnailUrl(item.imageUrl, 200)}
                  alt={item.title}
                  width={88}
                  height={112}
                  className="h-28 w-22 rounded-lg border border-zinc-200 object-cover bg-zinc-100 shrink-0"
                />
                <div className="flex flex-1 flex-col justify-between">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <Link
                        href={`/products/${item.slug}`}
                        className="text-base font-medium text-zinc-900 hover:underline"
                      >
                        {item.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        Size: {item.size} • Color: {item.color} • SKU: {item.sku}
                      </p>
                      <p className="mt-1.5 text-sm font-semibold text-zinc-900">
                        {formatPKR(item.unitPrice)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.productId, item.variantId)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-rose-600"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-4 flex items-center justify-between">
                    <div className="inline-flex items-center rounded-lg border border-zinc-300">
                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(item.productId, item.variantId, item.quantity - 1)
                        }
                        className="px-3 py-1.5 text-zinc-600 hover:bg-zinc-100"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="px-3 text-sm font-medium">{item.quantity}</span>
                      <button
                        type="button"
                        disabled={item.quantity >= item.maxStock}
                        onClick={() =>
                          updateQuantity(item.productId, item.variantId, item.quantity + 1)
                        }
                        className="px-3 py-1.5 text-zinc-600 hover:bg-zinc-100 disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="text-sm font-semibold text-zinc-900">
                      {formatPKR(item.unitPrice * item.quantity)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <aside className="lg:col-span-4">
          <div className="sticky top-24 rounded-xl border border-zinc-200 bg-white p-6 space-y-5">
            <h2 className="text-lg font-semibold text-zinc-900">Order Summary</h2>

            {appliedCoupon ? (
              <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                <span className="flex items-center gap-1.5 font-medium">
                  <Tag className="h-3.5 w-3.5" />
                  {appliedCoupon.code} (-{formatPKR(discount)})
                </span>
                <button
                  type="button"
                  onClick={() => setAppliedCoupon(null)}
                  className="font-semibold hover:underline"
                >
                  Remove
                </button>
              </div>
            ) : (
              <form onSubmit={handleApplyCoupon} className="flex gap-2">
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder="Enter coupon code"
                  className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
                />
                <button
                  type="submit"
                  disabled={validating}
                  className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 disabled:opacity-60"
                >
                  {validating ? "..." : "Apply"}
                </button>
              </form>
            )}

            <div className="space-y-2 border-t border-zinc-200 pt-4 text-sm">
              <div className="flex justify-between text-zinc-600">
                <span>Subtotal</span>
                <span>{formatPKR(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span>-{formatPKR(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-zinc-600">
                <span>Shipping</span>
                <span>Calculated at checkout</span>
              </div>
              <div className="flex justify-between border-t border-zinc-200 pt-3 text-base font-semibold text-zinc-900">
                <span>Total (Excl. Shipping)</span>
                <span>{formatPKR(netSubtotal)}</span>
              </div>
            </div>

            <Link
              href="/checkout"
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-zinc-900 py-3 text-sm font-semibold text-white hover:bg-zinc-800 transition-colors"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
