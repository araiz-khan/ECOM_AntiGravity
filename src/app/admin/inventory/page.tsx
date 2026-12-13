"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ArrowDownUp } from "lucide-react";
import { useAuth, useToast } from "@/components/providers/AppProviders";
import type { InventoryMovement, InventoryRecord } from "@/types";

export default function AdminInventoryPage() {
  const { getIdToken } = useAuth();
  const { showToast } = useToast();

  const [inventory, setInventory] = useState<InventoryRecord[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [loading, setLoading] = useState(true);

  const [adjusting, setAdjusting] = useState<InventoryRecord | null>(null);
  const [adjType, setAdjType] = useState<"in" | "out" | "adjustment">("in");
  const [adjQty, setAdjQty] = useState("5");
  const [adjReason, setAdjReason] = useState("");
  const [saving, setSaving] = useState(false);

  const loadInventory = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetch("/api/admin/inventory", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        setInventory(json.inventory || []);
        setMovements(json.movements || []);
      }
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjusting) return;
    setSaving(true);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productId: adjusting.productId,
          variantId: adjusting.variantId,
          type: adjType,
          quantity: Number(adjQty),
          reason: adjReason,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Adjustment failed.", "error");
      } else {
        showToast(`Stock updated: ${json.previousStock} → ${json.newStock}`);
        setAdjusting(null);
        setAdjReason("");
        loadInventory();
      }
    } finally {
      setSaving(false);
    }
  };

  const outOfStockCount = inventory.filter((i) => i.stock <= 0).length;
  const lowStockCount = inventory.filter(
    (i) => i.stock > 0 && i.stock <= (i.lowStockThreshold || 5)
  ).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Inventory & Stock Audit</h1>
        <p className="text-xs text-zinc-500">
          Real-time SKU stock levels, alerts, manual adjustments, and movement ledger
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-200 bg-white p-4">
          <p className="text-xs text-zinc-500">Tracked SKUs</p>
          <p className="mt-1 text-2xl font-bold text-zinc-900">{inventory.length}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-xs text-amber-800 flex items-center gap-1">
            <AlertTriangle className="h-3.5 w-3.5" /> Low Stock Alerts
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-900">{lowStockCount}</p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
          <p className="text-xs text-rose-800">Out of Stock SKUs</p>
          <p className="mt-1 text-2xl font-bold text-rose-900">{outOfStockCount}</p>
        </div>
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-xl bg-zinc-200/70" />
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-zinc-500">
                  <th className="p-3.5">Product / Variant</th>
                  <th className="p-3.5">SKU</th>
                  <th className="p-3.5">Stock</th>
                  <th className="p-3.5">Threshold</th>
                  <th className="p-3.5 text-right">Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {inventory.map((rec) => (
                  <tr key={rec.id}>
                    <td className="p-3.5">
                      <p className="font-semibold text-zinc-900">{rec.productTitle}</p>
                      <p className="text-[11px] text-zinc-500">
                        {rec.size} / {rec.color}
                      </p>
                    </td>
                    <td className="p-3.5 font-mono text-zinc-600">{rec.sku}</td>
                    <td className="p-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-semibold ${
                          rec.stock <= 0
                            ? "bg-rose-100 text-rose-700"
                            : rec.stock <= (rec.lowStockThreshold || 5)
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {rec.stock}
                      </span>
                    </td>
                    <td className="p-3.5 text-zinc-500">{rec.lowStockThreshold || 5}</td>
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setAdjusting(rec);
                          setAdjType("in");
                          setAdjQty("5");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-3 py-1 font-semibold text-zinc-800 hover:bg-zinc-100"
                      >
                        <ArrowDownUp className="h-3.5 w-3.5" /> Adjust
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold text-zinc-900">
              Inventory Movement Audit Trail
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 text-zinc-500">
                    <th className="py-2">Date</th>
                    <th className="py-2">SKU</th>
                    <th className="py-2">Type</th>
                    <th className="py-2">Delta</th>
                    <th className="py-2">Before → After</th>
                    <th className="py-2">Reason</th>
                    <th className="py-2">By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {movements.map((mov) => (
                    <tr key={mov.id}>
                      <td className="py-2 text-zinc-500">
                        {new Date(mov.createdAt).toLocaleString("en-PK", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </td>
                      <td className="py-2 font-mono">{mov.sku}</td>
                      <td className="py-2 uppercase font-semibold">{mov.type}</td>
                      <td
                        className={`py-2 font-semibold ${
                          mov.quantityDelta >= 0 ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {mov.quantityDelta >= 0 ? `+${mov.quantityDelta}` : mov.quantityDelta}
                      </td>
                      <td className="py-2">
                        {mov.previousStock} → {mov.newStock}
                      </td>
                      <td className="py-2 text-zinc-600">{mov.reason}</td>
                      <td className="py-2 text-zinc-500">{mov.performedBy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Manual Adjustment Modal */}
      {adjusting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleAdjustSubmit}
            className="w-full max-w-md rounded-2xl bg-white p-6 space-y-4 shadow-2xl"
          >
            <h2 className="text-base font-bold text-zinc-900">
              Adjust Stock: {adjusting.productTitle}
            </h2>
            <p className="text-xs text-zinc-500">
              {adjusting.size} / {adjusting.color} (Current stock: {adjusting.stock})
            </p>
            <div>
              <label className="block text-xs font-medium text-zinc-700">Movement Type</label>
              <select
                value={adjType}
                onChange={(e) => setAdjType(e.target.value as typeof adjType)}
                className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
              >
                <option value="in">Stock In (+)</option>
                <option value="out">Stock Out (-)</option>
                <option value="adjustment">Set Exact Stock Count</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700">Quantity</label>
              <input
                type="number"
                min={0}
                required
                value={adjQty}
                onChange={(e) => setAdjQty(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700">
                Audit Reason *
              </label>
              <input
                type="text"
                required
                value={adjReason}
                onChange={(e) => setAdjReason(e.target.value)}
                placeholder="e.g., Restock batch #42, Damaged count correction"
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdjusting(null)}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
              >
                {saving ? "Saving..." : "Confirm Adjustment"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
