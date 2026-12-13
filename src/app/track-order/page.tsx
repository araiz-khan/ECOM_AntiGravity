"use client";

import { useState } from "react";
import { ExternalLink, PackageSearch } from "lucide-react";
import { OrderTimeline } from "@/components/storefront/OrderTimeline";
import { useToast } from "@/components/providers/AppProviders";
import { formatPKR } from "@/lib/constants";
import type { OrderCourierInfo, OrderItem, OrderStatus, OrderStatusHistoryEntry } from "@/types";

interface TrackedOrder {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  statusHistory: OrderStatusHistoryEntry[];
  courier?: OrderCourierInfo | null;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  total: number;
  city: string;
  createdAt: string;
}

export default function TrackOrderPage() {
  const { showToast } = useToast();
  const [orderNumber, setOrderNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber, phone }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Order not found.", "error");
        setOrder(null);
      } else {
        setOrder(json.order);
      }
    } catch {
      showToast("Failed to look up order.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="text-center">
        <PackageSearch className="mx-auto h-10 w-10 text-zinc-800" />
        <h1 className="mt-3 font-serif-display text-3xl font-semibold text-zinc-900">
          Track Your Order
        </h1>
        <p className="mt-2 text-sm text-zinc-500">
          Enter your order number (e.g., KA-261210-ABCD) and the phone number used at checkout.
        </p>
      </div>

      <form
        onSubmit={handleLookup}
        className="mt-8 rounded-xl border border-zinc-200 bg-white p-6 grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        <input
          type="text"
          required
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value)}
          placeholder="Order Number"
          className="rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-900"
        />
        <input
          type="tel"
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Phone (e.g. 03001234567)"
          className="rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-900"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
        >
          {loading ? "Checking..." : "Track Order"}
        </button>
      </form>

      {order && (
        <div className="mt-8 rounded-xl border border-zinc-200 bg-white p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4">
            <div>
              <p className="text-xs text-zinc-500">Order</p>
              <h2 className="text-lg font-bold text-zinc-900">{order.orderNumber}</h2>
            </div>
            <div className="text-right">
              <p className="text-xs text-zinc-500">Current Status</p>
              <span className="inline-block rounded-full bg-zinc-900 px-3 py-1 text-xs font-semibold text-white">
                {order.status}
              </span>
            </div>
          </div>

          {order.courier?.trackingNumber && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-zinc-50 border border-zinc-200 p-4 text-sm">
              <div>
                <span className="text-zinc-500">Courier:</span>{" "}
                <strong className="text-zinc-900">{order.courier.provider}</strong>
                <span className="mx-2 text-zinc-300">|</span>
                <span className="text-zinc-500">Tracking #:</span>{" "}
                <strong className="font-mono text-zinc-900">
                  {order.courier.trackingNumber}
                </strong>
              </div>
              {order.courier.trackingUrl && (
                <a
                  href={order.courier.trackingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-900 underline"
                >
                  Track on {order.courier.provider}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          )}

          <OrderTimeline currentStatus={order.status} history={order.statusHistory} />

          <div className="border-t border-zinc-200 pt-4 text-sm">
            <h3 className="font-semibold text-zinc-900 mb-2">Items</h3>
            <div className="space-y-1.5">
              {order.items.map((item, idx) => (
                <div key={idx} className="flex justify-between text-zinc-700">
                  <span>
                    {item.title} ({item.size} / {item.color}) × {item.quantity}
                  </span>
                  <span>{formatPKR(item.unitPrice * item.quantity)}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex justify-between border-t border-zinc-200 pt-3 font-semibold text-zinc-900">
              <span>Total COD</span>
              <span>{formatPKR(order.total)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
