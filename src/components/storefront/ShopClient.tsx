"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Filter, Search, SlidersHorizontal, X } from "lucide-react";
import { ProductCard } from "@/components/storefront/ProductCard";
import { trackMetaEvent } from "@/components/meta/MetaPixel";
import type { Category, Product } from "@/types";

const PAGE_SIZE = 12;

export function ShopClient({
  initialProducts,
  categories,
}: {
  initialProducts: Product[];
  categories: Category[];
}) {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get("category") || "all");
  const [selectedSubcategory, setSelectedSubcategory] = useState("all");
  const [filterBadge, setFilterBadge] = useState(searchParams.get("filter") || "all");
  const [sortBy, setSortBy] = useState("newest");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [selectedSize, setSelectedSize] = useState("all");
  const [selectedColor, setSelectedColor] = useState("all");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [page, setPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    const qParam = searchParams.get("q") || "";
    const catParam = searchParams.get("category") || "all";
    const filterParam = searchParams.get("filter") || "all";
    setQuery(qParam);
    setSelectedCategory(catParam);
    setFilterBadge(filterParam);
    setPage(1);

    if (qParam.trim()) {
      trackMetaEvent("Search", { search_string: qParam.trim() });
    }
  }, [searchParams]);

  const allSizes = useMemo(() => {
    const set = new Set<string>();
    initialProducts.forEach((p) => p.variants.forEach((v) => v.size && set.add(v.size)));
    return Array.from(set);
  }, [initialProducts]);

  const allColors = useMemo(() => {
    const set = new Set<string>();
    initialProducts.forEach((p) => p.variants.forEach((v) => v.color && set.add(v.color)));
    return Array.from(set);
  }, [initialProducts]);

  const parentCategories = useMemo(
    () => categories.filter((c) => !c.parentId),
    [categories]
  );

  const subcategories = useMemo(() => {
    if (selectedCategory === "all") return [];
    const activeCat = categories.find(
      (c) => c.slug === selectedCategory || c.id === selectedCategory
    );
    if (!activeCat) return [];
    return categories.filter((c) => c.parentId === activeCat.id);
  }, [categories, selectedCategory]);

  const filteredProducts = useMemo(() => {
    const qLower = query.trim().toLowerCase();
    const minP = minPrice ? Number(minPrice) : null;
    const maxP = maxPrice ? Number(maxPrice) : null;

    const list = initialProducts.filter((p) => {
      if (qLower) {
        const hay = `${p.title} ${p.shortDescription} ${p.categoryName || ""} ${p.tags.join(
          " "
        )}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }

      if (selectedCategory !== "all") {
        const matchedCat = categories.find(
          (c) => c.slug === selectedCategory || c.id === selectedCategory
        );
        if (matchedCat) {
          const isMatch =
            p.categoryId === matchedCat.id ||
            p.categoryName?.toLowerCase() === matchedCat.name.toLowerCase();
          if (!isMatch) return false;
        } else if (p.categoryId !== selectedCategory) {
          return false;
        }
      }

      if (selectedSubcategory !== "all" && p.subcategoryId !== selectedSubcategory) {
        return false;
      }

      if (filterBadge === "featured" && !p.isFeatured) return false;
      if (filterBadge === "new" && !p.isNewArrival) return false;
      if (filterBadge === "bestseller" && !p.isBestSeller) return false;
      if (
        filterBadge === "sale" &&
        !(p.discountedPrice && p.discountedPrice > 0 && p.discountedPrice < p.price)
      ) {
        return false;
      }

      if (inStockOnly && p.totalStock <= 0) return false;

      const effectivePrice =
        p.discountedPrice && p.discountedPrice > 0 && p.discountedPrice < p.price
          ? p.discountedPrice
          : p.price;
      if (minP !== null && effectivePrice < minP) return false;
      if (maxP !== null && effectivePrice > maxP) return false;

      if (selectedSize !== "all" && !p.variants.some((v) => v.size === selectedSize)) {
        return false;
      }
      if (selectedColor !== "all" && !p.variants.some((v) => v.color === selectedColor)) {
        return false;
      }

      return true;
    });

    list.sort((a, b) => {
      const priceA = a.discountedPrice && a.discountedPrice < a.price ? a.discountedPrice : a.price;
      const priceB = b.discountedPrice && b.discountedPrice < b.price ? b.discountedPrice : b.price;
      switch (sortBy) {
        case "price-asc":
          return priceA - priceB;
        case "price-desc":
          return priceB - priceA;
        case "bestselling":
          return (b.salesCount || 0) - (a.salesCount || 0);
        case "rating":
          return (b.ratingAvg || 0) - (a.ratingAvg || 0);
        default:
          return b.createdAt.localeCompare(a.createdAt);
      }
    });

    return list;
  }, [
    initialProducts,
    categories,
    query,
    selectedCategory,
    selectedSubcategory,
    filterBadge,
    inStockOnly,
    minPrice,
    maxPrice,
    selectedSize,
    selectedColor,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const paginated = filteredProducts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const resetFilters = () => {
    setQuery("");
    setSelectedCategory("all");
    setSelectedSubcategory("all");
    setFilterBadge("all");
    setInStockOnly(false);
    setSelectedSize("all");
    setSelectedColor("all");
    setMinPrice("");
    setMaxPrice("");
    setPage(1);
    router.push("/shop");
  };

  const filterPanelContent = (
    <div className="space-y-6">
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-900">
          Collection
        </h3>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {[
            { id: "all", label: "All" },
            { id: "new", label: "New" },
            { id: "bestseller", label: "Best Sellers" },
            { id: "featured", label: "Featured" },
            { id: "sale", label: "On Sale" },
          ].map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                setFilterBadge(b.id);
                setPage(1);
              }}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                filterBadge === b.id
                  ? "bg-zinc-900 text-white"
                  : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>

      {/* Category */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-900">
          Category
        </h3>
        <select
          value={selectedCategory}
          onChange={(e) => {
            setSelectedCategory(e.target.value);
            setSelectedSubcategory("all");
            setPage(1);
          }}
          className="mt-2 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-900"
        >
          <option value="all">All Categories</option>
          {parentCategories.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>

        {subcategories.length > 0 && (
          <select
            value={selectedSubcategory}
            onChange={(e) => {
              setSelectedSubcategory(e.target.value);
              setPage(1);
            }}
            className="mt-2 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-900"
          >
            <option value="all">All Subcategories</option>
            {subcategories.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Price Range */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-900">
          Price (PKR)
        </h3>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            value={minPrice}
            onChange={(e) => {
              setMinPrice(e.target.value);
              setPage(1);
            }}
            placeholder="Min"
            className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-zinc-900"
          />
          <input
            type="number"
            min={0}
            value={maxPrice}
            onChange={(e) => {
              setMaxPrice(e.target.value);
              setPage(1);
            }}
            placeholder="Max"
            className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-zinc-900"
          />
        </div>
      </div>

      {/* Size */}
      {allSizes.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-900">Size</h3>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSelectedSize("all");
                setPage(1);
              }}
              className={`rounded-md border px-2.5 py-1 text-xs ${
                selectedSize === "all"
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-300 bg-white text-zinc-700"
              }`}
            >
              Any
            </button>
            {allSizes.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setSelectedSize(s);
                  setPage(1);
                }}
                className={`rounded-md border px-2.5 py-1 text-xs ${
                  selectedSize === s
                    ? "border-zinc-900 bg-zinc-900 text-white"
                    : "border-zinc-300 bg-white text-zinc-700"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Color */}
      {allColors.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-900">Color</h3>
          <select
            value={selectedColor}
            onChange={(e) => {
              setSelectedColor(e.target.value);
              setPage(1);
            }}
            className="mt-2 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-900"
          >
            <option value="all">All Colors</option>
            {allColors.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Availability */}
      <label className="flex items-center gap-2 text-sm text-zinc-800 cursor-pointer">
        <input
          type="checkbox"
          checked={inStockOnly}
          onChange={(e) => {
            setInStockOnly(e.target.checked);
            setPage(1);
          }}
          className="h-4 w-4 rounded border-zinc-300 accent-zinc-900"
        />
        <span>In Stock Only</span>
      </label>

      <button
        type="button"
        onClick={resetFilters}
        className="w-full rounded-lg border border-zinc-300 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
      >
        Reset All Filters
      </button>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header & Search */}
      <div className="flex flex-col gap-4 border-b border-zinc-200 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-serif-display text-3xl font-semibold text-zinc-900">
            Shop Collection
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Showing {filteredProducts.length} product{filteredProducts.length === 1 ? "" : "s"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search products..."
              className="w-full rounded-lg border border-zinc-300 bg-white pl-9 pr-3 py-2 text-sm outline-none focus:border-zinc-900"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort products"
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-900"
          >
            <option value="newest">Newest</option>
            <option value="bestselling">Best Selling</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="rating">Top Rated</option>
          </select>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-800 lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
          </button>
        </div>
      </div>

      {/* Mobile Filters Drawer */}
      {mobileFiltersOpen && (
        <div className="mt-4 rounded-xl border border-zinc-200 bg-white p-5 lg:hidden">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-sm font-semibold text-zinc-900">Filter Products</span>
            <button onClick={() => setMobileFiltersOpen(false)}>
              <X className="h-4 w-4" />
            </button>
          </div>
          {filterPanelContent}
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:col-span-3">
          <div className="sticky top-24 rounded-xl border border-zinc-200 bg-white p-5">
            <div className="mb-4 flex items-center gap-2 border-b border-zinc-100 pb-3">
              <Filter className="h-4 w-4 text-zinc-700" />
              <h2 className="text-sm font-semibold text-zinc-900">Filters</h2>
            </div>
            {filterPanelContent}
          </div>
        </aside>

        {/* Grid */}
        <div className="lg:col-span-9">
          {paginated.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-14 text-center">
              <p className="text-base font-medium text-zinc-900">No matching products found</p>
              <p className="mt-1 text-sm text-zinc-500">
                Try clearing some filters or adjusting your search query.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 rounded-lg bg-zinc-900 px-5 py-2 text-sm font-medium text-white hover:bg-zinc-800"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6">
                {paginated.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 disabled:opacity-40 hover:bg-zinc-50"
                  >
                    Previous
                  </button>
                  <span className="px-3 text-xs font-medium text-zinc-600">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 disabled:opacity-40 hover:bg-zinc-50"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
