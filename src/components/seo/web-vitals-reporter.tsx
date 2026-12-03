"use client";

import { useReportWebVitals } from "next/web-vitals";

type ReportedMetric = {
  name: string;
  id: string;
  value: number;
  delta: number;
  rating?: string;
  navigationType?: string;
};

const allowed = new Set(["LCP", "INP", "CLS", "FCP", "TTFB"]);

function report(metric: ReportedMetric) {
  // Dev metrics (HMR reloads, no client IP) would hit the shared rate-limit bucket and pollute field data.
  if (process.env.NODE_ENV !== "production") return;
  if (!allowed.has(metric.name) || typeof window === "undefined" || typeof navigator === "undefined") return;
  const pathname = window.location.pathname;
  // Never collect administration, authentication, API or customer-specific routes.
  if (pathname.startsWith("/admin") || pathname.startsWith("/api") || pathname.startsWith("/auth")) return;

  const width = window.innerWidth;
  const device = width < 768 ? "mobile" : width < 1024 ? "tablet" : "desktop";
  const payload = {
    name: metric.name,
    id: metric.id,
    value: metric.value,
    delta: metric.delta,
    rating: metric.rating,
    navigationType: metric.navigationType ?? "unknown",
    pathname: pathname.slice(0, 300),
    device,
  };
  const body = new Blob([JSON.stringify(payload)], { type: "application/json" });
  if (!navigator.sendBeacon("/api/metrics/web-vitals", body)) {
    void fetch("/api/metrics/web-vitals", {
      method: "POST",
      body: JSON.stringify(payload),
      headers: { "content-type": "application/json" },
      keepalive: true,
      credentials: "same-origin",
    }).catch(() => undefined);
  }
}

export function WebVitalsReporter() {
  useReportWebVitals(report);
  return null;
}
