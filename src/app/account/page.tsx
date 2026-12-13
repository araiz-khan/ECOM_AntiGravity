"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, LogOut, MapPin, Package, Plus, Trash2, User } from "lucide-react";
import { getToken } from "firebase/messaging";
import { useAuth, useToast } from "@/components/providers/AppProviders";
import { getFirebaseMessagingClient } from "@/lib/firebase/client";
import { PAKISTANI_CITIES, formatPKR } from "@/lib/constants";
import type { NotificationItem, Order, SavedAddress, UserProfile } from "@/types";

export default function AccountPage() {
  const { user, loading: authLoading, getIdToken, signOut } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<"orders" | "profile" | "addresses" | "notifications">("orders");
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");

  // New address state
  const [addrLabel, setAddrLabel] = useState("Home");
  const [addrLine, setAddrLine] = useState("");
  const [addrCity, setAddrCity] = useState("Lahore");
  const [addrPostal, setAddrPostal] = useState("");

  const loadAccountData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const [profRes, ordRes] = await Promise.all([
        fetch("/api/account/profile", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/orders", { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (profRes.ok) {
        const pJson = await profRes.json();
        setProfile(pJson.profile);
        setNotifications(pJson.notifications || []);
        setFullName(pJson.profile?.fullName || "");
        setPhone(pJson.profile?.phone || "");
      }
      if (ordRes.ok) {
        const oJson = await ordRes.json();
        setOrders(oJson.orders || []);
      }
    } finally {
      setLoading(false);
    }
  }, [user, getIdToken]);

  useEffect(() => {
    if (!authLoading && user) {
      loadAccountData();
    } else if (!authLoading && !user) {
      setLoading(false);
    }
  }, [authLoading, user, loadAccountData]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = await getIdToken();
    if (!token) return;
    const res = await fetch("/api/account/profile", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ fullName, phone }),
    });
    if (res.ok) {
      const json = await res.json();
      setProfile(json.profile);
      showToast("Profile updated.");
    } else {
      showToast("Failed to update profile.", "error");
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = await getIdToken();
    if (!token || !profile) return;
    const newAddr: SavedAddress = {
      id: `addr_${Date.now()}`,
      label: addrLabel,
      fullName: fullName || profile.fullName,
      phone: phone || profile.phone || "",
      address: addrLine,
      city: addrCity,
      postalCode: addrPostal,
      isDefault: (profile.savedAddresses || []).length === 0,
    };
    const nextAddresses = [...(profile.savedAddresses || []), newAddr];
    const res = await fetch("/api/account/profile", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ savedAddresses: nextAddresses }),
    });
    if (res.ok) {
      const json = await res.json();
      setProfile(json.profile);
      setAddrLine("");
      setAddrPostal("");
      showToast("Address saved.");
    }
  };

  const handleDeleteAddress = async (id: string) => {
    const token = await getIdToken();
    if (!token || !profile) return;
    const nextAddresses = (profile.savedAddresses || []).filter((a) => a.id !== id);
    const res = await fetch("/api/account/profile", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ savedAddresses: nextAddresses }),
    });
    if (res.ok) {
      const json = await res.json();
      setProfile(json.profile);
      showToast("Address removed.");
    }
  };

  const handleEnablePushNotifications = async () => {
    try {
      const messaging = await getFirebaseMessagingClient();
      if (!messaging) {
        showToast("Push messaging is not supported or Firebase is not configured.", "error");
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        showToast("Notification permission was denied.", "error");
        return;
      }
      const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;
      const fcmToken = await getToken(messaging, vapidKey ? { vapidKey } : undefined);
      if (fcmToken) {
        const authToken = await getIdToken();
        await fetch("/api/account/profile", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ fcmToken }),
        });
        showToast("Order push notifications enabled!");
      }
    } catch {
      showToast("Could not enable push notifications.", "error");
    }
  };

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="h-48 animate-pulse rounded-xl bg-zinc-200/70" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <User className="mx-auto h-12 w-12 text-zinc-400" />
        <h1 className="mt-4 font-serif-display text-2xl font-semibold text-zinc-900">
          Customer Account
        </h1>
        <p className="mt-2 text-sm text-zinc-500">
          Sign in to view your orders, track shipments, and manage saved addresses.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/auth/login"
            className="rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
          >
            Sign In
          </Link>
          <Link
            href="/auth/register"
            className="rounded-lg border border-zinc-300 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-900 hover:bg-zinc-50"
          >
            Register
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-6">
        <div>
          <h1 className="font-serif-display text-3xl font-semibold text-zinc-900">
            Welcome, {profile?.fullName || user.displayName || user.email}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">{user.email}</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleEnablePushNotifications}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
          >
            <Bell className="h-3.5 w-3.5" />
            <span>Enable Push Alerts</span>
          </button>
          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-zinc-200 pb-3">
        {[
          { id: "orders", label: `Orders (${orders.length})`, icon: Package },
          { id: "profile", label: "Profile", icon: User },
          { id: "addresses", label: "Saved Addresses", icon: MapPin },
          { id: "notifications", label: `Notifications (${notifications.length})`, icon: Bell },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                tab === item.id
                  ? "bg-zinc-900 text-white"
                  : "bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-50"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-6">
        {tab === "orders" && (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center">
                <p className="text-sm font-medium text-zinc-900">You have not placed any orders yet.</p>
                <Link
                  href="/shop"
                  className="mt-4 inline-block rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white"
                >
                  Start Shopping
                </Link>
              </div>
            ) : (
              orders.map((ord) => (
                <div
                  key={ord.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-5"
                >
                  <div>
                    <p className="text-sm font-bold text-zinc-900">{ord.orderNumber}</p>
                    <p className="text-xs text-zinc-500">
                      {new Date(ord.createdAt).toLocaleDateString("en-PK", { dateStyle: "medium" })}{" "}
                      • {ord.items.length} item(s) • {ord.customer.city}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-800">
                      {ord.status}
                    </span>
                    <span className="text-sm font-semibold text-zinc-900">
                      {formatPKR(ord.total)}
                    </span>
                    <Link
                      href={`/account/orders/${ord.id}`}
                      className="rounded-lg border border-zinc-300 px-3.5 py-1.5 text-xs font-semibold text-zinc-900 hover:bg-zinc-50"
                    >
                      View & Track
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === "profile" && (
          <form
            onSubmit={handleSaveProfile}
            className="max-w-lg rounded-xl border border-zinc-200 bg-white p-6 space-y-4"
          >
            <h2 className="text-base font-semibold text-zinc-900">Personal Details</h2>
            <div>
              <label className="block text-xs font-medium text-zinc-700">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700">Phone Number</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-zinc-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Save Changes
            </button>
          </form>
        )}

        {tab === "addresses" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-3">
              {(profile?.savedAddresses || []).length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
                  No saved addresses yet.
                </div>
              ) : (
                profile?.savedAddresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="flex items-start justify-between rounded-xl border border-zinc-200 bg-white p-4"
                  >
                    <div>
                      <span className="rounded bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-800">
                        {addr.label}
                      </span>
                      <p className="mt-2 text-sm font-medium text-zinc-900">{addr.address}</p>
                      <p className="text-xs text-zinc-500">
                        {addr.city} {addr.postalCode ? `• ${addr.postalCode}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAddress(addr.id)}
                      className="text-zinc-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleAddAddress}
              className="lg:col-span-5 rounded-xl border border-zinc-200 bg-white p-5 space-y-3"
            >
              <h3 className="text-sm font-semibold text-zinc-900 flex items-center gap-1.5">
                <Plus className="h-4 w-4" /> Add New Address
              </h3>
              <input
                type="text"
                required
                value={addrLabel}
                onChange={(e) => setAddrLabel(e.target.value)}
                placeholder="Label (Home, Office)"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
              <textarea
                required
                rows={2}
                value={addrLine}
                onChange={(e) => setAddrLine(e.target.value)}
                placeholder="Street, House/Flat, Area"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={addrCity}
                  onChange={(e) => setAddrCity(e.target.value)}
                  className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
                >
                  {PAKISTANI_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={addrPostal}
                  onChange={(e) => setAddrPostal(e.target.value)}
                  placeholder="Postal Code"
                  className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-zinc-900 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
              >
                Save Address
              </button>
            </form>
          </div>
        )}

        {tab === "notifications" && (
          <div className="space-y-3">
            {notifications.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
                No notifications yet.
              </div>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className="rounded-xl border border-zinc-200 bg-white p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-zinc-900">{n.title}</p>
                    <span className="text-xs text-zinc-400">
                      {new Date(n.createdAt).toLocaleString("en-PK")}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-600">{n.body}</p>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
