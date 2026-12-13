"use client";

import Link from "next/link";
import { useState } from "react";
import { useStoreSettings, useToast } from "@/components/providers/AppProviders";
import { STORE_NAME } from "@/lib/constants";

export function Footer() {
  const { general } = useStoreSettings();
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Unable to subscribe right now.", "error");
      } else {
        showToast("Welcome! You're subscribed to updates & offers.", "success");
        setEmail("");
      }
    } catch {
      showToast("Network error while subscribing.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="no-print border-t border-zinc-200 bg-zinc-950 text-zinc-300">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="space-y-4">
            <h3 className="font-serif-display text-2xl font-semibold text-white">
              {general.storeName || STORE_NAME}
            </h3>
            <p className="text-sm leading-relaxed text-zinc-400">
              {general.tagline}. Thoughtfully crafted apparel and modern lifestyle goods delivered
              across Pakistan with Cash on Delivery.
            </p>
            <div className="text-xs text-zinc-400 space-y-1">
              <p>{general.address}</p>
              <p>Support: {general.supportPhone}</p>
              <p>Email: {general.supportEmail}</p>
            </div>
          </div>

          {/* Shop */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white">
              Shop
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-zinc-400">
              <li>
                <Link href="/shop" className="hover:text-white transition-colors">
                  All Products
                </Link>
              </li>
              <li>
                <Link href="/shop?filter=new" className="hover:text-white transition-colors">
                  New Arrivals
                </Link>
              </li>
              <li>
                <Link href="/shop?filter=bestseller" className="hover:text-white transition-colors">
                  Best Sellers
                </Link>
              </li>
              <li>
                <Link href="/shop?filter=featured" className="hover:text-white transition-colors">
                  Featured Collection
                </Link>
              </li>
              <li>
                <Link href="/cart" className="hover:text-white transition-colors">
                  Shopping Bag
                </Link>
              </li>
            </ul>
          </div>

          {/* Customer Care & Policies */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white">
              Customer Care & Policies
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-zinc-400">
              <li>
                <Link href="/track-order" className="hover:text-white transition-colors">
                  Track Your Order
                </Link>
              </li>
              <li>
                <Link href="/account" className="hover:text-white transition-colors">
                  Customer Account
                </Link>
              </li>
              <li>
                <Link href="/policies/shipping" className="hover:text-white transition-colors">
                  Shipping & COD Policy
                </Link>
              </li>
              <li>
                <Link href="/policies/returns" className="hover:text-white transition-colors">
                  Returns & Exchanges
                </Link>
              </li>
              <li>
                <Link href="/policies/privacy" className="hover:text-white transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/policies/terms" className="hover:text-white transition-colors">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>

          {/* Newsletter */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white">
              Private Dispatch
            </h4>
            <p className="mt-4 text-sm text-zinc-400">
              Receive seasonal lookbooks, restock alerts, and subscriber-only codes.
            </p>
            <form onSubmit={handleSubscribe} className="mt-4 flex flex-col gap-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="rounded-lg border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-zinc-500"
              />
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-zinc-200 disabled:opacity-60 transition-colors"
              >
                {submitting ? "Subscribing..." : "Subscribe"}
              </button>
            </form>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-zinc-800 pt-8 text-xs text-zinc-500 sm:flex-row">
          <p>
            © {new Date().getFullYear()} {general.storeName || STORE_NAME}. All rights reserved.
          </p>
          <div className="flex items-center gap-4">
            <span>Cash on Delivery (COD)</span>
            <span>•</span>
            <span>TCS / Leopards / M&P / Trax</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
