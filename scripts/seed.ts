/**
 * Development Seed Script
 * Populates Firestore with realistic categories, products, banners, coupons, and settings.
 * Run with: npm run seed
 */
import { getAdminDb, isFirebaseAdminConfigured } from "../src/lib/firebase/admin";
import { DEFAULT_GENERAL_SETTINGS, DEFAULT_SHIPPING_SETTINGS } from "../src/lib/constants";

async function main() {
  if (!isFirebaseAdminConfigured()) {
    console.error(
      "Firebase Admin SDK is not configured. Please create .env.local from .env.example first."
    );
    process.exit(1);
  }

  const db = getAdminDb();
  const now = new Date().toISOString();

  await db.collection("settings").doc("general").set(DEFAULT_GENERAL_SETTINGS, { merge: true });
  await db.collection("settings").doc("shipping").set(DEFAULT_SHIPPING_SETTINGS, { merge: true });

  const categories = [
    {
      id: "cat_apparel",
      name: "Tailored Apparel",
      slug: "tailored-apparel",
      description: "Breathable cotton-linen shirts, kurtas, and relaxed overshirts.",
      sortOrder: 1,
      isActive: true,
      image: {
        url: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=900&q=80",
        publicId: "seed_cat_apparel",
      },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "cat_leather",
      name: "Leather Goods",
      slug: "leather-goods",
      description: "Full-grain vegetable-tanned totes, briefcases, and wallets.",
      sortOrder: 2,
      isActive: true,
      image: {
        url: "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=900&q=80",
        publicId: "seed_cat_leather",
      },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "cat_footwear",
      name: "Artisanal Footwear",
      slug: "artisanal-footwear",
      description: "Hand-lasted Peshawari chappals and suede loafers.",
      sortOrder: 3,
      isActive: true,
      image: {
        url: "https://images.unsplash.com/photo-1614252369475-531eba835eb1?auto=format&fit=crop&w=900&q=80",
        publicId: "seed_cat_footwear",
      },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "cat_fragrance",
      name: "Atelier Scents",
      slug: "atelier-scents",
      description: "Small-batch Eau de Parfum crafted with cedar, oud, and bergamot.",
      sortOrder: 4,
      isActive: true,
      image: {
        url: "https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=900&q=80",
        publicId: "seed_cat_fragrance",
      },
      createdAt: now,
      updatedAt: now,
    },
  ];

  for (const cat of categories) {
    await db.collection("categories").doc(cat.id).set(cat, { merge: true });
  }

  const products = [
    {
      id: "prod_linen_kurta",
      title: "Zaytoon Cotton-Linen Kurta",
      slug: "zaytoon-cotton-linen-kurta",
      shortDescription: "Relaxed Mandarin-collar kurta woven from breathable Pakistani cotton-linen.",
      description:
        "Cut in a clean contemporary silhouette with concealed placket buttons, side slits, and pre-washed softness ideal for warm weather.",
      categoryId: "cat_apparel",
      categoryName: "Tailored Apparel",
      price: 5800,
      discountedPrice: 4950,
      sku: "KA-KUR-101",
      variants: [
        { id: "v_s_olive", sku: "KA-KUR-101-S", size: "S", color: "Olive", colorHex: "#4B5320", stock: 14 },
        { id: "v_m_olive", sku: "KA-KUR-101-M", size: "M", color: "Olive", colorHex: "#4B5320", stock: 18 },
        { id: "v_l_sand", sku: "KA-KUR-101-L", size: "L", color: "Sand", colorHex: "#D6C6B2", stock: 12 },
      ],
      totalStock: 44,
      lowStockThreshold: 5,
      images: [
        {
          url: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=1000&q=80",
          publicId: "seed_kurta_1",
          isPrimary: true,
        },
      ],
      tags: ["kurta", "linen", "menswear"],
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: true,
      status: "active",
      ratingAvg: 4.8,
      ratingCount: 12,
      salesCount: 38,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "prod_leather_tote",
      title: "Lahore Structured Leather Tote",
      slug: "lahore-structured-leather-tote",
      shortDescription: "Full-grain vegetable-tanned leather work tote fitting up to a 15-inch laptop.",
      description:
        "Hand-stitched in Lahore using full-grain cowhide with solid brass hardware, interior zip pocket, and reinforced shoulder straps.",
      categoryId: "cat_leather",
      categoryName: "Leather Goods",
      price: 14500,
      discountedPrice: null,
      sku: "KA-BAG-204",
      variants: [
        { id: "v_os_espresso", sku: "KA-BAG-204-ESP", size: "One Size", color: "Espresso", colorHex: "#3E2723", stock: 9 },
        { id: "v_os_black", sku: "KA-BAG-204-BLK", size: "One Size", color: "Obsidian", colorHex: "#18181B", stock: 7 },
      ],
      totalStock: 16,
      lowStockThreshold: 4,
      images: [
        {
          url: "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=1000&q=80",
          publicId: "seed_tote_1",
          isPrimary: true,
        },
      ],
      tags: ["leather", "tote", "workbag"],
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: false,
      status: "active",
      ratingAvg: 4.9,
      ratingCount: 9,
      salesCount: 24,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "prod_suede_loafer",
      title: "Margalla Suede Penny Loafer",
      slug: "margalla-suede-penny-loafer",
      shortDescription: "Unlined Italian-style suede loafers with cushioned leather footbed.",
      description:
        "Blake-stitched flexible leather sole crafted for all-day urban comfort from office meetings to evening dinners.",
      categoryId: "cat_footwear",
      categoryName: "Artisanal Footwear",
      price: 11200,
      discountedPrice: 9800,
      sku: "KA-SHOE-309",
      variants: [
        { id: "v_41_tobacco", sku: "KA-SHOE-309-41", size: "41", color: "Tobacco", colorHex: "#8B5A2B", stock: 6 },
        { id: "v_42_tobacco", sku: "KA-SHOE-309-42", size: "42", color: "Tobacco", colorHex: "#8B5A2B", stock: 10 },
        { id: "v_43_tobacco", sku: "KA-SHOE-309-43", size: "43", color: "Tobacco", colorHex: "#8B5A2B", stock: 8 },
      ],
      totalStock: 24,
      lowStockThreshold: 5,
      images: [
        {
          url: "https://images.unsplash.com/photo-1614252369475-531eba835eb1?auto=format&fit=crop&w=1000&q=80",
          publicId: "seed_loafer_1",
          isPrimary: true,
        },
      ],
      tags: ["footwear", "loafers", "suede"],
      isFeatured: true,
      isBestSeller: false,
      isNewArrival: true,
      status: "active",
      ratingAvg: 4.7,
      ratingCount: 6,
      salesCount: 15,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "prod_cedar_edp",
      title: "No. 04 Cedar & White Oud EDP (100ml)",
      slug: "no-04-cedar-white-oud-edp",
      shortDescription: "Long-lasting Eau de Parfum balancing crisp bergamot, Himalayan cedar, and amber.",
      description:
        "22% fragrance oil concentration macerated for 6 weeks for a warm, refined projection lasting 8–10 hours.",
      categoryId: "cat_fragrance",
      categoryName: "Atelier Scents",
      price: 6500,
      discountedPrice: null,
      sku: "KA-SCNT-401",
      variants: [
        { id: "v_100ml", sku: "KA-SCNT-401-100", size: "100ml", color: "Amber Glass", colorHex: "#78350F", stock: 25 },
      ],
      totalStock: 25,
      lowStockThreshold: 5,
      images: [
        {
          url: "https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=1000&q=80",
          publicId: "seed_scent_1",
          isPrimary: true,
        },
      ],
      tags: ["perfume", "oud", "fragrance"],
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: true,
      status: "active",
      ratingAvg: 4.9,
      ratingCount: 19,
      salesCount: 41,
      createdAt: now,
      updatedAt: now,
    },
  ];

  for (const prod of products) {
    await db.collection("products").doc(prod.id).set(prod, { merge: true });
    for (const v of prod.variants) {
      await db
        .collection("inventory")
        .doc(`${prod.id}_${v.id}`)
        .set(
          {
            id: `${prod.id}_${v.id}`,
            productId: prod.id,
            variantId: v.id,
            productTitle: prod.title,
            sku: v.sku,
            size: v.size,
            color: v.color,
            stock: v.stock,
            reserved: 0,
            lowStockThreshold: prod.lowStockThreshold,
            updatedAt: now,
          },
          { merge: true }
        );
    }
  }

  await db.collection("coupons").doc("coupon_welcome10").set(
    {
      id: "coupon_welcome10",
      code: "WELCOME10",
      description: "10% off orders above Rs. 3,000",
      type: "percentage",
      value: 10,
      minOrderAmount: 3000,
      maxDiscount: 2000,
      usageLimit: 500,
      usedCount: 0,
      expiresAt: null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    { merge: true }
  );

  await db.collection("banners").doc("banner_hero_main").set(
    {
      id: "banner_hero_main",
      title: "The Modern Craft Edit",
      subtitle:
        "Breathable cotton-linen silhouettes, full-grain Lahore leather, and artisanal essentials delivered across Pakistan.",
      badgeText: "Seasonal Collection 2026",
      ctaText: "Explore Collection",
      ctaLink: "/shop",
      imageUrl:
        "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1800&q=80",
      publicId: "seed_banner_hero",
      placement: "hero",
      sortOrder: 1,
      isActive: true,
      createdAt: now,
    },
    { merge: true }
  );

  console.log("Seed completed successfully.");
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
