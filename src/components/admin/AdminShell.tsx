"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Boxes,
  ClipboardList,
  LogOut,
  Megaphone,
  Package,
  Settings,
  ShieldAlert,
  Store,
  Users,
} from "lucide-react";
import { useAuth, useToast } from "@/components/providers/AppProviders";
import type { StaffMember } from "@/types";

const NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: BarChart3, perm: "dashboard:read" },
  { href: "/admin/products", label: "Products", icon: Package, perm: "products:read" },
  { href: "/admin/orders", label: "Orders", icon: ClipboardList, perm: "orders:read" },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes, perm: "inventory:read" },
  { href: "/admin/customers", label: "Customers", icon: Users, perm: "customers:read" },
  { href: "/admin/marketing", label: "Marketing & Meta", icon: Megaphone, perm: "marketing:read" },
  { href: "/admin/settings", label: "Settings & Staff", icon: Settings, perm: "settings:read" },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, loading: authLoading, getIdToken, signOut } = useAuth();
  const { showToast } = useToast();

  const [staff, setStaff] = useState<StaffMember | null>(null);
  const [bootstrapAllowed, setBootstrapAllowed] = useState(false);
  const [checking, setChecking] = useState(true);
  const [claiming, setClaiming] = useState(false);

  const checkStaffAccess = useCallback(async () => {
    if (!user) {
      setStaff(null);
      setChecking(false);
      return;
    }
    setChecking(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetch("/api/admin/staff?type=me", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        setStaff(json.staff || null);
        setBootstrapAllowed(Boolean(json.bootstrapAllowed));
      }
    } finally {
      setChecking(false);
    }
  }, [user, getIdToken]);

  useEffect(() => {
    if (!authLoading) {
      checkStaffAccess();
    }
  }, [authLoading, checkStaffAccess]);

  const handleBootstrap = async () => {
    setClaiming(true);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/admin/staff", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: "bootstrap_super_admin",
          name: user?.displayName || user?.email?.split("@")[0],
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Could not bootstrap Super Admin.", "error");
      } else {
        setStaff(json.staff);
        setBootstrapAllowed(false);
        showToast("Super Admin role assigned to your account!");
      }
    } finally {
      setClaiming(false);
    }
  };

  if (authLoading || checking) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16">
        <div className="h-64 animate-pulse rounded-xl bg-zinc-200/70" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <ShieldAlert className="mx-auto h-12 w-12 text-zinc-700" />
        <h1 className="mt-4 font-serif-display text-2xl font-semibold text-zinc-900">
          Admin Sign In Required
        </h1>
        <p className="mt-2 text-sm text-zinc-500">
          Please sign in with an authorized staff account to access the store administration panel.
        </p>
        <Link
          href="/auth/login"
          className="mt-6 inline-block rounded-lg bg-zinc-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
        >
          Sign In
        </Link>
      </div>
    );
  }

  if (!staff || !staff.isActive) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <ShieldAlert className="mx-auto h-12 w-12 text-amber-600" />
        <h1 className="mt-4 font-serif-display text-2xl font-semibold text-zinc-900">
          Staff Authorization Required
        </h1>
        <p className="mt-2 text-sm text-zinc-600">
          Signed in as <strong>{user.email}</strong>, which does not currently have an active
          staff role.
        </p>

        {bootstrapAllowed ? (
          <div className="mt-6 rounded-xl border border-zinc-200 bg-white p-6 space-y-3">
            <p className="text-xs text-zinc-600">
              No staff accounts exist yet in Firestore. Since you are the first authenticated user,
              you can initialize this account as the <strong>Super Admin</strong>.
            </p>
            <button
              type="button"
              disabled={claiming}
              onClick={handleBootstrap}
              className="rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
            >
              {claiming ? "Initializing..." : "Initialize Super Admin"}
            </button>
          </div>
        ) : (
          <p className="mt-4 text-xs text-zinc-500">
            Ask your store Super Admin to assign your email a staff role in Settings → Staff.
          </p>
        )}
      </div>
    );
  }

  const visibleNav = NAV_ITEMS.filter(
    (item) =>
      staff.role === "super_admin" ||
      (staff.permissions || []).includes(item.perm as never)
  );

  return (
    <div className="min-h-screen bg-zinc-50">
      <div className="mx-auto flex max-w-7xl flex-col lg:flex-row">
        {/* Sidebar */}
        <aside className="no-print w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-zinc-200 bg-white p-4 lg:min-h-[calc(100vh-4rem)]">
          <div className="mb-4 rounded-xl bg-zinc-900 p-4 text-white">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
              Admin Console
            </p>
            <p className="mt-1 text-sm font-semibold truncate">{staff.name}</p>
            <p className="text-[11px] text-zinc-300 capitalize">{staff.role.replace("_", " ")}</p>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/admin"
                  ? pathname === "/admin"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? "bg-zinc-900 text-white"
                      : "text-zinc-700 hover:bg-zinc-100"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="mt-6 hidden lg:flex flex-col gap-2 border-t border-zinc-200 pt-4">
            <Link
              href="/"
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
            >
              <Store className="h-4 w-4" />
              <span>View Storefront</span>
            </Link>
            <button
              type="button"
              onClick={signOut}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 text-left"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0">{children}</div>
      </div>
    </div>
  );
}
