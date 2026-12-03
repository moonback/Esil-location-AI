import "server-only";

import { createClient } from "@/lib/supabase/server";
import { percentile, webVitalRating } from "@/lib/seo/web-vitals-core";
import type { WebVitalName, WebVitalRating, WebVitalsDatabase } from "@/types/web-vitals";
import type { SupabaseClient } from "@supabase/supabase-js";

const names: WebVitalName[] = ["LCP", "INP", "CLS", "FCP", "TTFB"];

export type WebVitalSummary = {
  name: WebVitalName;
  p75: number | null;
  mobileP75: number | null;
  samples: number;
  mobileSamples: number;
  rating: WebVitalRating | null;
};

export async function getWebVitalsSummary() {
  const db = await createClient() as unknown as SupabaseClient<WebVitalsDatabase>;
  const since = new Date(Date.now() - 28 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await db.from("seo_web_vitals")
    .select("metric_name, metric_value, pathname, device, created_at")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(5_000);

  if (error) return { available: false, sampleCount: 0, metrics: [] as WebVitalSummary[], pages: [] as { pathname: string; samples: number; lcpP75: number | null; mobileLcpP75: number | null; mobileSamples: number }[] };

  const rows = data ?? [];
  const metrics = names.map((name) => {
    const values = rows.filter((row) => row.metric_name === name).map((row) => Number(row.metric_value));
    const mobileValues = rows.filter((row) => row.metric_name === name && row.device === "mobile").map((row) => Number(row.metric_value));
    const p75 = percentile(values, 0.75);
    const mobileP75 = percentile(mobileValues, 0.75);
    const assessedValue = mobileP75 ?? p75;
    return { name, p75, mobileP75, samples: values.length, mobileSamples: mobileValues.length, rating: assessedValue === null ? null : webVitalRating(name, assessedValue) };
  });

  const pagePaths = [...new Set(rows.map((row) => row.pathname))];
  const pages = pagePaths.map((pathname) => {
    const lcpRows = rows.filter((row) => row.pathname === pathname && row.metric_name === "LCP");
    const lcp = lcpRows.map((row) => Number(row.metric_value));
    const mobileLcp = lcpRows.filter((row) => row.device === "mobile").map((row) => Number(row.metric_value));
    return { pathname, samples: lcp.length, lcpP75: percentile(lcp, 0.75), mobileLcpP75: percentile(mobileLcp, 0.75), mobileSamples: mobileLcp.length };
  }).filter((page) => page.samples > 0).sort((a, b) => b.samples - a.samples).slice(0, 8);

  return { available: true, sampleCount: rows.length, metrics, pages };
}
