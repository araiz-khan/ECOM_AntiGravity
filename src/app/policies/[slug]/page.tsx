import { notFound } from "next/navigation";
import { STORE_NAME } from "@/lib/constants";

const POLICIES: Record<string, { title: string; sections: Array<{ heading: string; body: string }> }> = {
  shipping: {
    title: "Shipping & Cash on Delivery Policy",
    sections: [
      {
        heading: "Nationwide Cash on Delivery (COD)",
        body: `${STORE_NAME} delivers across Pakistan via TCS, Leopards Courier, M&P, and Trax. Orders placed before 3:00 PM PKT are typically dispatched the same or next business day.`,
      },
      {
        heading: "Delivery Timelines & Charges",
        body: "Major cities (Lahore, Karachi, Islamabad, Rawalpindi) normally receive parcels within 1–3 business days. Other cities and regions receive deliveries within 2–5 business days. Shipping charges are calculated dynamically by city at checkout, with free shipping automatically applied above the store threshold.",
      },
    ],
  },
  returns: {
    title: "Returns & Exchange Policy",
    sections: [
      {
        heading: "7-Day Easy Exchange",
        body: "Unworn items in original packaging with intact tags may be exchanged within 7 days of delivery. Contact our customer care team with your Order Number to arrange a pickup or exchange.",
      },
      {
        heading: "Damaged or Incorrect Items",
        body: "If you receive a defective or incorrect item, replacement shipping is covered completely by us.",
      },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    sections: [
      {
        heading: "Data We Collect",
        body: "We collect only the contact and delivery details required to fulfill your order, provide courier tracking updates, and support your account.",
      },
      {
        heading: "Analytics & Conversion Tracking",
        body: "With your consent, hashed event identifiers may be shared securely with Meta Conversions API to measure advertising effectiveness without exposing raw sensitive secrets.",
      },
    ],
  },
  terms: {
    title: "Terms of Service",
    sections: [
      {
        heading: "Orders & Pricing",
        body: "All product prices are listed in Pakistani Rupees (PKR). Order totals, promotional codes, and inventory availability are validated on our servers at the time of order confirmation.",
      },
      {
        heading: "Order Cancellations",
        body: "Orders in Pending or Confirmed status may be requested for cancellation prior to courier dispatch.",
      },
    ],
  },
};

export default async function PolicyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const policy = POLICIES[slug];
  if (!policy) notFound();

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <h1 className="font-serif-display text-3xl font-semibold text-zinc-900">
        {policy.title}
      </h1>
      <div className="mt-8 space-y-6 rounded-2xl border border-zinc-200 bg-white p-8">
        {policy.sections.map((sec) => (
          <section key={sec.heading}>
            <h2 className="text-base font-semibold text-zinc-900">{sec.heading}</h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600">{sec.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
