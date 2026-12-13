import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import { AppProviders } from "@/components/providers/AppProviders";
import { Navbar } from "@/components/storefront/Navbar";
import { Footer } from "@/components/storefront/Footer";
import { CartDrawer } from "@/components/storefront/CartDrawer";
import { MetaPixel } from "@/components/meta/MetaPixel";
import { getPublicSettings } from "@/lib/server/catalog";
import { SITE_URL, STORE_NAME } from "@/lib/constants";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${STORE_NAME} — Contemporary Craft & Lifestyle`,
    template: `%s | ${STORE_NAME}`,
  },
  description:
    "Modern Pakistani apparel, footwear, leather goods, and everyday essentials. Nationwide Cash on Delivery.",
  openGraph: {
    type: "website",
    siteName: STORE_NAME,
    title: `${STORE_NAME} — Contemporary Craft & Lifestyle`,
    description:
      "Modern Pakistani apparel, footwear, leather goods, and everyday essentials.",
  },
  alternates: {
    canonical: SITE_URL,
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await getPublicSettings();

  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col font-sans antialiased">
        <AppProviders
          generalSettings={settings.general}
          shippingSettings={settings.shipping}
        >
          <Suspense fallback={null}>
            <MetaPixel pixelId={settings.meta.pixelId} />
          </Suspense>
          <Navbar />
          <CartDrawer />
          <main className="flex-1">{children}</main>
          <Footer />
        </AppProviders>
      </body>
    </html>
  );
}
