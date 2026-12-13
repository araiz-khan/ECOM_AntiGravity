"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth, useToast } from "@/components/providers/AppProviders";
import { DEFAULT_GENERAL_SETTINGS, DEFAULT_SHIPPING_SETTINGS } from "@/lib/constants";
import type {
  AuditLog,
  CourierProvider,
  GeneralSettings,
  ShippingSettings,
  StaffMember,
  StaffRole,
} from "@/types";

export default function AdminSettingsPage() {
  const { getIdToken } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<"general" | "shipping" | "staff" | "audit">("general");
  const [general, setGeneral] = useState<GeneralSettings>(DEFAULT_GENERAL_SETTINGS);
  const [shipping, setShipping] = useState<ShippingSettings>(DEFAULT_SHIPPING_SETTINGS);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const [newStaffEmail, setNewStaffEmail] = useState("");
  const [newStaffName, setNewStaffName] = useState("");
  const [newStaffRole, setNewStaffRole] = useState<StaffRole>("order_staff");

  const loadSettings = useCallback(async () => {
    const token = await getIdToken();
    if (!token) return;
    const [setRes, staffRes, auditRes] = await Promise.all([
      fetch("/api/admin/settings", { headers: { Authorization: `Bearer ${token}` } }),
      fetch("/api/admin/staff", { headers: { Authorization: `Bearer ${token}` } }),
      fetch("/api/admin/staff?type=audit", { headers: { Authorization: `Bearer ${token}` } }),
    ]);
    if (setRes.ok) {
      const s = await setRes.json();
      if (s.general) setGeneral(s.general);
      if (s.shipping) setShipping(s.shipping);
    }
    if (staffRes.ok) setStaffList((await staffRes.json()).staff || []);
    if (auditRes.ok) setAuditLogs((await auditRes.json()).auditLogs || []);
  }, [getIdToken]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = await getIdToken();
    if (!token) return;
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        section: "general",
        data: { ...general, currency: "PKR", currencySymbol: "Rs." },
      }),
    });
    if (res.ok) showToast("General settings saved.");
    else showToast("Failed to save general settings.", "error");
  };

  const handleSaveShipping = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = await getIdToken();
    if (!token) return;
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ section: "shipping", data: shipping }),
    });
    if (res.ok) showToast("Shipping & courier rules saved.");
    else showToast("Failed to save shipping settings.", "error");
  };

  const handleAssignStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = await getIdToken();
    if (!token) return;
    const res = await fetch("/api/admin/staff", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        email: newStaffEmail,
        name: newStaffName,
        role: newStaffRole,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || "Could not assign staff role.", "error");
    } else {
      showToast(`Staff role assigned to ${json.staff.email}.`);
      setNewStaffEmail("");
      setNewStaffName("");
      loadSettings();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Settings, Shipping & Staff</h1>
        <p className="text-xs text-zinc-500">
          Storefront preferences, Pakistani COD shipping rules, role-based access, and audit logs
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: "general", label: "General Settings" },
          { id: "shipping", label: "Shipping & Couriers" },
          { id: "staff", label: "Staff & Permissions" },
          { id: "audit", label: "Audit Logs" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`rounded-lg px-4 py-2 text-xs font-semibold ${
              tab === t.id
                ? "bg-zinc-900 text-white"
                : "border border-zinc-300 bg-white text-zinc-700"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "general" && (
        <form
          onSubmit={handleSaveGeneral}
          className="max-w-2xl rounded-xl border border-zinc-200 bg-white p-6 space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-zinc-700">Store Name</label>
              <input
                type="text"
                value={general.storeName}
                onChange={(e) => setGeneral({ ...general, storeName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700">Support Email</label>
              <input
                type="email"
                value={general.supportEmail}
                onChange={(e) => setGeneral({ ...general, supportEmail: e.target.value })}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-zinc-700">Support Phone</label>
              <input
                type="text"
                value={general.supportPhone}
                onChange={(e) => setGeneral({ ...general, supportPhone: e.target.value })}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700">Store Address</label>
              <input
                type="text"
                value={general.address}
                onChange={(e) => setGeneral({ ...general, address: e.target.value })}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700">
              Top Announcement Bar Text
            </label>
            <input
              type="text"
              value={general.announcementText}
              onChange={(e) => setGeneral({ ...general, announcementText: e.target.value })}
              className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={general.announcementActive}
              onChange={(e) =>
                setGeneral({ ...general, announcementActive: e.target.checked })
              }
            />
            Show announcement bar on storefront
          </label>

          <button
            type="submit"
            className="rounded-lg bg-zinc-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
          >
            Save General Settings
          </button>
        </form>
      )}

      {tab === "shipping" && (
        <form
          onSubmit={handleSaveShipping}
          className="max-w-3xl rounded-xl border border-zinc-200 bg-white p-6 space-y-5"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700">
                Default Flat Rate (PKR)
              </label>
              <input
                type="number"
                min={0}
                value={shipping.defaultFee}
                onChange={(e) =>
                  setShipping({ ...shipping, defaultFee: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700">
                Free Shipping Threshold (PKR)
              </label>
              <input
                type="number"
                min={0}
                value={shipping.freeShippingThreshold}
                onChange={(e) =>
                  setShipping({ ...shipping, freeShippingThreshold: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700">
                Default Courier
              </label>
              <select
                value={shipping.defaultCourier}
                onChange={(e) =>
                  setShipping({ ...shipping, defaultCourier: e.target.value as CourierProvider })
                }
                className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
              >
                {["TCS", "Leopards", "M&P", "Trax", "Self Delivery"].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-700 mb-2">
              City-Based Shipping Rates
            </h3>
            <div className="space-y-2">
              {shipping.cityRules.map((rule, idx) => (
                <div key={rule.city} className="grid grid-cols-3 gap-2 text-xs">
                  <input
                    type="text"
                    value={rule.city}
                    onChange={(e) => {
                      const next = [...shipping.cityRules];
                      next[idx] = { ...rule, city: e.target.value };
                      setShipping({ ...shipping, cityRules: next });
                    }}
                    className="rounded border border-zinc-300 px-2.5 py-1.5"
                  />
                  <input
                    type="number"
                    min={0}
                    value={rule.fee}
                    onChange={(e) => {
                      const next = [...shipping.cityRules];
                      next[idx] = { ...rule, fee: Number(e.target.value) };
                      setShipping({ ...shipping, cityRules: next });
                    }}
                    className="rounded border border-zinc-300 px-2.5 py-1.5"
                  />
                  <input
                    type="text"
                    value={rule.estimatedDays}
                    onChange={(e) => {
                      const next = [...shipping.cityRules];
                      next[idx] = { ...rule, estimatedDays: e.target.value };
                      setShipping({ ...shipping, cityRules: next });
                    }}
                    className="rounded border border-zinc-300 px-2.5 py-1.5"
                  />
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="rounded-lg bg-zinc-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
          >
            Save Shipping Rules
          </button>
        </form>
      )}

      {tab === "staff" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAssignStaff}
            className="lg:col-span-4 rounded-xl border border-zinc-200 bg-white p-5 space-y-3"
          >
            <h2 className="text-sm font-semibold text-zinc-900">Assign Staff Role</h2>
            <p className="text-[11px] text-zinc-500">
              Staff members must first create an account via /auth/register.
            </p>
            <input
              type="email"
              required
              value={newStaffEmail}
              onChange={(e) => setNewStaffEmail(e.target.value)}
              placeholder="Staff email"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={newStaffName}
              onChange={(e) => setNewStaffName(e.target.value)}
              placeholder="Display name"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
            <select
              value={newStaffRole}
              onChange={(e) => setNewStaffRole(e.target.value as StaffRole)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
            >
              <option value="super_admin">Super Admin (Full Access)</option>
              <option value="manager">Store Manager</option>
              <option value="order_staff">Order Fulfillment Staff</option>
              <option value="inventory_staff">Inventory & Product Staff</option>
            </select>
            <button
              type="submit"
              className="w-full rounded-lg bg-zinc-900 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Grant Access
            </button>
          </form>

          <div className="lg:col-span-8 space-y-3">
            {staffList.map((s) => (
              <div
                key={s.uid}
                className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white p-4 text-xs"
              >
                <div>
                  <p className="text-sm font-semibold text-zinc-900">{s.name}</p>
                  <p className="text-zinc-500">{s.email}</p>
                </div>
                <span className="rounded-full bg-zinc-900 px-3 py-1 font-semibold text-white capitalize">
                  {s.role.replace("_", " ")}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "audit" && (
        <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 text-zinc-500">
                <th className="p-3.5">Time</th>
                <th className="p-3.5">Actor</th>
                <th className="p-3.5">Action</th>
                <th className="p-3.5">Resource</th>
                <th className="p-3.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-zinc-500">
                    No audit activity recorded yet.
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="p-3.5 text-zinc-500">
                      {new Date(log.createdAt).toLocaleString("en-PK", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </td>
                    <td className="p-3.5">{log.actorEmail}</td>
                    <td className="p-3.5 font-mono font-semibold text-zinc-900">{log.action}</td>
                    <td className="p-3.5 text-zinc-600">
                      {log.resourceType}:{log.resourceId.slice(0, 12)}
                    </td>
                    <td className="p-3.5 font-mono text-[11px] text-zinc-500">
                      {JSON.stringify(log.details)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
