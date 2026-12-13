"use client";

import { useCallback, useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { useAuth } from "@/components/providers/AppProviders";
import { formatPKR } from "@/lib/constants";
import type { Order, UserProfile } from "@/types";

export default function AdminCustomersPage() {
  const { getIdToken } = useAuth();
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [selectedCustomer, setSelectedCustomer] = useState<UserProfile | null>(null);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetch(
        `/api/admin/customers${search ? `?q=${encodeURIComponent(search)}` : ""}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.ok) {
        const json = await res.json();
        setCustomers(json.customers || []);
      }
    } finally {
      setLoading(false);
    }
  }, [getIdToken, search]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const openCustomerDetail = async (uid: string) => {
    const token = await getIdToken();
    if (!token) return;
    const res = await fetch(`/api/admin/customers?uid=${uid}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const json = await res.json();
      setSelectedCustomer(json.customer);
      setCustomerOrders(json.orders || []);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Customer Directory</h1>
          <p className="text-xs text-zinc-500">
            Registered customer profiles, contact details, spending, and order history
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, phone..."
            className="w-full rounded-lg border border-zinc-300 bg-white pl-9 pr-3 py-2 text-xs outline-none focus:border-zinc-900"
          />
        </div>
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-xl bg-zinc-200/70" />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 text-zinc-500">
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Phone</th>
                <th className="p-3.5">Orders</th>
                <th className="p-3.5">Total Spent</th>
                <th className="p-3.5 text-right">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {customers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-zinc-500">
                    No registered customers found.
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.uid} className="hover:bg-zinc-50">
                    <td className="p-3.5">
                      <p className="font-semibold text-zinc-900">{c.fullName}</p>
                      <p className="text-[11px] text-zinc-500">{c.email}</p>
                    </td>
                    <td className="p-3.5 text-zinc-600">{c.phone || "—"}</td>
                    <td className="p-3.5">{c.orderCount || 0}</td>
                    <td className="p-3.5 font-semibold">{formatPKR(c.totalSpent || 0)}</td>
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openCustomerDetail(c.uid)}
                        className="rounded-lg border border-zinc-300 px-3 py-1 font-semibold text-zinc-800 hover:bg-zinc-100"
                      >
                        View History
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {selectedCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl max-h-[85vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
              <div>
                <h2 className="text-lg font-bold text-zinc-900">{selectedCustomer.fullName}</h2>
                <p className="text-xs text-zinc-500">
                  {selectedCustomer.email} • {selectedCustomer.phone || "No phone"}
                </p>
              </div>
              <button onClick={() => setSelectedCustomer(null)}>
                <X className="h-5 w-5 text-zinc-500" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="rounded-lg bg-zinc-50 p-3">
                <p className="text-zinc-500">Lifetime Orders</p>
                <p className="mt-1 text-lg font-bold text-zinc-900">
                  {selectedCustomer.orderCount || 0}
                </p>
              </div>
              <div className="rounded-lg bg-zinc-50 p-3">
                <p className="text-zinc-500">Total Spending</p>
                <p className="mt-1 text-lg font-bold text-zinc-900">
                  {formatPKR(selectedCustomer.totalSpent || 0)}
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-700 mb-2">
                Order History
              </h3>
              {customerOrders.length === 0 ? (
                <p className="text-xs text-zinc-500">No orders placed by this customer.</p>
              ) : (
                <div className="divide-y divide-zinc-200 border border-zinc-200 rounded-lg">
                  {customerOrders.map((o) => (
                    <div key={o.id} className="flex items-center justify-between p-3 text-xs">
                      <div>
                        <p className="font-semibold text-zinc-900">{o.orderNumber}</p>
                        <p className="text-zinc-500">
                          {new Date(o.createdAt).toLocaleDateString("en-PK")} • {o.status}
                        </p>
                      </div>
                      <span className="font-semibold">{formatPKR(o.total)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
