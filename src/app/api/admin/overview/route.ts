import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { AuthError, requireStaffPermission } from "@/lib/server/auth";
import type { Order, Product, UserProfile } from "@/types";

export async function GET(req: NextRequest) {
  try {
    await requireStaffPermission(req, "dashboard:read");
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json({ configured: false, metrics: null });
    }

    const period = (req.nextUrl.searchParams.get("period") || "daily") as
      | "daily"
      | "weekly"
      | "monthly"
      | "yearly";

    const db = getAdminDb();
    const [ordersSnap, productsSnap, usersSnap] = await Promise.all([
      db.collection("orders").orderBy("createdAt", "desc").limit(1000).get(),
      db.collection("products").get(),
      db.collection("users").get(),
    ]);

    const orders = ordersSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Order));
    const products = productsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Product));
    const users = usersSnap.docs.map((d) => ({ uid: d.id, ...d.data() } as UserProfile));

    const validOrders = orders.filter(
      (o) => !["Cancelled", "Returned", "Refunded"].includes(o.status)
    );

    const now = new Date();
    const todayKey = now.toISOString().slice(0, 10);
    const monthKey = now.toISOString().slice(0, 7);

    const totalRevenue = validOrders.reduce((s, o) => s + (o.total || 0), 0);
    const todaysSales = validOrders
      .filter((o) => o.createdAt.startsWith(todayKey))
      .reduce((s, o) => s + (o.total || 0), 0);
    const monthlySales = validOrders
      .filter((o) => o.createdAt.startsWith(monthKey))
      .reduce((s, o) => s + (o.total || 0), 0);
    const averageOrderValue =
      validOrders.length > 0 ? Math.round(totalRevenue / validOrders.length) : 0;

    const pendingOrders = orders.filter((o) =>
      ["Pending", "Confirmed", "Processing"].includes(o.status)
    ).length;
    const deliveredOrders = orders.filter((o) => o.status === "Delivered").length;

    const lowStockProducts = products
      .filter(
        (p) =>
          p.status !== "archived" &&
          p.variants.some((v) => v.stock <= (p.lowStockThreshold || 5))
      )
      .slice(0, 10)
      .map((p) => ({
        id: p.id,
        title: p.title,
        totalStock: p.totalStock,
        lowStockThreshold: p.lowStockThreshold || 5,
      }));

    const bestSellingProducts = [...products]
      .filter((p) => p.status !== "archived")
      .sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0))
      .slice(0, 5)
      .map((p) => ({
        id: p.id,
        title: p.title,
        salesCount: p.salesCount || 0,
        price: p.discountedPrice || p.price,
        totalStock: p.totalStock,
      }));

    // Build time series buckets
    const buckets = new Map<string, { label: string; revenue: number; orders: number }>();

    if (period === "daily") {
      for (let i = 13; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        buckets.set(key, { label: key.slice(5), revenue: 0, orders: 0 });
      }
      for (const o of validOrders) {
        const key = o.createdAt.slice(0, 10);
        const b = buckets.get(key);
        if (b) {
          b.revenue += o.total || 0;
          b.orders += 1;
        }
      }
    } else if (period === "weekly") {
      for (let i = 7; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i * 7);
        const label = `W-${d.toISOString().slice(5, 10)}`;
        buckets.set(String(i), { label, revenue: 0, orders: 0 });
      }
      for (const o of validOrders) {
        const diffDays = Math.floor(
          (now.getTime() - new Date(o.createdAt).getTime()) / (1000 * 60 * 60 * 24)
        );
        const weekIdx = Math.floor(diffDays / 7);
        if (weekIdx >= 0 && weekIdx <= 7) {
          const b = buckets.get(String(weekIdx));
          if (b) {
            b.revenue += o.total || 0;
            b.orders += 1;
          }
        }
      }
    } else if (period === "monthly") {
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = d.toISOString().slice(0, 7);
        buckets.set(key, {
          label: d.toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
          revenue: 0,
          orders: 0,
        });
      }
      for (const o of validOrders) {
        const key = o.createdAt.slice(0, 7);
        const b = buckets.get(key);
        if (b) {
          b.revenue += o.total || 0;
          b.orders += 1;
        }
      }
    } else {
      for (let i = 3; i >= 0; i--) {
        const yr = String(now.getFullYear() - i);
        buckets.set(yr, { label: yr, revenue: 0, orders: 0 });
      }
      for (const o of validOrders) {
        const yr = o.createdAt.slice(0, 4);
        const b = buckets.get(yr);
        if (b) {
          b.revenue += o.total || 0;
          b.orders += 1;
        }
      }
    }

    return NextResponse.json({
      configured: true,
      metrics: {
        totalRevenue,
        totalOrders: orders.length,
        todaysSales,
        monthlySales,
        averageOrderValue,
        totalCustomers: users.length,
        pendingOrders,
        deliveredOrders,
        lowStockCount: lowStockProducts.length,
      },
      lowStockProducts,
      bestSellingProducts,
      chart: Array.from(buckets.values()),
      recentOrders: orders.slice(0, 6),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load dashboard overview." },
      { status: 500 }
    );
  }
}
