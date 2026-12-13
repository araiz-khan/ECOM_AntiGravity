"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { CheckCircle2, Copy, Trash2 } from "lucide-react";
import { useAuth, useToast } from "@/components/providers/AppProviders";
import { CloudinaryUploader } from "@/components/admin/CloudinaryUploader";
import { formatPKR, SITE_URL } from "@/lib/constants";
import type { Banner, Coupon, MetaPublicSettings, ProductImage } from "@/types";

export default function AdminMarketingPage() {
  const { getIdToken } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<"coupons" | "banners" | "meta">("coupons");
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);

  // Coupon form
  const [cCode, setCCode] = useState("");
  const [cType, setCType] = useState<"percentage" | "fixed">("percentage");
  const [cValue, setCValue] = useState("10");
  const [cMinOrder, setCMinOrder] = useState("2000");
  const [cLimit, setCLimit] = useState("");

  // Banner form
  const [bTitle, setBTitle] = useState("");
  const [bSubtitle, setBSubtitle] = useState("");
  const [bBadge, setBBadge] = useState("New Season");
  const [bCtaText, setBCtaText] = useState("Shop Now");
  const [bCtaLink, setBCtaLink] = useState("/shop");
  const [bPlacement, setBPlacement] = useState<"hero" | "promo">("hero");
  const [bImages, setBImages] = useState<ProductImage[]>([]);

  // Meta settings
  const [pixelId, setPixelId] = useState("");
  const [capiEnabled, setCapiEnabled] = useState(true);
  const [catalogEnabled, setCatalogEnabled] = useState(true);
  const [testEventCode, setTestEventCode] = useState("");
  const [capiAccessToken, setCapiAccessToken] = useState("");
  const [capiConfigured, setCapiConfigured] = useState(false);

  const loadAll = useCallback(async () => {
    const token = await getIdToken();
    if (!token) return;
    const [cRes, bRes, sRes] = await Promise.all([
      fetch("/api/admin/coupons", { headers: { Authorization: `Bearer ${token}` } }),
      fetch("/api/admin/banners", { headers: { Authorization: `Bearer ${token}` } }),
      fetch("/api/admin/settings", { headers: { Authorization: `Bearer ${token}` } }),
    ]);
    if (cRes.ok) setCoupons((await cRes.json()).coupons || []);
    if (bRes.ok) setBanners((await bRes.json()).banners || []);
    if (sRes.ok) {
      const sJson = await sRes.json();
      const meta: MetaPublicSettings = sJson.meta || {};
      setPixelId(meta.pixelId || "");
      setCapiEnabled(meta.capiEnabled ?? true);
      setCatalogEnabled(meta.catalogEnabled ?? true);
      setTestEventCode(meta.testEventCode || "");
      setCapiConfigured(Boolean(meta.capiTokenConfigured));
    }
  }, [getIdToken]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = await getIdToken();
    if (!token) return;
    const res = await fetch("/api/admin/coupons", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        code: cCode,
        type: cType,
        value: Number(cValue),
        minOrderAmount: Number(cMinOrder || 0),
        usageLimit: cLimit ? Number(cLimit) : null,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || "Failed to create coupon.", "error");
    } else {
      showToast(`Coupon ${json.coupon.code} created.`);
      setCCode("");
      loadAll();
    }
  };

  const handleToggleCoupon = async (c: Coupon) => {
    const token = await getIdToken();
    if (!token) return;
    await fetch("/api/admin/coupons", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ id: c.id, isActive: !c.isActive }),
    });
    loadAll();
  };

  const handleDeleteCoupon = async (id: string) => {
    const token = await getIdToken();
    if (!token) return;
    await fetch(`/api/admin/coupons?id=${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    loadAll();
  };

  const handleCreateBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bImages[0]?.url) {
      showToast("Please upload a banner image to Cloudinary first.", "error");
      return;
    }
    const token = await getIdToken();
    if (!token) return;
    const res = await fetch("/api/admin/banners", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title: bTitle,
        subtitle: bSubtitle,
        badgeText: bBadge,
        ctaText: bCtaText,
        ctaLink: bCtaLink,
        placement: bPlacement,
        imageUrl: bImages[0].url,
        publicId: bImages[0].publicId,
      }),
    });
    if (res.ok) {
      showToast("Banner published.");
      setBTitle("");
      setBSubtitle("");
      setBImages([]);
      loadAll();
    }
  };

  const handleDeleteBanner = async (id: string) => {
    const token = await getIdToken();
    if (!token) return;
    await fetch(`/api/admin/banners?id=${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    loadAll();
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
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
        section: "meta",
        data: {
          pixelId: pixelId.trim(),
          capiEnabled,
          catalogEnabled,
          testEventCode: testEventCode.trim(),
          ...(capiAccessToken.trim() ? { capiAccessToken: capiAccessToken.trim() } : {}),
        },
      }),
    });
    if (res.ok) {
      showToast("Meta Ads & CAPI configuration saved.");
      setCapiAccessToken("");
      loadAll();
    } else {
      showToast("Failed to save Meta settings.", "error");
    }
  };

  const catalogFeedUrl = `${SITE_URL}/api/meta/catalog-feed`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Marketing, Banners & Meta Ads</h1>
        <p className="text-xs text-zinc-500">
          Manage promo coupons, storefront banners, Meta Pixel, CAPI deduplication & Catalog Feed
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: "coupons", label: `Coupons (${coupons.length})` },
          { id: "banners", label: `Homepage Banners (${banners.length})` },
          { id: "meta", label: "Meta Pixel, CAPI & Catalog" },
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

      {tab === "coupons" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateCoupon}
            className="lg:col-span-4 rounded-xl border border-zinc-200 bg-white p-5 space-y-3"
          >
            <h2 className="text-sm font-semibold text-zinc-900">Create Coupon</h2>
            <input
              type="text"
              required
              value={cCode}
              onChange={(e) => setCCode(e.target.value.toUpperCase())}
              placeholder="Code (e.g., EID15)"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm uppercase"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={cType}
                onChange={(e) => setCType(e.target.value as typeof cType)}
                className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed (PKR)</option>
              </select>
              <input
                type="number"
                required
                min={1}
                value={cValue}
                onChange={(e) => setCValue(e.target.value)}
                placeholder="Value"
                className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </div>
            <input
              type="number"
              min={0}
              value={cMinOrder}
              onChange={(e) => setCMinOrder(e.target.value)}
              placeholder="Min order amount (PKR)"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={1}
              value={cLimit}
              onChange={(e) => setCLimit(e.target.value)}
              placeholder="Usage limit (optional)"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-zinc-900 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Create Coupon
            </button>
          </form>

          <div className="lg:col-span-8 space-y-3">
            {coupons.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-4 text-xs"
              >
                <div>
                  <p className="text-sm font-bold text-zinc-900">{c.code}</p>
                  <p className="text-zinc-500">
                    {c.type === "percentage" ? `${c.value}% off` : `${formatPKR(c.value)} off`} • Min
                    order {formatPKR(c.minOrderAmount)} • Used {c.usedCount}
                    {c.usageLimit ? `/${c.usageLimit}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleCoupon(c)}
                    className={`rounded-full px-3 py-1 font-semibold ${
                      c.isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-zinc-100 text-zinc-500"
                    }`}
                  >
                    {c.isActive ? "Active" : "Paused"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCoupon(c.id)}
                    className="p-1.5 text-rose-600 hover:bg-rose-50 rounded"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "banners" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateBanner}
            className="lg:col-span-5 rounded-xl border border-zinc-200 bg-white p-5 space-y-3"
          >
            <h2 className="text-sm font-semibold text-zinc-900">Add Homepage Banner</h2>
            <select
              value={bPlacement}
              onChange={(e) => setBPlacement(e.target.value as typeof bPlacement)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
            >
              <option value="hero">Hero Banner (Top)</option>
              <option value="promo">Mid-Page Promo Banner</option>
            </select>
            <input
              type="text"
              required
              value={bTitle}
              onChange={(e) => setBTitle(e.target.value)}
              placeholder="Headline"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={bSubtitle}
              onChange={(e) => setBSubtitle(e.target.value)}
              placeholder="Subtitle"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={bBadge}
                onChange={(e) => setBBadge(e.target.value)}
                placeholder="Badge text"
                className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={bCtaText}
                onChange={(e) => setBCtaText(e.target.value)}
                placeholder="CTA button"
                className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </div>
            <input
              type="text"
              value={bCtaLink}
              onChange={(e) => setBCtaLink(e.target.value)}
              placeholder="Target URL (e.g. /shop)"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
            <CloudinaryUploader
              images={bImages}
              onChange={setBImages}
              folder="khaas-atelier/banners"
              multiple={false}
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-zinc-900 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Publish Banner
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {banners.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-4"
              >
                <div className="flex items-center gap-3">
                  <Image
                    src={b.imageUrl}
                    alt={b.title}
                    width={96}
                    height={56}
                    className="h-14 w-24 rounded-lg object-cover bg-zinc-100"
                  />
                  <div>
                    <span className="rounded bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold uppercase">
                      {b.placement}
                    </span>
                    <p className="mt-1 text-sm font-semibold text-zinc-900">{b.title}</p>
                    <p className="text-xs text-zinc-500">{b.ctaLink}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteBanner(b.id)}
                  className="p-1.5 text-rose-600 hover:bg-rose-50 rounded"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "meta" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSaveMeta}
            className="lg:col-span-7 rounded-xl border border-zinc-200 bg-white p-6 space-y-4"
          >
            <h2 className="text-base font-semibold text-zinc-900">
              Meta Pixel & Conversions API (CAPI)
            </h2>
            <div>
              <label className="block text-xs font-medium text-zinc-700">Meta Pixel ID</label>
              <input
                type="text"
                value={pixelId}
                onChange={(e) => setPixelId(e.target.value)}
                placeholder="e.g., 123456789012345"
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700">
                Conversions API Access Token (Server-Only — Write Only)
              </label>
              <input
                type="password"
                value={capiAccessToken}
                onChange={(e) => setCapiAccessToken(e.target.value)}
                placeholder={
                  capiConfigured
                    ? "•••••••••••• (Configured — enter new token to rotate)"
                    : "Paste Meta System User Access Token"
                }
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono"
              />
              <p className="mt-1 text-[11px] text-zinc-500">
                Stored securely in Firestore <code>settingsPrivate/meta</code> (never readable by
                browsers).
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700">
                Test Event Code (Optional, for Meta Events Manager Test Events tab)
              </label>
              <input
                type="text"
                value={testEventCode}
                onChange={(e) => setTestEventCode(e.target.value)}
                placeholder="e.g., TEST12345"
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono"
              />
            </div>

            <div className="flex flex-col gap-2 text-xs">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={capiEnabled}
                  onChange={(e) => setCapiEnabled(e.target.checked)}
                />
                Enable server-side Conversions API deduplication
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={catalogEnabled}
                  onChange={(e) => setCatalogEnabled(e.target.checked)}
                />
                Enable Meta Commerce Catalog XML Feed
              </label>
            </div>

            <button
              type="submit"
              className="rounded-lg bg-zinc-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Save Meta Configuration
            </button>
          </form>

          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-zinc-200 bg-white p-5 space-y-3 text-xs">
              <h3 className="text-sm font-semibold text-zinc-900">Integration Status</h3>
              <div className="space-y-2">
                <p className="flex items-center gap-2">
                  <CheckCircle2
                    className={`h-4 w-4 ${pixelId ? "text-emerald-600" : "text-zinc-300"}`}
                  />
                  <span>Pixel ID: {pixelId ? "Configured" : "Not set"}</span>
                </p>
                <p className="flex items-center gap-2">
                  <CheckCircle2
                    className={`h-4 w-4 ${capiConfigured ? "text-emerald-600" : "text-zinc-300"}`}
                  />
                  <span>CAPI Access Token: {capiConfigured ? "Configured" : "Not set"}</span>
                </p>
                <p className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span>Deduplication: Matching event_id across Pixel & CAPI</span>
                </p>
              </div>
              <p className="text-[11px] text-zinc-500 pt-2 border-t border-zinc-100">
                Note: Meta Ads Manager campaign creation/bidding is not claimed here; this platform
                handles Pixel, CAPI event deduplication, and Catalog Feed sync.
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-5 space-y-3 text-xs">
              <h3 className="text-sm font-semibold text-zinc-900">Meta Catalog Feed URL</h3>
              <p className="text-zinc-600">
                Paste this XML feed URL in Meta Commerce Manager → Catalog → Data Sources → Scheduled
                Feed. Product IDs match Pixel/CAPI <code>content_ids</code>.
              </p>
              <div className="flex items-center gap-2 rounded-lg bg-zinc-50 border border-zinc-200 p-2">
                <code className="flex-1 truncate text-[11px]">{catalogFeedUrl}</code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(catalogFeedUrl);
                    showToast("Catalog Feed URL copied.");
                  }}
                  className="rounded p-1 hover:bg-zinc-200"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="pt-2 border-t border-zinc-100 space-y-1 text-zinc-600">
                <p className="font-semibold text-zinc-900">Test Event Instructions:</p>
                <p>1. Open Meta Events Manager → Test Events and copy your TEST code.</p>
                <p>2. Paste it into Test Event Code above and click Save.</p>
                <p>3. Browse a product, add to bag, and place a test COD order.</p>
                <p>4. Verify Browser + Server events appear as &ldquo;Deduplicated&rdquo;.</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
