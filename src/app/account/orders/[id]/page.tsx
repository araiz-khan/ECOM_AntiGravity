"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { useAuth, useToast } from "@/components/providers/AppProviders";
import { OrderTimeline } from "@/components/storefront/OrderTimeline";
import { formatPKR } from "@/lib/constants";
import type { Order } from "@/types";

export default function CustomerOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const { user, getIdToken } = useAuth();
  const { showToast } = useToast();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelReason, setCancelReason] = useState("");
  const [requestingCancel, setRequestingCancel] = useState(false);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const token = await getIdToken();
        const res = await fetch(`/api/orders/${params.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const json = await res.json();
          setOrder(json.order);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [params.id, user, getIdToken]);

  const handleRequestCancellation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setRequestingCancel(true);
    try {
      const token = await getIdToken();
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: "request_cancellation",
          reason: cancelReason,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Could not submit cancellation request.", "error");
      } else {
        setOrder(json.order);
        showToast("Cancellation request submitted to our support team.");
      }
    } finally {
      setRequestingCancel(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="h-64 animate-pulse rounded-xl bg-zinc-200/70" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-base font-medium text-zinc-900">Order not found or unauthorized.</p>
        <Link href="/account" className="mt-4 inline-block text-sm font-semibold underline">
          Back to Account
        </Link>
      </div>
    );
  }

  const canRequestCancellation =
    ["Pending", "Confirmed"].includes(order.status) && !order.cancellationRequest?.requested;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Link
        href="/account"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Orders
      </Link>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-5">
        <div>
          <h1 className="font-serif-display text-2xl font-semibold text-zinc-900">
            Order {order.orderNumber}
          </h1>
          <p className="text-xs text-zinc-500">
            Placed on {new Date(order.createdAt).toLocaleString("en-PK")}
          </p>
        </div>
        <span className="rounded-full bg-zinc-900 px-3.5 py-1 text-xs font-semibold text-white">
          {order.status}
        </span>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-12">
        <div className="md:col-span-7 space-y-6">
          <div className="rounded-xl border border-zinc-200 bg-white p-6">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-900">
              Order Timeline
            </h2>
            <OrderTimeline currentStatus={order.status} history={order.statusHistory} />
          </div>

          {order.courier?.trackingNumber && (
            <div className="rounded-xl border border-zinc-200 bg-white p-5 flex items-center justify-between text-sm">
              <div>
                <p className="text-xs text-zinc-500">Courier Dispatch</p>
                <p className="font-semibold text-zinc-900">
                  {order.courier.provider} — {order.courier.trackingNumber}
                </p>
              </div>
              {order.courier.trackingUrl && (
                <a
                  href={order.courier.trackingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-900 underline"
                >
                  Track Parcel <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          )}

          {order.cancellationRequest?.requested && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              Cancellation requested on{" "}
              {new Date(order.cancellationRequest.requestedAt).toLocaleString("en-PK")}: &ldquo;
              {order.cancellationRequest.reason}&rdquo;
            </div>
          )}

          {canRequestCancellation && (
            <form
              onSubmit={handleRequestCancellation}
              className="rounded-xl border border-zinc-200 bg-white p-5 space-y-3"
            >
              <h3 className="text-sm font-semibold text-zinc-900">Request Cancellation</h3>
              <p className="text-xs text-zinc-500">
                Your order has not shipped yet. You can submit a cancellation request below.
              </p>
              <input
                type="text"
                required
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Reason for cancellation"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={requestingCancel}
                className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                {requestingCancel ? "Submitting..." : "Submit Cancellation Request"}
              </button>
            </form>
          )}
        </div>

        <div className="md:col-span-5 space-y-5">
          <div className="rounded-xl border border-zinc-200 bg-white p-5 space-y-3 text-sm">
            <h2 className="font-semibold text-zinc-900">Items & Payment</h2>
            <div className="divide-y divide-zinc-200">
              {order.items.map((item, idx) => (
                <div key={idx} className="py-2.5 flex justify-between gap-2">
                  <div>
                    <p className="font-medium text-zinc-900">{item.title}</p>
                    <p className="text-xs text-zinc-500">
                      {item.size} / {item.color} × {item.quantity}
                    </p>
                  </div>
                  <span className="font-medium">
                    {formatPKR(item.unitPrice * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-zinc-200 pt-3 space-y-1.5 text-xs">
              <div className="flex justify-between text-zinc-600">
                <span>Subtotal</span>
                <span>{formatPKR(order.subtotal)}</span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount ({order.couponCode})</span>
                  <span>-{formatPKR(order.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-zinc-600">
                <span>Shipping</span>
                <span>{order.shippingFee === 0 ? "Free" : formatPKR(order.shippingFee)}</span>
              </div>
              <div className="flex justify-between border-t border-zinc-200 pt-2 text-sm font-bold text-zinc-900">
                <span>Total (COD)</span>
                <span>{formatPKR(order.total)}</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-white p-5 text-xs text-zinc-600 space-y-1">
            <h3 className="text-sm font-semibold text-zinc-900 mb-2">Delivery Address</h3>
            <p className="font-medium text-zinc-800">{order.customer.fullName}</p>
            <p>{order.customer.address}</p>
            <p>{order.customer.city}</p>
            <p>{order.customer.phone}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
