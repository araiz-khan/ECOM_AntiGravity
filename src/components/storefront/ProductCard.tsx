"use client";

import Link from "next/link";
import Image from "next/image";
import { Star } from "lucide-react";
import { formatPKR } from "@/lib/constants";
import { getOptimizedImageUrl } from "@/lib/cloudinary";
import type { Product } from "@/types";

export function ProductCard({ product }: { product: Product }) {
  const primaryImage =
    product.images.find((i) => i.isPrimary)?.url || product.images[0]?.url || "";
  const secondaryImage = product.images[1]?.url || "";

  const hasDiscount =
    typeof product.discountedPrice === "number" &&
    product.discountedPrice > 0 &&
    product.discountedPrice < product.price;

  const discountPct = hasDiscount
    ? Math.round(((product.price - (product.discountedPrice || 0)) / product.price) * 100)
    : 0;

  const isOutOfStock = product.totalStock <= 0;

  return (
    <Link
      href={`/products/${product.slug}`}
      className="group block rounded-xl border border-zinc-200/80 bg-white overflow-hidden transition-all duration-200 hover:border-zinc-300 hover:shadow-md"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-zinc-100">
        {primaryImage ? (
          <>
            <Image
              src={getOptimizedImageUrl(primaryImage, { width: 640, crop: "fill" })}
              alt={product.title}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                secondaryImage ? "group-hover:opacity-0" : ""
              }`}
            />
            {secondaryImage && (
              <Image
                src={getOptimizedImageUrl(secondaryImage, { width: 640, crop: "fill" })}
                alt={`${product.title} alternate view`}
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
              />
            )}
          </>
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-zinc-400">
            No Image
          </div>
        )}

        {/* Badges */}
        <div className="absolute left-3 top-3 flex flex-col gap-1.5">
          {isOutOfStock ? (
            <span className="rounded-md bg-zinc-900/90 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-white">
              Sold Out
            </span>
          ) : (
            <>
              {hasDiscount && (
                <span className="rounded-md bg-rose-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                  -{discountPct}%
                </span>
              )}
              {product.isNewArrival && (
                <span className="rounded-md bg-white/95 px-2 py-0.5 text-[11px] font-medium text-zinc-900 shadow-sm">
                  New
                </span>
              )}
            </>
          )}
        </div>
      </div>

      <div className="p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 truncate">
            {product.categoryName || "Collection"}
          </p>
          {product.ratingCount > 0 && (
            <div className="flex items-center gap-1 text-xs text-zinc-600 shrink-0">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              <span>{product.ratingAvg.toFixed(1)}</span>
            </div>
          )}
        </div>

        <h3 className="mt-1 text-sm font-medium text-zinc-900 line-clamp-1 group-hover:underline underline-offset-4">
          {product.title}
        </h3>

        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-sm font-semibold text-zinc-900">
            {formatPKR(hasDiscount ? product.discountedPrice! : product.price)}
          </span>
          {hasDiscount && (
            <span className="text-xs text-zinc-400 line-through">
              {formatPKR(product.price)}
            </span>
          )}
        </div>

        {/* Color Swatches Preview */}
        {product.variants.length > 0 && (
          <div className="mt-2.5 flex items-center gap-1.5">
            {Array.from(
              new Map(
                product.variants.map((v) => [v.color, v.colorHex || "#18181B"])
              ).entries()
            )
              .slice(0, 4)
              .map(([color, hex]) => (
                <span
                  key={color}
                  title={color}
                  className="h-3 w-3 rounded-full border border-zinc-300"
                  style={{ backgroundColor: hex }}
                />
              ))}
          </div>
        )}
      </div>
    </Link>
  );
}
