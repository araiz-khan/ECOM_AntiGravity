"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Clock,
  ShoppingBag,
  TrendingUp,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/providers/AppProviders";
import { formatPKR } from "@/lib/constants";

interface OverviewData {
  configured: boolean;
  metrics: {
    totalRevenue: number;
    totalOrders: number;
    todaysSales: number;
    monthlySales: number;
    averageOrderValue: number;
    totalCustomers: number;
    pendingOrders: number;
    deliveredOrders: number;
    lowStockCount: number;
  };
  lowStockProducts: Array<{
    id: string;
    title: string;
    totalStock: number;
    lowStockThreshold: number;
  }>;
  bestSellingProducts: Array<{
    id: string;
    title: string;
    salesCount: number;
    price: number;
    totalStock: number;
  }>;
  chart: Array<{ label: string; revenue: number; orders: number }>;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    customer: { fullName: string; city: string };
    total: number;
    status: string;
    createdAt: string;
  }>;
}

export default function AdminOverviewPage() {
  const { getIdToken } = useAuth();
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly" | "yearly">("daily");
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetch(`/api/admin/overview?period=${period}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [getIdToken, period]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (loading && !data) {
    return <div className="h-64 animate-pulse rounded-xl bg-zinc-200/70" />;
  }

  if (!data || !data.metrics) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-600">
        Unable to load dashboard analytics. Verify Firebase Admin configuration in <code>.env.local</code>.
      </div>
    );
  }

  const m = data.metrics;
  const maxRevenue = Math.max(1, ...data.chart.map((c) => c.revenue));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Store Overview</h1>
          <p className="text-xs text-zinc-500">Live metrics from Cloud Firestore</p>
        </div>
        <div className="flex gap-1.5 rounded-lg border border-zinc-200 bg-white p-1">
          {(["daily", "weekly", "monthly", "yearly"] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                period === p ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100"
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: "Total Revenue", value: formatPKR(m.totalRevenue), icon: Banknote },
          { label: "Today's Sales", value: formatPKR(m.todaysSales), icon: TrendingUp },
          { label: "Monthly Sales", value: formatPKR(m.monthlySales), icon: Banknote },
          { label: "Avg. Order Value", value: formatPKR(m.averageOrderValue), icon: ShoppingBag },
          { label: "Total Orders", value: String(m.totalOrders), icon: ShoppingBag },
          { label: "Pending Orders", value: String(m.pendingOrders), icon: Clock },
          { label: "Delivered Orders", value: String(m.deliveredOrders), icon: CheckCircle2 },
          { label: "Total Customers", value: String(m.totalCustomers), icon: Users },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="rounded-xl border border-zinc-200 bg-white p-4">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>{kpi.label}</span>
                <Icon className="h-4 w-4 text-zinc-400" />
              </div>
              <p className="mt-2 text-xl font-bold text-zinc-900">{kpi.value}</p>
            </div>
          );
        })}
      </div>

      {/* Sales Chart */}
      <div className="rounded-xl border border-zinc-200 bg-white p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-900 capitalize">{period} Revenue Trend</h2>
          <span className="text-xs text-zinc-500">PKR</span>
        </div>
        <div className="flex h-52 items-end gap-2 pt-4">
          {data.chart.map((bar) => {
            const pct = Math.max(4, Math.round((bar.revenue / maxRevenue) * 100));
            return (
              <div key={bar.label} className="group flex flex-1 flex-col items-center gap-1.5 h-full justify-end">
                <div className="relative flex w-full flex-col items-center justify-end h-40">
                  <span className="mb-1 hidden group-hover:block rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] text-white whitespace-nowrap">
                    {formatPKR(bar.revenue)} ({bar.orders})
                  </span>
                  <div
                    className="w-full max-w-[36px] rounded-t-md bg-zinc-900 transition-all group-hover:bg-zinc-700"
                    style={{ height: `${bar.revenue === 0 ? 3 : pct}%` }}
                  />
                </div>
                <span className="text-[10px] text-zinc-500 truncate max-w-full">{bar.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Best Selling Products */}
        <div className="rounded-xl border border-zinc-200 bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-900">Best-Selling Products</h2>
            <Link href="/admin/products" className="text-xs font-semibold text-zinc-700 underline">
              Manage
            </Link>
          </div>
          {data.bestSellingProducts.length === 0 ? (
            <p className="text-xs text-zinc-500 py-4">No product sales recorded yet.</p>
          ) : (
            <div className="divide-y divide-zinc-100">
              {data.bestSellingProducts.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-zinc-900">{p.title}</p>
                    <p className="text-zinc-500">{formatPKR(p.price)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-zinc-900">{p.salesCount} sold</p>
                    <p className="text-zinc-500">{p.totalStock} in stock</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Low Stock Alerts */}
        <div className="rounded-xl border border-zinc-200 bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-zinc-900">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Low-Stock Alerts ({m.lowStockCount})
            </h2>
            <Link href="/admin/inventory" className="text-xs font-semibold text-zinc-700 underline">
              Adjust Stock
            </Link>
          </div>
          {data.lowStockProducts.length === 0 ? (
            <p className="text-xs text-zinc-500 py-4">All active products are well-stocked.</p>
          ) : (
            <div className="divide-y divide-zinc-100">
              {data.lowStockProducts.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-2.5 text-xs">
                  <span className="font-medium text-zinc-900">{p.title}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-semibold ${
                      p.totalStock === 0
                        ? "bg-rose-100 text-rose-700"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {p.totalStock === 0 ? "Out of Stock" : `${p.totalStock} left`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-900">Recent Orders</h2>
          <Link href="/admin/orders" className="text-xs font-semibold text-zinc-700 underline">
            View All Orders
          </Link>
        </div>
        {data.recentOrders.length === 0 ? (
          <p className="text-xs text-zinc-500 py-4">No orders placed yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200 text-zinc-500">
                  <th className="py-2">Order</th>
                  <th className="py-2">Customer</th>
                  <th className="py-2">City</th>
                  <th className="py-2">Status</th>
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {data.recentOrders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-2.5 font-semibold text-zinc-900">{o.orderNumber}</td>
                    <td className="py-2.5">{o.customer?.fullName}</td>
                    <td className="py-2.5 text-zinc-500">{o.customer?.city}</td>
                    <td className="py-2.5">
                      <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-medium text-zinc-800">
                        {o.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-right font-semibold">{formatPKR(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
