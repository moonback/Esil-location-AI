/**
 * Google Search Console: pure helpers (periods, API response parsing, opportunity rules).
 * Every figure comes from the API; nothing here estimates search volume or rankings.
 * Server sync lives in search-console-sync.ts.
 */
import { z } from "zod";

/** Search Console data is final ≈ 3 days after the fact: complete days only. */
export const GSC_DATA_DELAY_DAYS = 3;
/** Each comparison window (current vs previous) covers 28 complete days. */
export const GSC_WINDOW_DAYS = 28;

const isoDay = (date: Date) => date.toISOString().slice(0, 10);
const addDays = (date: Date, days: number) => new Date(date.getTime() + days * 86_400_000);

export type GscPeriod = { start: string; end: string };

/** Current and previous 28-day windows of complete data, relative to `today` (UTC). */
export function gscPeriods(today = new Date()): { current: GscPeriod; previous: GscPeriod } {
  const end = addDays(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())), -GSC_DATA_DELAY_DAYS);
  const start = addDays(end, -(GSC_WINDOW_DAYS - 1));
  return {
    current: { start: isoDay(start), end: isoDay(end) },
    previous: { start: isoDay(addDays(start, -GSC_WINDOW_DAYS)), end: isoDay(addDays(start, -1)) },
  };
}

const apiResponseSchema = z.object({
  rows: z.array(z.object({
    keys: z.array(z.string()).length(4),
    clicks: z.number().min(0),
    impressions: z.number().min(0),
    ctr: z.number().min(0).max(1),
    position: z.number().min(0),
  })).default([]),
});

export type GscDailyRow = { date: string; page: string; query: string; device: "DESKTOP" | "MOBILE" | "TABLET"; clicks: number; impressions: number; ctr: number; position: number };

/** Rows of a searchAnalytics.query response with dimensions [date, page, query, device]. Throws on an unexpected shape. */
export function parseSearchAnalytics(json: unknown): GscDailyRow[] {
  return apiResponseSchema.parse(json).rows.flatMap((row) => {
    const [date, page, query, device] = row.keys;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !["DESKTOP", "MOBILE", "TABLET"].includes(device)) return [];
    return [{ date, page: page.slice(0, 2048), query: query.slice(0, 1000), device: device as GscDailyRow["device"], clicks: Math.round(row.clicks), impressions: Math.round(row.impressions), ctr: row.ctr, position: row.position }];
  });
}

export type GscMetrics = { clicks: number; impressions: number; ctr: number; position: number };
export type GscPageRow = GscMetrics & { page: string };
export type GscQueryRow = GscMetrics & { query: string; page: string };

export type GscOpportunities = {
  /** Visible (top 10) with many impressions but few clicks: rewrite title / description. */
  lowCtrPages: GscPageRow[];
  /** Average position 11–20: content or internal links can push them to page one. */
  secondPageQueries: GscQueryRow[];
  losingPages: (GscPageRow & { previousImpressions: number })[];
  gainingPages: (GscPageRow & { previousImpressions: number })[];
  /** Impressions but position > 20: no page really answers the query. */
  unansweredQueries: GscQueryRow[];
  /** 4+ word queries already bringing impressions. */
  longTailQueries: GscQueryRow[];
  /** Queries where two or more pages each take ≥ 20 % of impressions. */
  cannibalisedQueries: { query: string; pages: GscQueryRow[] }[];
  totals: { current: GscMetrics; previous: GscMetrics };
};

/** Thresholds of the opportunity rules, shown in the admin so every flag is explainable. */
export const GSC_RULES = {
  lowCtr: { minImpressions: 100, maxPosition: 10, maxCtr: 0.02 },
  secondPage: { minImpressions: 20, minPosition: 10.5, maxPosition: 20.5 },
  trend: { minImpressions: 50, ratio: 0.3 },
  unanswered: { minImpressions: 10, minPosition: 20.5 },
  longTail: { minImpressions: 5, minWords: 4 },
  cannibalisation: { minImpressions: 20, minShare: 0.2 },
  limit: 20,
} as const;

function totalsOf(rows: GscMetrics[]): GscMetrics {
  const clicks = rows.reduce((t, r) => t + r.clicks, 0);
  const impressions = rows.reduce((t, r) => t + r.impressions, 0);
  const weighted = rows.reduce((t, r) => t + r.position * r.impressions, 0);
  return { clicks, impressions, ctr: impressions ? clicks / impressions : 0, position: impressions ? weighted / impressions : 0 };
}

const byImpressions = <T extends { impressions: number }>(a: T, b: T) => b.impressions - a.impressions;

export function analyzeSearchConsole(input: { pages: GscPageRow[]; previousPages: GscPageRow[]; queries: GscQueryRow[] }): GscOpportunities {
  const { lowCtr, secondPage, trend, unanswered, longTail, cannibalisation, limit } = GSC_RULES;
  const previous = new Map(input.previousPages.map((p) => [p.page, p.impressions]));

  // One row per query (all pages together) for query-level rules; the best-ranked page is kept as the target.
  const queryGroups = new Map<string, GscQueryRow[]>();
  for (const row of input.queries) queryGroups.set(row.query, [...(queryGroups.get(row.query) ?? []), row]);
  const perQuery: GscQueryRow[] = [...queryGroups.entries()].map(([query, rows]) => ({
    ...totalsOf(rows),
    query,
    page: [...rows].sort((a, b) => a.position - b.position)[0].page,
  }));

  const withTrend = input.pages.map((p) => ({ ...p, previousImpressions: previous.get(p.page) ?? 0 }));
  return {
    lowCtrPages: input.pages.filter((p) => p.impressions >= lowCtr.minImpressions && p.position <= lowCtr.maxPosition && p.ctr < lowCtr.maxCtr).sort(byImpressions).slice(0, limit),
    secondPageQueries: perQuery.filter((q) => q.impressions >= secondPage.minImpressions && q.position >= secondPage.minPosition && q.position < secondPage.maxPosition).sort(byImpressions).slice(0, limit),
    losingPages: withTrend.filter((p) => p.previousImpressions >= trend.minImpressions && p.impressions < p.previousImpressions * (1 - trend.ratio)).sort((a, b) => (b.previousImpressions - b.impressions) - (a.previousImpressions - a.impressions)).slice(0, limit),
    gainingPages: withTrend.filter((p) => p.impressions >= trend.minImpressions && p.impressions > p.previousImpressions * (1 + trend.ratio)).sort((a, b) => (b.impressions - b.previousImpressions) - (a.impressions - a.previousImpressions)).slice(0, limit),
    unansweredQueries: perQuery.filter((q) => q.impressions >= unanswered.minImpressions && q.position >= unanswered.minPosition).sort(byImpressions).slice(0, limit),
    longTailQueries: perQuery.filter((q) => q.impressions >= longTail.minImpressions && q.query.trim().split(/\s+/).length >= longTail.minWords).sort(byImpressions).slice(0, limit),
    cannibalisedQueries: [...queryGroups.entries()].flatMap(([query, rows]) => {
      const total = rows.reduce((t, r) => t + r.impressions, 0);
      const competing = rows.filter((r) => total >= cannibalisation.minImpressions && r.impressions / total >= cannibalisation.minShare);
      return competing.length >= 2 ? [{ query, pages: competing.sort(byImpressions) }] : [];
    }).slice(0, limit),
    totals: { current: totalsOf(input.pages), previous: totalsOf(input.previousPages) },
  };
}
