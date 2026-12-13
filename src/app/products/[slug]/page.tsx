import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ProductDetailClient } from "@/components/storefront/ProductDetailClient";
import { getActiveProducts, getProductBySlug, getProductReviews } from "@/lib/server/catalog";
import { SITE_URL, STORE_NAME } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) {
    return { title: "Product Not Found" };
  }

  const image = product.images[0]?.url;
  const canonical = `${SITE_URL}/products/${product.slug}`;

  return {
    title: product.metaTitle || product.title,
    description: product.metaDescription || product.shortDescription || product.description.slice(0, 155),
    alternates: { canonical },
    openGraph: {
      title: product.title,
      description: product.shortDescription || product.description.slice(0, 155),
      url: canonical,
      images: image ? [{ url: image, alt: product.title }] : [],
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product || product.status === "archived") {
    notFound();
  }

  const [allProducts, reviews] = await Promise.all([
    getActiveProducts(40),
    getProductReviews(product.id),
  ]);

  const related = allProducts
    .filter((p) => p.id !== product.id && (p.categoryId === product.categoryId || p.isFeatured))
    .slice(0, 4);

  const effectivePrice =
    product.discountedPrice && product.discountedPrice > 0 && product.discountedPrice < product.price
      ? product.discountedPrice
      : product.price;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.shortDescription || product.description,
    sku: product.sku,
    image: product.images.map((i) => i.url),
    brand: {
      "@type": "Brand",
      name: STORE_NAME,
    },
    offers: {
      "@type": "Offer",
      url: `${SITE_URL}/products/${product.slug}`,
      priceCurrency: "PKR",
      price: effectivePrice,
      availability:
        product.totalStock > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
    },
    ...(product.ratingCount > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: product.ratingAvg,
            reviewCount: product.ratingCount,
          },
        }
      : {}),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ProductDetailClient
        product={product}
        relatedProducts={related}
        initialReviews={reviews}
      />
    </>
  );
}
