"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { Minus, Plus, ShoppingBag, Tag, Trash2, X } from "lucide-react";
import { useCart, useToast } from "@/components/providers/AppProviders";
import { formatPKR } from "@/lib/constants";
import { getThumbnailUrl } from "@/lib/cloudinary";

export function CartDrawer() {
  const {
    items,
    isDrawerOpen,
    closeDrawer,
    updateQuantity,
    removeItem,
    subtotal,
    appliedCoupon,
    setAppliedCoupon,
  } = useCart();
  const { showToast } = useToast();

  const [couponInput, setCouponInput] = useState("");
  const [validating, setValidating] = useState(false);

  if (!isDrawerOpen) return null;

  const discount = appliedCoupon ? Math.min(appliedCoupon.discountAmount, subtotal) : 0;
  const totalAfterDiscount = Math.max(0, subtotal - discount);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setValidating(true);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponInput.trim(), subtotal }),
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
        setCouponInput("");
      }
    } catch {
      showToast("Could not validate coupon.", "error");
    } finally {
      setValidating(false);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
        onClick={closeDrawer}
        aria-hidden="true"
      />

      <aside
        aria-label="Shopping Bag"
        className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-zinc-900" />
            <h2 className="text-base font-semibold text-zinc-900">Your Shopping Bag</h2>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
            aria-label="Close bag"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="h-12 w-12 text-zinc-300" />
              <p className="mt-4 text-base font-medium text-zinc-900">Your bag is empty</p>
              <p className="mt-1 text-sm text-zinc-500">
                Explore our new arrivals and seasonal pieces.
              </p>
              <Link
                href="/shop"
                onClick={closeDrawer}
                className="mt-6 rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-800"
              >
                Browse Collection
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-200">
              {items.map((item) => (
                <li key={`${item.productId}_${item.variantId}`} className="flex gap-4 py-4">
                  <Image
                    src={getThumbnailUrl(item.imageUrl, 160) || "/placeholder.png"}
                    alt={item.title}
                    width={80}
                    height={96}
                    className="h-24 w-20 rounded-lg border border-zinc-200 object-cover bg-zinc-100 shrink-0"
                  />
                  <div className="flex flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/products/${item.slug}`}
                          onClick={closeDrawer}
                          className="text-sm font-medium text-zinc-900 hover:underline line-clamp-1"
                        >
                          {item.title}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeItem(item.productId, item.variantId)}
                          className="text-zinc-400 hover:text-rose-600"
                          aria-label={`Remove ${item.title}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {item.size} / {item.color}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-zinc-900">
                        {formatPKR(item.unitPrice)}
                      </p>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-lg border border-zinc-300">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.productId, item.variantId, item.quantity - 1)
                          }
                          className="px-2 py-1 text-zinc-600 hover:bg-zinc-100"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-medium text-zinc-900">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={item.quantity >= item.maxStock}
                          onClick={() =>
                            updateQuantity(item.productId, item.variantId, item.quantity + 1)
                          }
                          className="px-2 py-1 text-zinc-600 hover:bg-zinc-100 disabled:opacity-40"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="text-xs font-medium text-zinc-700">
                        {formatPKR(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-zinc-200 bg-zinc-50 px-5 py-4 space-y-4">
            {/* Coupon Form */}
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
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Promo code"
                  className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-zinc-900"
                />
                <button
                  type="submit"
                  disabled={validating}
                  className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 disabled:opacity-60"
                >
                  {validating ? "..." : "Apply"}
                </button>
              </form>
            )}

            <div className="space-y-1.5 text-sm">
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
              <div className="flex justify-between text-base font-semibold text-zinc-900 pt-1 border-t border-zinc-200">
                <span>Estimated Total</span>
                <span>{formatPKR(totalAfterDiscount)}</span>
              </div>
              <p className="text-[11px] text-zinc-500">
                Shipping fee calculated by city at checkout.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Link
                href="/cart"
                onClick={closeDrawer}
                className="flex items-center justify-center rounded-lg border border-zinc-300 bg-white py-2.5 text-sm font-medium text-zinc-900 hover:bg-zinc-100"
              >
                View Bag
              </Link>
              <Link
                href="/checkout"
                onClick={closeDrawer}
                className="flex items-center justify-center rounded-lg bg-zinc-900 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
              >
                Checkout
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
