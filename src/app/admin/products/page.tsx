"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { Archive, Edit3, Plus, Trash2, X } from "lucide-react";
import { useAuth, useToast } from "@/components/providers/AppProviders";
import { CloudinaryUploader } from "@/components/admin/CloudinaryUploader";
import { formatPKR } from "@/lib/constants";
import { getThumbnailUrl } from "@/lib/cloudinary";
import type { Category, Product, ProductImage, ProductVariant } from "@/types";

const EMPTY_VARIANT = (): ProductVariant => ({
  id: `var_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
  sku: "",
  size: "M",
  color: "Obsidian",
  colorHex: "#18181B",
  stock: 10,
  reserved: 0,
  priceOverride: null,
});

export default function AdminProductsPage() {
  const { getIdToken } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<"products" | "categories">("products");
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  // Product Form Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [sku, setSku] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [price, setPrice] = useState("");
  const [discountedPrice, setDiscountedPrice] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [description, setDescription] = useState("");
  const [images, setImages] = useState<ProductImage[]>([]);
  const [variants, setVariants] = useState<ProductVariant[]>([EMPTY_VARIANT()]);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [isNewArrival, setIsNewArrival] = useState(true);
  const [status, setStatus] = useState<"active" | "draft" | "archived">("active");
  const [saving, setSaving] = useState(false);

  // Category Form
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [catImage, setCatImage] = useState<ProductImage[]>([]);
  const [quickCategoryName, setQuickCategoryName] = useState("");
  const [quickCategoryOpen, setQuickCategoryOpen] = useState(false);
  const [creatingQuickCategory, setCreatingQuickCategory] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const [pRes, cRes] = await Promise.all([
        fetch("/api/admin/products", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/admin/categories", { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (pRes.ok) setProducts((await pRes.json()).products || []);
      if (cRes.ok) setCategories((await cRes.json()).categories || []);
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingId(null);
    setTitle("");
    setSku("");
    setCategoryId(categories[0]?.id || "");
    setPrice("");
    setDiscountedPrice("");
    setShortDescription("");
    setDescription("");
    setImages([]);
    setVariants([EMPTY_VARIANT()]);
    setIsFeatured(false);
    setIsBestSeller(false);
    setIsNewArrival(true);
    setStatus("active");
    setModalOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditingId(p.id);
    setTitle(p.title);
    setSku(p.sku);
    setCategoryId(p.categoryId || "");
    setPrice(String(p.price));
    setDiscountedPrice(p.discountedPrice ? String(p.discountedPrice) : "");
    setShortDescription(p.shortDescription || "");
    setDescription(p.description || "");
    setImages(p.images || []);
    setVariants(p.variants.length > 0 ? p.variants : [EMPTY_VARIANT()]);
    setIsFeatured(p.isFeatured);
    setIsBestSeller(p.isBestSeller);
    setIsNewArrival(p.isNewArrival);
    setStatus(p.status);
    setModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = await getIdToken();
    if (!token) return;
    setSaving(true);

    const catObj = categories.find((c) => c.id === categoryId);
    const payload = {
      title,
      sku,
      categoryId,
      categoryName: catObj?.name || "",
      price: Number(price),
      discountedPrice: discountedPrice ? Number(discountedPrice) : null,
      shortDescription,
      description,
      images,
      variants,
      isFeatured,
      isBestSeller,
      isNewArrival,
      status,
    };

    try {
      const res = await fetch(
        editingId ? `/api/admin/products/${editingId}` : "/api/admin/products",
        {
          method: editingId ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Failed to save product.", "error");
      } else {
        showToast(editingId ? "Product updated." : "Product created.");
        setModalOpen(false);
        loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveProduct = async (p: Product) => {
    const token = await getIdToken();
    if (!token) return;
    const nextStatus = p.status === "archived" ? "active" : "archived";
    const res = await fetch(`/api/admin/products/${p.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      showToast(`Product ${nextStatus === "archived" ? "archived" : "restored"}.`);
      loadData();
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!confirm("Permanently delete this product?")) return;
    const token = await getIdToken();
    if (!token) return;
    const res = await fetch(`/api/admin/products/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      showToast("Product deleted.");
      loadData();
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = await getIdToken();
    if (!token) return;
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: catName,
        description: catDesc,
        image: catImage[0] || null,
      }),
    });
    if (res.ok) {
      showToast("Category created.");
      setCatName("");
      setCatDesc("");
      setCatImage([]);
      loadData();
    } else {
      showToast("Failed to create category.", "error");
    }
  };

  const handleCreateQuickCategory = async () => {
    const name = quickCategoryName.trim();
    if (!name) return;

    const token = await getIdToken();
    if (!token) {
      showToast("Authentication expired. Sign in again.", "error");
      return;
    }

    setCreatingQuickCategory(true);
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Failed to create category.", "error");
        return;
      }

      const category = json.category as Category;
      setCategories((current) => [...current, category]);
      setCategoryId(category.id);
      setQuickCategoryName("");
      setQuickCategoryOpen(false);
      showToast("Category created and selected.");
    } catch {
      showToast("Failed to create category.", "error");
    } finally {
      setCreatingQuickCategory(false);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    const token = await getIdToken();
    if (!token) return;
    const res = await fetch(`/api/admin/categories?id=${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      showToast("Category deleted.");
      loadData();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Products & Categories</h1>
          <p className="text-xs text-zinc-500">
            Manage catalog, variants, Cloudinary media, and pricing
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("products")}
            className={`rounded-lg px-4 py-2 text-xs font-semibold ${
              tab === "products"
                ? "bg-zinc-900 text-white"
                : "border border-zinc-300 bg-white text-zinc-700"
            }`}
          >
            Products ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("categories")}
            className={`rounded-lg px-4 py-2 text-xs font-semibold ${
              tab === "categories"
                ? "bg-zinc-900 text-white"
                : "border border-zinc-300 bg-white text-zinc-700"
            }`}
          >
            Categories ({categories.length})
          </button>
          {tab === "products" && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              <Plus className="h-4 w-4" />
              New Product
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-xl bg-zinc-200/70" />
      ) : tab === "products" ? (
        <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 text-zinc-500">
                <th className="p-3.5">Product</th>
                <th className="p-3.5">Category</th>
                <th className="p-3.5">Price</th>
                <th className="p-3.5">Stock</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {products.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-zinc-500">
                    No products yet. Click &ldquo;New Product&rdquo; to create your first item.
                  </td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr key={p.id} className="hover:bg-zinc-50/70">
                    <td className="p-3.5">
                      <div className="flex items-center gap-3">
                        <Image
                          src={getThumbnailUrl(p.images[0]?.url || "", 80)}
                          alt={p.title}
                          width={40}
                          height={40}
                          className="h-10 w-10 rounded-lg border border-zinc-200 object-cover bg-zinc-100"
                        />
                        <div>
                          <p className="font-semibold text-zinc-900">{p.title}</p>
                          <p className="text-[11px] text-zinc-500">
                            {p.sku} • {p.variants.length} variant(s)
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="p-3.5 text-zinc-600">{p.categoryName || "—"}</td>
                    <td className="p-3.5">
                      <span className="font-semibold text-zinc-900">
                        {formatPKR(p.discountedPrice || p.price)}
                      </span>
                      {p.discountedPrice && p.discountedPrice < p.price && (
                        <span className="ml-1.5 text-zinc-400 line-through">
                          {formatPKR(p.price)}
                        </span>
                      )}
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`rounded-full px-2 py-0.5 font-semibold ${
                          p.totalStock === 0
                            ? "bg-rose-100 text-rose-700"
                            : p.totalStock <= (p.lowStockThreshold || 5)
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {p.totalStock}
                      </span>
                    </td>
                    <td className="p-3.5 capitalize">{p.status}</td>
                    <td className="p-3.5 text-right space-x-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(p)}
                        className="inline-flex rounded p-1.5 text-zinc-600 hover:bg-zinc-100"
                        title="Edit"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleArchiveProduct(p)}
                        className="inline-flex rounded p-1.5 text-zinc-600 hover:bg-zinc-100"
                        title={p.status === "archived" ? "Restore" : "Archive"}
                      >
                        <Archive className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(p.id)}
                        className="inline-flex rounded p-1.5 text-rose-600 hover:bg-rose-50"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateCategory}
            className="lg:col-span-5 rounded-xl border border-zinc-200 bg-white p-5 space-y-4"
          >
            <h2 className="text-sm font-semibold text-zinc-900">Add Category</h2>
            <input
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Category Name (e.g., Eastern Pret)"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Short description"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
            <CloudinaryUploader
              images={catImage}
              onChange={setCatImage}
              folder="khaas-atelier/categories"
              multiple={false}
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-zinc-900 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Create Category
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {categories.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white p-4"
              >
                <div>
                  <p className="text-sm font-semibold text-zinc-900">{c.name}</p>
                  <p className="text-xs text-zinc-500">/{c.slug}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(c.id)}
                  className="text-rose-600 hover:bg-rose-50 p-1.5 rounded"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Product Create/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="my-8 w-full max-w-3xl rounded-2xl bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
              <h2 className="text-lg font-bold text-zinc-900">
                {editingId ? "Edit Product" : "Create New Product"}
              </h2>
              <button onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5 text-zinc-500" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-5 space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-zinc-700">Title *</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700">Base SKU</label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="KA-LIN-01"
                    className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700">Category</label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">Uncategorized</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  {quickCategoryOpen ? (
                    <div className="mt-2 flex gap-1.5">
                      <input
                        type="text"
                        autoFocus
                        value={quickCategoryName}
                        onChange={(e) => setQuickCategoryName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void handleCreateQuickCategory();
                          }
                        }}
                        placeholder="New category name"
                        aria-label="New category name"
                        className="min-w-0 flex-1 rounded-lg border border-zinc-300 px-2.5 py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void handleCreateQuickCategory()}
                        disabled={creatingQuickCategory || !quickCategoryName.trim()}
                        className="rounded-lg bg-zinc-900 px-2.5 py-2 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        {creatingQuickCategory ? "Adding..." : "Add"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setQuickCategoryOpen(false);
                          setQuickCategoryName("");
                        }}
                        className="rounded-lg border border-zinc-300 px-2.5 py-2 text-xs font-medium text-zinc-700"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setQuickCategoryOpen(true)}
                      className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-zinc-700 underline underline-offset-2"
                    >
                      <Plus className="h-3 w-3" />
                      Add category
                    </button>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700">
                    Regular Price (PKR) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700">
                    Discounted Price (PKR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={discountedPrice}
                    onChange={(e) => setDiscountedPrice(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700">
                  Short Description
                </label>
                <input
                  type="text"
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700">
                  Full Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-2">
                  Product Images (Cloudinary)
                </label>
                <CloudinaryUploader images={images} onChange={setImages} />
              </div>

              {/* Variants */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-zinc-700">
                    Variants (Size, Color, Stock)
                  </label>
                  <button
                    type="button"
                    onClick={() => setVariants((v) => [...v, EMPTY_VARIANT()])}
                    className="text-xs font-semibold text-zinc-900 underline"
                  >
                    + Add Variant
                  </button>
                </div>

                {variants.map((v, idx) => (
                  <div
                    key={v.id}
                    className="grid grid-cols-2 sm:grid-cols-6 gap-2 rounded-lg border border-zinc-200 p-2.5"
                  >
                    <input
                      type="text"
                      placeholder="Size"
                      value={v.size}
                      onChange={(e) => {
                        const next = [...variants];
                        next[idx] = { ...v, size: e.target.value };
                        setVariants(next);
                      }}
                      className="rounded border border-zinc-300 px-2 py-1 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Color"
                      value={v.color}
                      onChange={(e) => {
                        const next = [...variants];
                        next[idx] = { ...v, color: e.target.value };
                        setVariants(next);
                      }}
                      className="rounded border border-zinc-300 px-2 py-1 text-xs"
                    />
                    <input
                      type="color"
                      value={v.colorHex || "#18181B"}
                      onChange={(e) => {
                        const next = [...variants];
                        next[idx] = { ...v, colorHex: e.target.value };
                        setVariants(next);
                      }}
                      className="h-7 w-full rounded border border-zinc-300"
                    />
                    <input
                      type="text"
                      placeholder="SKU"
                      value={v.sku}
                      onChange={(e) => {
                        const next = [...variants];
                        next[idx] = { ...v, sku: e.target.value };
                        setVariants(next);
                      }}
                      className="rounded border border-zinc-300 px-2 py-1 text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      placeholder="Stock"
                      value={v.stock}
                      onChange={(e) => {
                        const next = [...variants];
                        next[idx] = { ...v, stock: Number(e.target.value) };
                        setVariants(next);
                      }}
                      className="rounded border border-zinc-300 px-2 py-1 text-xs"
                    />
                    <button
                      type="button"
                      disabled={variants.length <= 1}
                      onClick={() => setVariants(variants.filter((_, i) => i !== idx))}
                      className="text-xs text-rose-600 disabled:opacity-30"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-5 text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                  />
                  Featured
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isNewArrival}
                    onChange={(e) => setIsNewArrival(e.target.checked)}
                  />
                  New Arrival
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isBestSeller}
                    onChange={(e) => setIsBestSeller(e.target.checked)}
                  />
                  Best Seller
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as typeof status)}
                  className="rounded border border-zinc-300 px-2.5 py-1 text-xs"
                >
                  <option value="active">Active</option>
                  <option value="draft">Draft</option>
                  <option value="archived">Archived</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 border-t border-zinc-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-semibold text-zinc-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
                >
                  {saving ? "Saving..." : editingId ? "Update Product" : "Create Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
