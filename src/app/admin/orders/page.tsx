"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Printer, Search, X } from "lucide-react";
import { useAuth, useToast } from "@/components/providers/AppProviders";
import { formatPKR, STORE_NAME } from "@/lib/constants";
import { ORDER_STATUSES, type CourierProvider, type Order, type OrderStatus } from "@/types";

export default function AdminOrdersPage() {
  const { getIdToken } = useAuth();
  const { showToast } = useToast();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [nextStatus, setNextStatus] = useState<OrderStatus>("Confirmed");
  const [courierProvider, setCourierProvider] = useState<CourierProvider>("TCS");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [updating, setUpdating] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetch("/api/orders?scope=admin", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        setOrders(json.orders || []);
      }
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (dateFrom && o.createdAt.slice(0, 10) < dateFrom) return false;
      if (q) {
        const hay = `${o.orderNumber} ${o.customer.fullName} ${o.customer.phone} ${o.customer.city}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, statusFilter, dateFrom, search]);

  const openOrderDetail = (order: Order) => {
    setSelectedOrder(order);
    setNextStatus(order.status);
    setCourierProvider(order.courier?.provider || "TCS");
    setTrackingNumber(order.courier?.trackingNumber || "");
    setStatusNote("");
  };

  const handleUpdateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setUpdating(true);
    try {
      const token = await getIdToken();
      const res = await fetch(`/api/orders/${selectedOrder.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: nextStatus,
          courierProvider,
          trackingNumber,
          note: statusNote,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Failed to update order.", "error");
      } else {
        showToast(`Order ${selectedOrder.orderNumber} updated to ${nextStatus}.`);
        setSelectedOrder(json.order);
        loadOrders();
      }
    } finally {
      setUpdating(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "OrderNumber",
      "Date",
      "Customer",
      "Phone",
      "City",
      "Status",
      "Courier",
      "TrackingNumber",
      "Subtotal",
      "Discount",
      "Shipping",
      "TotalPKR",
    ];
    const rows = filteredOrders.map((o) => [
      o.orderNumber,
      o.createdAt,
      `"${o.customer.fullName.replace(/"/g, '""')}"`,
      o.customer.phone,
      o.customer.city,
      o.status,
      o.courier?.provider || "",
      o.courier?.trackingNumber || "",
      o.subtotal,
      o.discountAmount,
      o.shippingFee,
      o.total,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Order Management</h1>
          <p className="text-xs text-zinc-500">
            Fulfill COD orders, assign Pakistani couriers, print invoices, and export CSV
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
        >
          <Download className="h-4 w-4" />
          Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="no-print grid grid-cols-1 gap-3 sm:grid-cols-3 rounded-xl border border-zinc-200 bg-white p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, customer, phone..."
            className="w-full rounded-lg border border-zinc-300 pl-9 pr-3 py-2 text-xs outline-none focus:border-zinc-900"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs outline-none"
        >
          <option value="all">All Statuses</option>
          {ORDER_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-xs outline-none"
        />
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-xl bg-zinc-200/70" />
      ) : (
        <div className="no-print overflow-x-auto rounded-xl border border-zinc-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 text-zinc-500">
                <th className="p-3.5">Order #</th>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">City</th>
                <th className="p-3.5">Courier</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Total</th>
                <th className="p-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-zinc-500">
                    No matching orders found.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-zinc-50">
                    <td className="p-3.5 font-semibold text-zinc-900">
                      {o.orderNumber}
                      {o.cancellationRequest?.requested && (
                        <span className="ml-1.5 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] text-rose-700">
                          Cancel Req
                        </span>
                      )}
                    </td>
                    <td className="p-3.5">
                      <p className="font-medium text-zinc-900">{o.customer.fullName}</p>
                      <p className="text-[11px] text-zinc-500">{o.customer.phone}</p>
                    </td>
                    <td className="p-3.5">{o.customer.city}</td>
                    <td className="p-3.5">
                      <span className="text-zinc-700">{o.courier?.provider || "—"}</span>
                      {o.courier?.trackingNumber && (
                        <p className="font-mono text-[10px] text-zinc-500">
                          {o.courier.trackingNumber}
                        </p>
                      )}
                    </td>
                    <td className="p-3.5">
                      <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-semibold text-zinc-800">
                        {o.status}
                      </span>
                    </td>
                    <td className="p-3.5 text-right font-semibold">{formatPKR(o.total)}</td>
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openOrderDetail(o)}
                        className="rounded-lg border border-zinc-300 px-3 py-1 font-semibold text-zinc-800 hover:bg-zinc-100"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Order Detail + Printable Invoice Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="my-8 w-full max-w-3xl rounded-2xl bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="no-print flex items-center justify-between border-b border-zinc-200 pb-4">
              <div>
                <h2 className="text-lg font-bold text-zinc-900">
                  Order {selectedOrder.orderNumber}
                </h2>
                <p className="text-xs text-zinc-500">
                  {new Date(selectedOrder.createdAt).toLocaleString("en-PK")}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print Invoice
                </button>
                <button onClick={() => setSelectedOrder(null)}>
                  <X className="h-5 w-5 text-zinc-500" />
                </button>
              </div>
            </div>

            {/* Printable Invoice Body */}
            <div className="mt-5 space-y-5">
              <div className="flex justify-between border-b border-zinc-200 pb-4 text-xs">
                <div>
                  <p className="text-sm font-bold text-zinc-900">{STORE_NAME} — COD Invoice</p>
                  <p className="text-zinc-600 mt-1">
                    <strong>Customer:</strong> {selectedOrder.customer.fullName}
                  </p>
                  <p className="text-zinc-600">
                    <strong>Phone:</strong> {selectedOrder.customer.phone}
                  </p>
                  <p className="text-zinc-600">
                    <strong>Address:</strong> {selectedOrder.customer.address},{" "}
                    {selectedOrder.customer.city}
                  </p>
                  {selectedOrder.customer.notes && (
                    <p className="text-zinc-500 mt-1">
                      <strong>Notes:</strong> {selectedOrder.customer.notes}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <p className="font-semibold text-zinc-900">#{selectedOrder.orderNumber}</p>
                  <p className="text-zinc-500">Status: {selectedOrder.status}</p>
                  <p className="text-zinc-500">Payment: COD ({selectedOrder.paymentStatus})</p>
                </div>
              </div>

              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 text-zinc-500">
                    <th className="py-2">Item</th>
                    <th className="py-2">Variant</th>
                    <th className="py-2 text-right">Qty</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {selectedOrder.items.map((item, i) => (
                    <tr key={i}>
                      <td className="py-2 font-medium">{item.title}</td>
                      <td className="py-2 text-zinc-500">
                        {item.size} / {item.color}
                      </td>
                      <td className="py-2 text-right">{item.quantity}</td>
                      <td className="py-2 text-right font-semibold">
                        {formatPKR(item.unitPrice * item.quantity)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="border-t border-zinc-200 pt-3 text-xs space-y-1 text-right">
                <p>Subtotal: {formatPKR(selectedOrder.subtotal)}</p>
                {selectedOrder.discountAmount > 0 && (
                  <p className="text-emerald-700">
                    Discount: -{formatPKR(selectedOrder.discountAmount)}
                  </p>
                )}
                <p>Shipping: {formatPKR(selectedOrder.shippingFee)}</p>
                <p className="text-sm font-bold text-zinc-900">
                  Total Payable: {formatPKR(selectedOrder.total)}
                </p>
              </div>
            </div>

            {/* Fulfillment Update Form */}
            <form
              onSubmit={handleUpdateOrder}
              className="no-print mt-6 border-t border-zinc-200 pt-5 space-y-4"
            >
              <h3 className="text-sm font-semibold text-zinc-900">
                Update Fulfillment & Courier
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600">
                    Order Status
                  </label>
                  <select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as OrderStatus)}
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs"
                  >
                    {ORDER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600">
                    Courier Provider
                  </label>
                  <select
                    value={courierProvider}
                    onChange={(e) => setCourierProvider(e.target.value as CourierProvider)}
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs"
                  >
                    {["TCS", "Leopards", "M&P", "Trax", "Self Delivery"].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600">
                    Tracking Number (Optional)
                  </label>
                  <input
                    type="text"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="Auto-generate if empty"
                    className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <input
                type="text"
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="Internal or customer-facing status note"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={updating}
                  className="rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
                >
                  {updating ? "Updating..." : "Save Order Update"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
