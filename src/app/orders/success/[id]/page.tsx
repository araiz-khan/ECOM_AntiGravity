"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CheckCircle2, Package, ArrowRight } from "lucide-react";
import { useAuth } from "@/components/providers/AppProviders";
import { formatPKR } from "@/lib/constants";
import type { Order } from "@/types";

export default function OrderSuccessPage() {
  const params = useParams<{ id: string }>();
  const { user, getIdToken } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);

  useEffect(() => {
    try {
      const cached = sessionStorage.getItem(`order_receipt_${params.id}`);
      if (cached) {
        setOrder(JSON.parse(cached));
        return;
      }
    } catch {
      // ignore
    }

    if (user) {
      (async () => {
        const token = await getIdToken();
        if (!token) return;
        const res = await fetch(`/api/orders/${params.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const json = await res.json();
          setOrder(json.order);
        }
      })();
    }
  }, [params.id, user, getIdToken]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h1 className="mt-4 font-serif-display text-3xl font-semibold text-zinc-900">
          Thank You for Your Order
        </h1>
        <p className="mt-2 text-sm text-zinc-600">
          Your Cash on Delivery order has been confirmed and sent to our fulfillment team.
        </p>

        {order ? (
          <div className="mt-8 text-left space-y-5 border-t border-zinc-200 pt-6">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-zinc-50 p-4 border border-zinc-200">
              <div>
                <p className="text-xs text-zinc-500">Order Number</p>
                <p className="text-base font-bold text-zinc-900">{order.orderNumber}</p>
              </div>
              <div>
                <p className="text-xs text-zinc-500">Payable on Delivery</p>
                <p className="text-base font-bold text-zinc-900">{formatPKR(order.total)}</p>
              </div>
            </div>

            <div className="text-sm text-zinc-700 space-y-1">
              <p className="font-semibold text-zinc-900">Delivery To:</p>
              <p>{order.customer.fullName}</p>
              <p>{order.customer.address}</p>
              <p>
                {order.customer.city} • {order.customer.phone}
              </p>
            </div>

            <div className="divide-y divide-zinc-200 border-t border-zinc-200 pt-2">
              {order.items.map((item, idx) => (
                <div key={idx} className="flex justify-between py-2.5 text-sm">
                  <span>
                    {item.title} ({item.size} / {item.color}) × {item.quantity}
                  </span>
                  <span className="font-medium">
                    {formatPKR(item.unitPrice * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-6 rounded-xl bg-zinc-50 p-4 text-xs text-zinc-600">
            Order ID: <span className="font-mono font-semibold">{params.id}</span>
          </div>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/track-order"
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-5 py-2.5 text-sm font-medium text-zinc-900 hover:bg-zinc-50"
          >
            <Package className="h-4 w-4" />
            <span>Track Order</span>
          </Link>
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
          >
            <span>Continue Shopping</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
