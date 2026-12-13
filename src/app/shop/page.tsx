import { Suspense } from "react";
import type { Metadata } from "next";
import { ShopClient } from "@/components/storefront/ShopClient";
import { ProductGridSkeleton } from "@/components/storefront/Skeletons";
import { getActiveCategories, getActiveProducts } from "@/lib/server/catalog";
import { SITE_URL, STORE_NAME } from "@/lib/constants";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop Collection",
  description: `Explore all active products, new arrivals, and best sellers at ${STORE_NAME}.`,
  alternates: { canonical: `${SITE_URL}/shop` },
};

export default async function ShopPage() {
  const [products, categories] = await Promise.all([
    getActiveProducts(200),
    getActiveCategories(),
  ]);

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <ProductGridSkeleton count={8} />
        </div>
      }
    >
      <ShopClient initialProducts={products} categories={categories} />
    </Suspense>
  );
}
