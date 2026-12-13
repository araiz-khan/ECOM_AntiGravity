"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Banknote, Lock, ShieldCheck, Tag, Truck } from "lucide-react";
import { useAuth, useCart, useStoreSettings, useToast } from "@/components/providers/AppProviders";
import { trackMetaEvent } from "@/components/meta/MetaPixel";
import { generateMetaEventId } from "@/lib/meta/client-events";
import { calculateShippingFee } from "@/lib/pricing";
import { PAKISTANI_CITIES, formatPKR, isValidPakistaniPhone } from "@/lib/constants";
import { getThumbnailUrl } from "@/lib/cloudinary";

export default function CheckoutPage() {
  const router = useRouter();
  const { items, subtotal, appliedCoupon, setAppliedCoupon, clearCart } = useCart();
  const { user, getIdToken } = useAuth();
  const { shipping } = useStoreSettings();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Lahore");
  const [postalCode, setPostalCode] = useState("");
  const [notes, setNotes] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Idempotency key & Meta Purchase event ID per checkout session
  const idempotencyKeyRef = useRef<string>(
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? `ord_${crypto.randomUUID()}`
      : `ord_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
  );
  const purchaseEventIdRef = useRef<string>(generateMetaEventId("purchase"));
  const initiateFiredRef = useRef(false);

  // Pre-fill from logged-in customer profile
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await getIdToken();
        if (!token) return;
        const res = await fetch("/api/account/profile", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const { profile } = await res.json();
        if (cancelled || !profile) return;
        if (profile.fullName) setFullName((p) => p || profile.fullName);
        if (profile.phone) setPhone((p) => p || profile.phone);
        if (profile.email) setEmail((p) => p || profile.email);
        const defAddr =
          profile.savedAddresses?.find((a: { isDefault?: boolean }) => a.isDefault) ||
          profile.savedAddresses?.[0];
        if (defAddr) {
          setAddress((p) => p || defAddr.address);
          if (defAddr.city) setCity(defAddr.city);
          if (defAddr.postalCode) setPostalCode((p) => p || defAddr.postalCode);
        }
      } catch {
        // ignore prefill error
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, getIdToken]);

  const discount = appliedCoupon ? Math.min(appliedCoupon.discountAmount, subtotal) : 0;
  const discountedSubtotal = Math.max(0, subtotal - discount);

  const shippingBreakdown = useMemo(
    () => calculateShippingFee(city, discountedSubtotal, shipping),
    [city, discountedSubtotal, shipping]
  );

  const grandTotal = discountedSubtotal + shippingBreakdown.fee;

  useEffect(() => {
    if (items.length > 0 && !initiateFiredRef.current) {
      initiateFiredRef.current = true;
      trackMetaEvent("InitiateCheckout", {
        currency: "PKR",
        value: grandTotal,
        num_items: items.reduce((s, i) => s + i.quantity, 0),
        content_ids: items.map((i) => i.productId),
        content_type: "product",
      });
    }
  }, [items, grandTotal]);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponInput.trim(), subtotal }),
      });
      const json = await res.json();
      if (!res.ok || !json.valid) {
        showToast(json.error || "Invalid coupon.", "error");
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
      showToast("Failed to validate coupon.", "error");
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      showToast("Your bag is empty.", "error");
      return;
    }
    if (!isValidPakistaniPhone(phone)) {
      showToast("Please enter a valid Pakistani mobile/phone number (e.g. 03001234567).", "error");
      return;
    }

    setSubmitting(true);
    try {
      const token = user ? await getIdToken() : null;
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          idempotencyKey: idempotencyKeyRef.current,
          metaEventId: purchaseEventIdRef.current,
          eventSourceUrl: window.location.href,
          couponCode: appliedCoupon?.code || null,
          customer: {
            fullName,
            phone,
            email,
            address,
            city,
            postalCode,
            notes,
          },
          items: items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            quantity: i.quantity,
          })),
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Unable to place order.", "error");
        return;
      }

      const placedOrder = json.order;
      // Fire browser Meta Pixel Purchase with exact matching eventID for CAPI deduplication
      if (!json.duplicate && typeof window !== "undefined" && typeof window.fbq === "function") {
        window.fbq(
          "track",
          "Purchase",
          {
            currency: "PKR",
            value: placedOrder.total,
            content_ids: placedOrder.items.map((i: { productId: string }) => i.productId),
            content_type: "product",
            num_items: placedOrder.items.reduce(
              (s: number, i: { quantity: number }) => s + i.quantity,
              0
            ),
          },
          { eventID: placedOrder.metaEventId || purchaseEventIdRef.current }
        );
      }

      // Persist minimal receipt in sessionStorage for guest confirmation page
      try {
        sessionStorage.setItem(`order_receipt_${placedOrder.id}`, JSON.stringify(placedOrder));
      } catch {
        // ignore
      }

      clearCart();
      showToast(`Order ${placedOrder.orderNumber} placed successfully!`);
      router.push(`/orders/success/${placedOrder.id}`);
    } catch {
      showToast("Network error while placing order. You may safely retry.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="font-serif-display text-3xl font-semibold text-zinc-900">
          Your Bag is Empty
        </h1>
        <p className="mt-2 text-sm text-zinc-500">
          Add items to your shopping bag before proceeding to checkout.
        </p>
        <Link
          href="/shop"
          className="mt-6 inline-block rounded-lg bg-zinc-900 px-6 py-3 text-sm font-semibold text-white hover:bg-zinc-800"
        >
          Return to Shop
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex items-center justify-between border-b border-zinc-200 pb-5">
        <div>
          <h1 className="font-serif-display text-3xl font-semibold text-zinc-900">Checkout</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Secure Cash on Delivery across Pakistan
          </p>
        </div>
        <div className="hidden sm:flex items-center gap-1.5 text-xs font-medium text-zinc-600">
          <Lock className="h-4 w-4 text-emerald-600" />
          <span>Server-verified pricing & stock</span>
        </div>
      </div>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Customer & Shipping Form */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-xl border border-zinc-200 bg-white p-6 space-y-4">
            <h2 className="text-base font-semibold text-zinc-900">Delivery Information</h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-zinc-700">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Bilal Ahmed"
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700">
                  Mobile / Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0300 1234567"
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700">
                Email Address (for order updates)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700">
                Complete Delivery Address *
              </label>
              <textarea
                required
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="House / Street / Block / Sector / Nearest Landmark"
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-900"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-zinc-700">City *</label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-zinc-900"
                >
                  {PAKISTANI_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700">
                  Postal Code (Optional)
                </label>
                <input
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="e.g., 54600"
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700">
                Order / Delivery Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Call before delivery, office hours, etc."
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-900"
              />
            </div>
          </div>

          {/* Payment Method */}
          <div className="rounded-xl border border-zinc-200 bg-white p-6 space-y-3">
            <h2 className="text-base font-semibold text-zinc-900">Payment Method</h2>

            <label className="flex items-start gap-3 rounded-xl border-2 border-zinc-900 bg-zinc-50 p-4 cursor-pointer">
              <input
                type="radio"
                name="paymentMethod"
                value="cod"
                checked
                readOnly
                className="mt-1 accent-zinc-900"
              />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <Banknote className="h-4 w-4 text-zinc-900" />
                  <span className="text-sm font-semibold text-zinc-900">
                    Cash on Delivery (COD)
                  </span>
                </div>
                <p className="mt-1 text-xs text-zinc-600">
                  Pay in cash when your parcel arrives at your doorstep. Estimated delivery for{" "}
                  <strong>{city}</strong>: {shippingBreakdown.estimatedDelivery}.
                </p>
              </div>
            </label>

            <div className="rounded-xl border border-dashed border-zinc-200 px-4 py-3 text-xs text-zinc-500">
              Online card / wallet gateway integration slot — currently Cash on Delivery is active.
            </div>
          </div>
        </div>

        {/* Right: Order Summary */}
        <aside className="lg:col-span-5">
          <div className="sticky top-24 rounded-xl border border-zinc-200 bg-white p-6 space-y-5">
            <h2 className="text-base font-semibold text-zinc-900">Order Summary</h2>

            <ul className="divide-y divide-zinc-200 max-h-72 overflow-y-auto pr-1">
              {items.map((item) => (
                <li
                  key={`${item.productId}_${item.variantId}`}
                  className="flex items-center gap-3 py-3"
                >
                  <Image
                    src={getThumbnailUrl(item.imageUrl, 120)}
                    alt={item.title}
                    width={56}
                    height={64}
                    className="h-16 w-14 rounded-lg border border-zinc-200 object-cover bg-zinc-100 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-zinc-900 truncate">{item.title}</p>
                    <p className="text-xs text-zinc-500">
                      {item.size} / {item.color} × {item.quantity}
                    </p>
                  </div>
                  <p className="text-sm font-semibold text-zinc-900">
                    {formatPKR(item.unitPrice * item.quantity)}
                  </p>
                </li>
              ))}
            </ul>

            {/* Coupon */}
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
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Promo code"
                  className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
                />
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
                >
                  Apply
                </button>
              </div>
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
                <span className="flex items-center gap-1">
                  <Truck className="h-3.5 w-3.5" />
                  Shipping ({city})
                </span>
                <span>
                  {shippingBreakdown.freeShippingApplied ? (
                    <span className="font-semibold text-emerald-700">Free</span>
                  ) : (
                    formatPKR(shippingBreakdown.fee)
                  )}
                </span>
              </div>
              <div className="flex justify-between border-t border-zinc-200 pt-3 text-lg font-semibold text-zinc-900">
                <span>Total Payable (COD)</span>
                <span>{formatPKR(grandTotal)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-zinc-900 py-3.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 transition-colors"
            >
              {submitting ? "Confirming Order..." : `Place Order — ${formatPKR(grandTotal)}`}
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-500">
              <ShieldCheck className="h-3.5 w-3.5 text-zinc-700" />
              <span>Protected against duplicate charges & overselling</span>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
