import type { WebVitalName, WebVitalRating } from "@/types/web-vitals";

export function percentile(values: number[], fraction: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.max(0, Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1));
  return sorted[index];
}

export function webVitalRating(name: WebVitalName, value: number): WebVitalRating {
  if (name === "LCP") return value <= 2500 ? "good" : value <= 4000 ? "needs-improvement" : "poor";
  if (name === "INP") return value <= 200 ? "good" : value <= 500 ? "needs-improvement" : "poor";
  if (name === "CLS") return value <= 0.1 ? "good" : value <= 0.25 ? "needs-improvement" : "poor";
  if (name === "FCP") return value <= 1800 ? "good" : value <= 3000 ? "needs-improvement" : "poor";
  return value <= 800 ? "good" : value <= 1800 ? "needs-improvement" : "poor";
}

export const WEB_VITAL_LABELS: Record<WebVitalName, string> = {
  LCP: "LCP",
  INP: "INP",
  CLS: "CLS",
  FCP: "FCP",
  TTFB: "TTFB",
};

export const WEB_VITAL_TARGETS: Record<WebVitalName, string> = {
  LCP: "≤ 2,5 s",
  INP: "≤ 200 ms",
  CLS: "≤ 0,1",
  FCP: "≤ 1,8 s",
  TTFB: "≤ 800 ms",
};
