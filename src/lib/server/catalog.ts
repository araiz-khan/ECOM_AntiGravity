import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { DEFAULT_GENERAL_SETTINGS, DEFAULT_SHIPPING_SETTINGS } from "@/lib/constants";
import type {
  Banner,
  Category,
  GeneralSettings,
  MetaPublicSettings,
  Product,
  Review,
  ShippingSettings,
} from "@/types";

export async function getPublicSettings(): Promise<{
  general: GeneralSettings;
  shipping: ShippingSettings;
  meta: MetaPublicSettings;
  firebaseConfigured: boolean;
}> {
  if (!isFirebaseAdminConfigured()) {
    return {
      general: DEFAULT_GENERAL_SETTINGS,
      shipping: DEFAULT_SHIPPING_SETTINGS,
      meta: {
        pixelId: process.env.NEXT_PUBLIC_META_PIXEL_ID || "",
        capiEnabled: Boolean(process.env.META_CONVERSIONS_API_TOKEN),
        catalogEnabled: true,
        testEventCode: process.env.META_TEST_EVENT_CODE || "",
      },
      firebaseConfigured: false,
    };
  }

  try {
    const db = getAdminDb();
    const [genSnap, shipSnap, metaSnap, metaPrivSnap] = await Promise.all([
      db.collection("settings").doc("general").get(),
      db.collection("settings").doc("shipping").get(),
      db.collection("settings").doc("meta").get(),
      db.collection("settingsPrivate").doc("meta").get(),
    ]);

    return {
      general: genSnap.exists
        ? ({
            ...DEFAULT_GENERAL_SETTINGS,
            ...genSnap.data(),
            currency: "PKR",
            currencySymbol: "Rs.",
          } as GeneralSettings)
        : DEFAULT_GENERAL_SETTINGS,
      shipping: shipSnap.exists
        ? ({ ...DEFAULT_SHIPPING_SETTINGS, ...shipSnap.data() } as ShippingSettings)
        : DEFAULT_SHIPPING_SETTINGS,
      meta: {
        pixelId:
          (metaSnap.exists ? metaSnap.data()?.pixelId : undefined) ||
          process.env.NEXT_PUBLIC_META_PIXEL_ID ||
          "",
        capiEnabled: Boolean(
          (metaSnap.exists && metaSnap.data()?.capiEnabled) ||
            process.env.META_CONVERSIONS_API_TOKEN
        ),
        catalogEnabled: metaSnap.exists ? metaSnap.data()?.catalogEnabled ?? true : true,
        testEventCode:
          (metaSnap.exists ? metaSnap.data()?.testEventCode : undefined) ||
          process.env.META_TEST_EVENT_CODE ||
          "",
        lastCatalogSyncAt: metaSnap.exists ? metaSnap.data()?.lastCatalogSyncAt : undefined,
        capiTokenConfigured: Boolean(
          (metaPrivSnap.exists && metaPrivSnap.data()?.capiAccessToken) ||
            process.env.META_CONVERSIONS_API_TOKEN
        ),
      },
      firebaseConfigured: true,
    };
  } catch {
    return {
      general: DEFAULT_GENERAL_SETTINGS,
      shipping: DEFAULT_SHIPPING_SETTINGS,
      meta: {
        pixelId: process.env.NEXT_PUBLIC_META_PIXEL_ID || "",
        capiEnabled: Boolean(process.env.META_CONVERSIONS_API_TOKEN),
        catalogEnabled: true,
      },
      firebaseConfigured: false,
    };
  }
}

export async function getActiveCategories(): Promise<Category[]> {
  if (!isFirebaseAdminConfigured()) return [];
  try {
    const db = getAdminDb();
    const snap = await db.collection("categories").orderBy("sortOrder", "asc").get();
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as Category))
      .filter((c) => c.isActive !== false);
  } catch {
    return [];
  }
}

export async function getActiveBanners(): Promise<Banner[]> {
  if (!isFirebaseAdminConfigured()) return [];
  try {
    const db = getAdminDb();
    const snap = await db.collection("banners").orderBy("sortOrder", "asc").get();
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as Banner))
      .filter((b) => b.isActive !== false);
  } catch {
    return [];
  }
}

export async function getActiveProducts(limitCount = 100): Promise<Product[]> {
  if (!isFirebaseAdminConfigured()) return [];
  try {
    const db = getAdminDb();
    const snap = await db
      .collection("products")
      .where("status", "==", "active")
      .orderBy("createdAt", "desc")
      .limit(limitCount)
      .get();
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product));
  } catch {
    // Fallback without composite index if index not yet deployed
    try {
      const db = getAdminDb();
      const snap = await db.collection("products").limit(limitCount).get();
      return snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as Product))
        .filter((p) => p.status === "active")
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch {
      return [];
    }
  }
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  if (!isFirebaseAdminConfigured()) return null;
  try {
    const db = getAdminDb();
    const snap = await db.collection("products").where("slug", "==", slug).limit(1).get();
    if (snap.empty) return null;
    const doc = snap.docs[0];
    return { id: doc.id, ...doc.data() } as Product;
  } catch {
    return null;
  }
}

export async function getProductReviews(productId: string): Promise<Review[]> {
  if (!isFirebaseAdminConfigured()) return [];
  try {
    const db = getAdminDb();
    const snap = await db
      .collection("reviews")
      .where("productId", "==", productId)
      .orderBy("createdAt", "desc")
      .limit(50)
      .get();
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Review));
  } catch {
    try {
      const db = getAdminDb();
      const snap = await db.collection("reviews").where("productId", "==", productId).get();
      return snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as Review))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch {
      return [];
    }
  }
}
