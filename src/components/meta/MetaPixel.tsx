"use client";

import { useEffect } from "react";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { generateMetaEventId, type MetaStandardEventName } from "@/lib/meta/client-events";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
  }
}

export function hasTrackingConsent(): boolean {
  if (typeof window === "undefined") return false;
  const saved = window.localStorage.getItem("khaas_tracking_consent");
  return saved !== "denied";
}

export function trackMetaEvent(
  eventName: MetaStandardEventName,
  customData?: Record<string, unknown>,
  providedEventId?: string
) {
  if (typeof window === "undefined" || !hasTrackingConsent()) return;
  const eventId = providedEventId || generateMetaEventId(eventName.toLowerCase());

  if (typeof window.fbq === "function") {
    window.fbq("track", eventName, customData || {}, { eventID: eventId });
  }

  // Purchase CAPI event is dispatched strictly from the server after order creation
  if (eventName !== "Purchase") {
    fetch("/api/meta/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventName,
        eventId,
        eventSourceUrl: window.location.href,
        customData,
      }),
      keepalive: true,
    }).catch(() => {});
  }

  return eventId;
}

export function MetaPixel({ pixelId }: { pixelId?: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!pixelId || !hasTrackingConsent()) return;
    trackMetaEvent("PageView");
  }, [pixelId, pathname, searchParams]);

  if (!pixelId) return null;

  return (
    <Script id="meta-pixel-base" strategy="afterInteractive">
      {`
        !function(f,b,e,v,n,t,s)
        {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
        n.callMethod.apply(n,arguments):n.queue.push(arguments)};
        if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
        n.queue=[];t=b.createElement(e);t.async=!0;
        t.src=v;s=b.getElementsByTagName(e)[0];
        s.parentNode.insertBefore(t,s)}(window, document,'script',
        'https://connect.facebook.net/en_US/fbevents.js');
        fbq('init', '${pixelId}');
      `}
    </Script>
  );
}
