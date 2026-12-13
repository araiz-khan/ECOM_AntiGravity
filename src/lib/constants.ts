import type { GeneralSettings, ShippingSettings } from "@/types";

export const STORE_NAME = process.env.NEXT_PUBLIC_STORE_NAME || "Khaas Atelier";
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const PAKISTANI_CITIES = [
  "Karachi",
  "Lahore",
  "Islamabad",
  "Rawalpindi",
  "Faisalabad",
  "Multan",
  "Peshawar",
  "Quetta",
  "Sialkot",
  "Gujranwala",
  "Hyderabad",
  "Abbottabad",
  "Bahawalpur",
  "Sargodha",
  "Sukkur",
  "Mardan",
  "Wah Cantt",
  "Jhelum",
  "Gujrat",
  "Sahiwal",
  "Rahim Yar Khan",
  "Mirpur",
  "Muzaffarabad",
  "Other",
] as const;

export const DEFAULT_GENERAL_SETTINGS: GeneralSettings = {
  storeName: STORE_NAME,
  tagline: "Contemporary Craft & Everyday Essentials",
  supportEmail: "care@khaasatelier.pk",
  supportPhone: "+92 300 0000000",
  whatsappNumber: "+92 300 0000000",
  address: "Gulberg III, Lahore, Pakistan",
  currency: "PKR",
  currencySymbol: "Rs.",
  announcementText: "Complimentary nationwide delivery on orders over Rs. 5,000 — Cash on Delivery available across Pakistan",
  announcementActive: true,
};

export const DEFAULT_SHIPPING_SETTINGS: ShippingSettings = {
  defaultFee: 250,
  freeShippingThreshold: 5000,
  defaultCourier: "TCS",
  enabledCouriers: ["TCS", "Leopards", "M&P", "Trax"],
  cityRules: [
    { city: "Lahore", fee: 180, estimatedDays: "1-2 business days", codAvailable: true },
    { city: "Karachi", fee: 220, estimatedDays: "2-3 business days", codAvailable: true },
    { city: "Islamabad", fee: 200, estimatedDays: "1-2 business days", codAvailable: true },
    { city: "Rawalpindi", fee: 200, estimatedDays: "1-2 business days", codAvailable: true },
    { city: "Faisalabad", fee: 220, estimatedDays: "2-3 business days", codAvailable: true },
    { city: "Multan", fee: 250, estimatedDays: "2-4 business days", codAvailable: true },
    { city: "Peshawar", fee: 280, estimatedDays: "3-4 business days", codAvailable: true },
    { city: "Quetta", fee: 350, estimatedDays: "3-5 business days", codAvailable: true },
  ],
};

export function formatPKR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rs. ${safe.toLocaleString("en-PK")}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function isValidPakistaniPhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s\-()]/g, "");
  return /^(\+92|92|0)?3[0-9]{9}$/.test(cleaned) || /^(\+92|0)[1-9][0-9]{7,10}$/.test(cleaned);
}
