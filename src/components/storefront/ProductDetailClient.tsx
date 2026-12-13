"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  ZoomIn,
  X,
} from "lucide-react";
import { useAuth, useCart, useToast } from "@/components/providers/AppProviders";
import { ProductCard } from "@/components/storefront/ProductCard";
import { trackMetaEvent } from "@/components/meta/MetaPixel";
import { getOptimizedImageUrl, getThumbnailUrl } from "@/lib/cloudinary";
import { formatPKR } from "@/lib/constants";
import type { Product, ProductVariant, Review } from "@/types";

export function ProductDetailClient({
  product,
  relatedProducts,
  initialReviews,
}: {
  product: Product;
  relatedProducts: Product[];
  initialReviews: Review[];
}) {
  const router = useRouter();
  const { addItem } = useCart();
  const { user, getIdToken } = useAuth();
  const { showToast } = useToast();

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomPosition, setZoomPosition] = useState({ x: 50, y: 50, active: false });

  const defaultVariant =
    product.variants.find((v) => v.stock > 0) || product.variants[0];
  const [selectedSize, setSelectedSize] = useState(defaultVariant?.size || "Standard");
  const [selectedColor, setSelectedColor] = useState(defaultVariant?.color || "Default");
  const [quantity, setQuantity] = useState(1);

  const [reviews, setReviews] = useState<Review[]>(initialReviews);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const sizes = Array.from(new Set(product.variants.map((v) => v.size)));
  const colors = Array.from(
    new Map(product.variants.map((v) => [v.color, v.colorHex || "#18181B"])).entries()
  );

  const activeVariant: ProductVariant | undefined =
    product.variants.find((v) => v.size === selectedSize && v.color === selectedColor) ||
    product.variants.find((v) => v.size === selectedSize) ||
    product.variants.find((v) => v.color === selectedColor) ||
    product.variants[0];

  const basePrice =
    activeVariant?.priceOverride && activeVariant.priceOverride > 0
      ? activeVariant.priceOverride
      : product.price;
  const hasDiscount =
    typeof product.discountedPrice === "number" &&
    product.discountedPrice > 0 &&
    product.discountedPrice < basePrice;
  const effectivePrice = hasDiscount ? product.discountedPrice! : basePrice;

  const currentStock = activeVariant?.stock ?? product.totalStock;
  const activeImage =
    product.images[selectedImageIdx]?.url || product.images[0]?.url || "";

  useEffect(() => {
    trackMetaEvent("ViewContent", {
      currency: "PKR",
      value: effectivePrice,
      content_ids: [product.id],
      content_name: product.title,
      content_type: "product",
    });
  }, [product.id, product.title, effectivePrice]);

  const buildCartItem = () => {
    if (!activeVariant || currentStock <= 0) return null;
    return {
      productId: product.id,
      variantId: activeVariant.id,
      slug: product.slug,
      title: product.title,
      sku: activeVariant.sku || product.sku,
      size: activeVariant.size,
      color: activeVariant.color,
      unitPrice: effectivePrice,
      originalPrice: basePrice,
      quantity: Math.min(quantity, currentStock),
      imageUrl: product.images[0]?.url || "",
      maxStock: currentStock,
    };
  };

  const handleAddToCart = () => {
    const item = buildCartItem();
    if (!item) {
      showToast("This option is currently out of stock.", "error");
      return;
    }
    addItem(item);
  };

  const handleBuyNow = () => {
    const item = buildCartItem();
    if (!item) {
      showToast("This option is currently out of stock.", "error");
      return;
    }
    addItem(item);
    router.push("/checkout");
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast("Please sign in to submit a review.", "error");
      return;
    }
    setSubmittingReview(true);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productId: product.id,
          rating: reviewRating,
          title: reviewTitle,
          comment: reviewComment,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Could not post review.", "error");
      } else {
        setReviews((prev) => [json.review, ...prev]);
        setReviewTitle("");
        setReviewComment("");
        showToast("Thank you for your review!");
      }
    } catch {
      showToast("Failed to submit review.", "error");
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-xs text-zinc-500">
        <Link href="/" className="hover:text-zinc-900">
          Home
        </Link>
        <span>/</span>
        <Link href="/shop" className="hover:text-zinc-900">
          Shop
        </Link>
        {product.categoryName && (
          <>
            <span>/</span>
            <Link
              href={`/shop?category=${encodeURIComponent(product.categoryId)}`}
              className="hover:text-zinc-900"
            >
              {product.categoryName}
            </Link>
          </>
        )}
        <span>/</span>
        <span className="text-zinc-900 font-medium truncate">{product.title}</span>
      </nav>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Image Gallery */}
        <div className="lg:col-span-7 space-y-4">
          <div
            className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100 cursor-zoom-in"
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = ((e.clientX - rect.left) / rect.width) * 100;
              const y = ((e.clientY - rect.top) / rect.height) * 100;
              setZoomPosition({ x, y, active: true });
            }}
            onMouseLeave={() => setZoomPosition((p) => ({ ...p, active: false }))}
            onClick={() => activeImage && setZoomOpen(true)}
          >
            {activeImage ? (
              <Image
                src={getOptimizedImageUrl(activeImage, { width: 1200 })}
                alt={product.title}
                fill
                sizes="(max-width: 1024px) 100vw, 58vw"
                className="h-full w-full object-cover transition-transform duration-200"
                style={
                  zoomPosition.active
                    ? {
                        transformOrigin: `${zoomPosition.x}% ${zoomPosition.y}%`,
                        transform: "scale(1.6)",
                      }
                    : undefined
                }
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-zinc-400">
                No Product Image
              </div>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (activeImage) setZoomOpen(true);
              }}
              className="absolute bottom-4 right-4 rounded-lg bg-white/90 p-2 text-zinc-800 shadow-md hover:bg-white"
              aria-label="Open image lightbox"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>

          {product.images.length > 1 && (
            <div className="grid grid-cols-5 gap-3">
              {product.images.map((img, idx) => (
                <button
                  key={`${img.publicId || idx}`}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`aspect-square overflow-hidden rounded-xl border-2 transition-all ${
                    selectedImageIdx === idx
                      ? "border-zinc-900 ring-1 ring-zinc-900"
                      : "border-zinc-200 opacity-75 hover:opacity-100"
                  }`}
                >
                  <Image
                    src={getThumbnailUrl(img.url, 200)}
                    alt={`${product.title} thumbnail ${idx + 1}`}
                    fill
                    sizes="20vw"
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 space-y-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
                {product.categoryName || "Khaas Collection"}
              </p>
              <h1 className="mt-1.5 font-serif-display text-3xl font-semibold text-zinc-900">
                {product.title}
              </h1>

              <div className="mt-3 flex items-center gap-4">
                <div className="flex items-baseline gap-2.5">
                  <span className="text-2xl font-semibold text-zinc-900">
                    {formatPKR(effectivePrice)}
                  </span>
                  {hasDiscount && (
                    <span className="text-base text-zinc-400 line-through">
                      {formatPKR(basePrice)}
                    </span>
                  )}
                </div>

                {product.ratingCount > 0 && (
                  <div className="flex items-center gap-1 text-sm text-zinc-600">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    <span className="font-medium text-zinc-900">
                      {product.ratingAvg.toFixed(1)}
                    </span>
                    <span>({product.ratingCount})</span>
                  </div>
                )}
              </div>

              {product.shortDescription && (
                <p className="mt-4 text-sm leading-relaxed text-zinc-600">
                  {product.shortDescription}
                </p>
              )}
            </div>

            {/* Color Selector */}
            {colors.length > 0 && (
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold uppercase tracking-wider text-zinc-700">
                    Color
                  </span>
                  <span className="text-zinc-500">{selectedColor}</span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2.5">
                  {colors.map(([colorName, hex]) => (
                    <button
                      key={colorName}
                      type="button"
                      onClick={() => setSelectedColor(colorName)}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${
                        selectedColor === colorName
                          ? "border-zinc-900 bg-zinc-900 text-white"
                          : "border-zinc-300 bg-white text-zinc-800 hover:border-zinc-500"
                      }`}
                    >
                      <span
                        className="h-3 w-3 rounded-full border border-white/40"
                        style={{ backgroundColor: hex }}
                      />
                      <span>{colorName}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Size Selector */}
            {sizes.length > 0 && (
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold uppercase tracking-wider text-zinc-700">
                    Size
                  </span>
                  <span className="text-zinc-500">SKU: {activeVariant?.sku || product.sku}</span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {sizes.map((size) => {
                    const variantForSize = product.variants.find(
                      (v) => v.size === size && v.color === selectedColor
                    );
                    const hasStock = variantForSize ? variantForSize.stock > 0 : true;
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSelectedSize(size)}
                        className={`min-w-[48px] rounded-lg border px-3.5 py-2 text-xs font-semibold transition-all ${
                          selectedSize === size
                            ? "border-zinc-900 bg-zinc-900 text-white"
                            : hasStock
                            ? "border-zinc-300 bg-white text-zinc-800 hover:border-zinc-600"
                            : "border-zinc-200 bg-zinc-100 text-zinc-400 line-through"
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Stock Indicator */}
            <div className="flex items-center gap-2 text-xs font-medium">
              {currentStock > 0 ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span className="text-emerald-700">
                    {currentStock <= (product.lowStockThreshold || 5)
                      ? `Low stock — only ${currentStock} left`
                      : `In stock (${currentStock} available)`}
                  </span>
                </>
              ) : (
                <span className="text-rose-600 font-semibold">
                  Out of stock for selected option
                </span>
              )}
            </div>

            {/* Quantity & CTA Buttons */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center rounded-lg border border-zinc-300 bg-white">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="px-3.5 py-3 text-zinc-700 hover:bg-zinc-100"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-semibold text-zinc-900">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    disabled={quantity >= currentStock}
                    onClick={() => setQuantity((q) => Math.min(currentStock, q + 1))}
                    className="px-3.5 py-3 text-zinc-700 hover:bg-zinc-100 disabled:opacity-40"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={currentStock <= 0}
                  onClick={handleAddToCart}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-900 px-6 py-3.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:bg-zinc-300 disabled:cursor-not-allowed transition-colors"
                >
                  <ShoppingBag className="h-4 w-4" />
                  <span>{currentStock > 0 ? "Add to Bag" : "Sold Out"}</span>
                </button>
              </div>

              <button
                type="button"
                disabled={currentStock <= 0}
                onClick={handleBuyNow}
                className="w-full rounded-lg border border-zinc-900 bg-white py-3 text-sm font-semibold text-zinc-900 hover:bg-zinc-50 disabled:border-zinc-200 disabled:text-zinc-400 transition-colors"
              >
                Buy Now (Cash on Delivery)
              </button>
            </div>

            {/* Delivery Info */}
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 space-y-2.5 text-xs text-zinc-600">
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-zinc-800" />
                <span>Nationwide delivery in 1–4 business days via TCS / Leopards / M&P / Trax.</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-zinc-800" />
                <span>Cash on Delivery (COD) with 7-day easy exchange policy.</span>
              </div>
            </div>

            {/* Description */}
            <div className="border-t border-zinc-200 pt-5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-900">
                Product Details
              </h2>
              <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-zinc-600">
                {product.description || product.shortDescription}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="mt-16 border-t border-zinc-200 pt-12">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="font-serif-display text-2xl font-semibold text-zinc-900">
              Customer Reviews
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              {reviews.length > 0
                ? `${product.ratingAvg.toFixed(1)} out of 5 based on ${reviews.length} review(s)`
                : "Be the first to share your thoughts on this piece."}
            </p>

            <form
              onSubmit={handleSubmitReview}
              className="mt-6 rounded-xl border border-zinc-200 bg-white p-5 space-y-4"
            >
              <h3 className="text-sm font-semibold text-zinc-900">Write a Review</h3>
              <div>
                <label className="block text-xs font-medium text-zinc-700">Rating</label>
                <div className="mt-1 flex gap-1">
                  {[1, 2, 3, 4, 5].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setReviewRating(r)}
                      className="p-1"
                      aria-label={`Rate ${r} stars`}
                    >
                      <Star
                        className={`h-5 w-5 ${
                          r <= reviewRating
                            ? "fill-amber-400 text-amber-400"
                            : "text-zinc-300"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="text"
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                placeholder="Review headline"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
              />
              <textarea
                required
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="How is the fabric, sizing, and finish?"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
              />
              <button
                type="submit"
                disabled={submittingReview}
                className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
              >
                {submittingReview ? "Posting..." : user ? "Submit Review" : "Sign In to Review"}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {reviews.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
                No reviews yet for this product.
              </div>
            ) : (
              reviews.map((rev) => (
                <div key={rev.id} className="rounded-xl border border-zinc-200 bg-white p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-zinc-900">{rev.userName}</span>
                      {rev.verifiedPurchase && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          Verified Buyer
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-zinc-400">
                      {new Date(rev.createdAt).toLocaleDateString("en-PK")}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`h-3.5 w-3.5 ${
                          i < rev.rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-zinc-200"
                        }`}
                      />
                    ))}
                  </div>
                  {rev.title && (
                    <p className="mt-2 text-sm font-semibold text-zinc-900">{rev.title}</p>
                  )}
                  <p className="mt-1 text-sm text-zinc-600">{rev.comment}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="mt-16 border-t border-zinc-200 pt-12">
          <h2 className="mb-6 font-serif-display text-2xl font-semibold text-zinc-900">
            You May Also Like
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-6">
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Lightbox Modal */}
      {zoomOpen && activeImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            className="absolute right-5 top-5 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
            aria-label="Close lightbox"
          >
            <X className="h-6 w-6" />
          </button>
          <Image
            src={getOptimizedImageUrl(activeImage, { width: 1800 })}
            alt={product.title}
            width={1800}
            height={1800}
            className="max-h-[90vh] max-w-full rounded-lg object-contain"
          />
        </div>
      )}
    </div>
  );
}
