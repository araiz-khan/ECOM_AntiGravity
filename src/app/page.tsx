import Link from "next/link";
import Image from "next/image";
import { ArrowRight, PackageCheck, RefreshCw, ShieldCheck, Truck } from "lucide-react";
import { ProductCard } from "@/components/storefront/ProductCard";
import { NewsletterBox } from "@/components/storefront/NewsletterBox";
import { getOptimizedImageUrl } from "@/lib/cloudinary";
import { formatPKR } from "@/lib/constants";
import {
  getActiveBanners,
  getActiveCategories,
  getActiveProducts,
  getPublicSettings,
} from "@/lib/server/catalog";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [banners, categories, products, settings] = await Promise.all([
    getActiveBanners(),
    getActiveCategories(),
    getActiveProducts(60),
    getPublicSettings(),
  ]);

  const heroBanners = banners.filter((b) => b.placement === "hero");
  const promoBanners = banners.filter((b) => b.placement === "promo");
  const primaryHero = heroBanners[0];

  const featuredProducts = products.filter((p) => p.isFeatured).slice(0, 4);
  const newArrivals = products.filter((p) => p.isNewArrival).slice(0, 4);
  const bestSellers = [...products]
    .filter((p) => p.isBestSeller || p.salesCount > 0)
    .sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0))
    .slice(0, 4);

  const fallbackProducts = products.slice(0, 4);

  return (
    <div>
      {!settings.firebaseConfigured && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-center text-xs text-amber-900">
          Setup notice: Connect your Firebase Admin credentials in <code>.env.local</code> and run{" "}
          <code>npm run seed</code> to populate live storefront products, categories, and banners.
        </div>
      )}

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-zinc-950 text-white">
        {primaryHero ? (
          <div className="relative min-h-[520px] sm:min-h-[600px] flex items-center">
            <Image
              src={getOptimizedImageUrl(primaryHero.imageUrl, { width: 1800, crop: "fill" })}
              alt={primaryHero.title}
              fill
              sizes="100vw"
              priority
              className="absolute inset-0 h-full w-full object-cover opacity-55"
            />
            <div className="relative z-10 mx-auto max-w-7xl w-full px-4 py-20 sm:px-6 lg:px-8">
              <div className="max-w-xl">
                {primaryHero.badgeText && (
                  <span className="inline-block rounded-full border border-white/30 bg-white/10 px-3.5 py-1 text-xs font-medium uppercase tracking-widest text-white backdrop-blur-sm">
                    {primaryHero.badgeText}
                  </span>
                )}
                <h1 className="mt-4 font-serif-display text-4xl font-semibold tracking-tight sm:text-6xl">
                  {primaryHero.title}
                </h1>
                <p className="mt-4 text-base text-zinc-200 sm:text-lg leading-relaxed">
                  {primaryHero.subtitle}
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Link
                    href={primaryHero.ctaLink || "/shop"}
                    className="inline-flex items-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-semibold text-zinc-950 hover:bg-zinc-200 transition-colors"
                  >
                    <span>{primaryHero.ctaText || "Explore Collection"}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/shop?filter=new"
                    className="inline-flex items-center rounded-lg border border-white/40 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
                  >
                    New Arrivals
                  </Link>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 sm:py-32 lg:px-8">
            <div className="max-w-2xl">
              <span className="inline-block rounded-full border border-zinc-700 px-3.5 py-1 text-xs font-medium uppercase tracking-widest text-zinc-300">
                Seasonal Edit • Pakistan
              </span>
              <h1 className="mt-5 font-serif-display text-4xl font-semibold tracking-tight sm:text-6xl">
                Tailored essentials crafted for everyday permanence.
              </h1>
              <p className="mt-5 text-base text-zinc-300 sm:text-lg leading-relaxed">
                Small-batch Pakistani textiles, structured leather carry, and modern silhouettes —
                delivered nationwide with Cash on Delivery.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/shop"
                  className="inline-flex items-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-semibold text-zinc-950 hover:bg-zinc-200 transition-colors"
                >
                  <span>Shop Collection</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/track-order"
                  className="inline-flex items-center rounded-lg border border-zinc-700 px-6 py-3 text-sm font-semibold text-white hover:bg-zinc-900 transition-colors"
                >
                  Track Order
                </Link>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Value Proposition Strip */}
      <section className="border-b border-zinc-200 bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-7 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div className="flex items-start gap-3">
            <Truck className="h-5 w-5 text-zinc-800 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-zinc-900">Nationwide COD</p>
              <p className="text-xs text-zinc-500">
                Free shipping over {formatPKR(settings.shipping.freeShippingThreshold)}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <PackageCheck className="h-5 w-5 text-zinc-800 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-zinc-900">Tracked Couriers</p>
              <p className="text-xs text-zinc-500">Dispatched via TCS, Leopards, M&P & Trax</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <RefreshCw className="h-5 w-5 text-zinc-800 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-zinc-900">7-Day Easy Exchange</p>
              <p className="text-xs text-zinc-500">Hassle-free size & fit replacement</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 text-zinc-800 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-zinc-900">Verified Craft</p>
              <p className="text-xs text-zinc-500">Inspected before every parcel leaves</p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Categories */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">Curated</p>
            <h2 className="mt-1 font-serif-display text-2xl font-semibold text-zinc-900 sm:text-3xl">
              Shop by Category
            </h2>
          </div>
          <Link
            href="/shop"
            className="inline-flex items-center gap-1 text-sm font-medium text-zinc-900 hover:underline"
          >
            View All <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {categories.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {categories
              .filter((c) => !c.parentId)
              .slice(0, 4)
              .map((cat) => (
                <Link
                  key={cat.id}
                  href={`/shop?category=${encodeURIComponent(cat.slug)}`}
                  className="group relative overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100 aspect-[4/5]"
                >
                  {cat.image?.url ? (
                    <Image
                      src={getOptimizedImageUrl(cat.image.url, { width: 640, crop: "fill" })}
                      alt={cat.name}
                      fill
                      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="h-full w-full bg-gradient-to-br from-zinc-200 to-zinc-300" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4 text-white">
                    <h3 className="text-lg font-semibold">{cat.name}</h3>
                    {cat.description && (
                      <p className="mt-0.5 text-xs text-zinc-200 line-clamp-1">{cat.description}</p>
                    )}
                  </div>
                </Link>
              ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
            No active categories found yet. Run the development seed script to populate them.
          </div>
        )}
      </section>

      {/* Featured Products */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
              Signature Pieces
            </p>
            <h2 className="mt-1 font-serif-display text-2xl font-semibold text-zinc-900 sm:text-3xl">
              Featured Collection
            </h2>
          </div>
          <Link
            href="/shop?filter=featured"
            className="inline-flex items-center gap-1 text-sm font-medium text-zinc-900 hover:underline"
          >
            Shop Featured <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {(featuredProducts.length > 0 ? featuredProducts : fallbackProducts).length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 sm:gap-6">
            {(featuredProducts.length > 0 ? featuredProducts : fallbackProducts).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-500">
            No active products published yet. Run the development seed script to populate the store.
          </div>
        )}
      </section>

      {/* Promotional Offer Banner */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {promoBanners[0] ? (
          <div className="relative overflow-hidden rounded-2xl bg-zinc-900 text-white">
            <Image
              src={getOptimizedImageUrl(promoBanners[0].imageUrl, { width: 1600, crop: "fill" })}
              alt={promoBanners[0].title}
              fill
              sizes="100vw"
              className="absolute inset-0 h-full w-full object-cover opacity-45"
            />
            <div className="relative z-10 px-6 py-16 sm:px-12 lg:py-20 max-w-2xl">
              {promoBanners[0].badgeText && (
                <span className="inline-block rounded-md bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider">
                  {promoBanners[0].badgeText}
                </span>
              )}
              <h2 className="mt-3 font-serif-display text-3xl font-semibold sm:text-4xl">
                {promoBanners[0].title}
              </h2>
              <p className="mt-3 text-sm sm:text-base text-zinc-200">{promoBanners[0].subtitle}</p>
              <Link
                href={promoBanners[0].ctaLink || "/shop"}
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-zinc-200"
              >
                <span>{promoBanners[0].ctaText || "Claim Offer"}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-zinc-200 bg-zinc-900 px-6 py-12 text-white sm:px-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div>
              <span className="text-xs font-semibold uppercase tracking-widest text-zinc-400">
                Complimentary Delivery
              </span>
              <h2 className="mt-2 font-serif-display text-2xl sm:text-3xl font-semibold">
                Free Nationwide Shipping above {formatPKR(settings.shipping.freeShippingThreshold)}
              </h2>
              <p className="mt-2 text-sm text-zinc-300">
                Pay securely at your doorstep via Cash on Delivery anywhere in Pakistan.
              </p>
            </div>
            <Link
              href="/shop"
              className="shrink-0 rounded-lg bg-white px-6 py-3 text-sm font-semibold text-zinc-950 hover:bg-zinc-200"
            >
              Shop Now
            </Link>
          </div>
        )}
      </section>

      {/* New Arrivals */}
      {newArrivals.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
                Just Landed
              </p>
              <h2 className="mt-1 font-serif-display text-2xl font-semibold text-zinc-900 sm:text-3xl">
                New Arrivals
              </h2>
            </div>
            <Link
              href="/shop?filter=new"
              className="inline-flex items-center gap-1 text-sm font-medium text-zinc-900 hover:underline"
            >
              View New <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 sm:gap-6">
            {newArrivals.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Best Sellers */}
      {bestSellers.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
                Most Loved
              </p>
              <h2 className="mt-1 font-serif-display text-2xl font-semibold text-zinc-900 sm:text-3xl">
                Best Sellers
              </h2>
            </div>
            <Link
              href="/shop?filter=bestseller"
              className="inline-flex items-center gap-1 text-sm font-medium text-zinc-900 hover:underline"
            >
              View Best Sellers <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 sm:gap-6">
            {bestSellers.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Customer Testimonials */}
      <section className="border-t border-zinc-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
              Client Notes
            </p>
            <h2 className="mt-1 font-serif-display text-2xl font-semibold text-zinc-900 sm:text-3xl">
              Trusted Across Pakistan
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                quote:
                  "The cotton-linen weave holds its drape even in Karachi humidity, and the stitching quality rivals international labels.",
                author: "Zainab M.",
                city: "Karachi",
              },
              {
                quote:
                  "Ordered on Tuesday afternoon and received my TCS parcel in Islamabad by Thursday morning. Sizing guide was spot-on.",
                author: "Hamza R.",
                city: "Islamabad",
              },
              {
                quote:
                  "Clean packaging, instant WhatsApp & SMS tracking updates, and seamless exchange when I sized up.",
                author: "Ayesha K.",
                city: "Lahore",
              },
            ].map((item) => (
              <blockquote
                key={item.author}
                className="rounded-xl border border-zinc-200 bg-[#FAF9F6] p-6 flex flex-col justify-between"
              >
                <p className="text-sm leading-relaxed text-zinc-700">&ldquo;{item.quote}&rdquo;</p>
                <footer className="mt-5 pt-4 border-t border-zinc-200/80 text-xs">
                  <span className="font-semibold text-zinc-900">{item.author}</span>
                  <span className="text-zinc-500"> — {item.city}</span>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      {/* Newsletter Section */}
      <section className="border-t border-zinc-200 bg-[#FAF9F6] py-16">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
            Stay Informed
          </p>
          <h2 className="mt-2 font-serif-display text-2xl font-semibold text-zinc-900 sm:text-3xl">
            Early access to limited drops & seasonal edits.
          </h2>
          <p className="mt-2 text-sm text-zinc-600">
            No spam — only curated releases, restock notices, and private subscriber promotions.
          </p>
          <NewsletterBox />
        </div>
      </section>
    </div>
  );
}
