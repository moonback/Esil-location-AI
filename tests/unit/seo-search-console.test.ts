import { describe, expect, it } from "vitest";
import { analyzeSearchConsole, gscPeriods, parseSearchAnalytics, type GscPageRow, type GscQueryRow } from "@/lib/seo/search-console";

const page = (url: string, impressions: number, clicks: number, position: number): GscPageRow => ({ page: url, impressions, clicks, ctr: impressions ? clicks / impressions : 0, position });
const query = (q: string, url: string, impressions: number, clicks: number, position: number): GscQueryRow => ({ ...page(url, impressions, clicks, position), query: q });

describe("gscPeriods", () => {
  it("returns two adjacent 28-day windows of complete data", () => {
    const { current, previous } = gscPeriods(new Date("2026-12-01T10:00:00Z"));
    expect(current).toEqual({ start: "2026-11-01", end: "2026-11-28" });
    expect(previous).toEqual({ start: "2026-10-04", end: "2026-10-31" });
  });
});

describe("parseSearchAnalytics", () => {
  it("maps API rows to daily rows", () => {
    const rows = parseSearchAnalytics({ rows: [{ keys: ["2026-11-20", "https://x.test/p", "location chaise", "MOBILE"], clicks: 3, impressions: 40, ctr: 0.075, position: 6.2 }] });
    expect(rows).toEqual([{ date: "2026-11-20", page: "https://x.test/p", query: "location chaise", device: "MOBILE", clicks: 3, impressions: 40, ctr: 0.075, position: 6.2 }]);
  });

  it("treats a response without rows as empty and rejects malformed ones", () => {
    expect(parseSearchAnalytics({})).toEqual([]);
    expect(() => parseSearchAnalytics({ rows: [{ keys: ["only-one"], clicks: 1 }] })).toThrow();
  });

  it("skips unknown devices instead of storing them", () => {
    expect(parseSearchAnalytics({ rows: [{ keys: ["2026-11-20", "/p", "q", "TV"], clicks: 0, impressions: 1, ctr: 0, position: 1 }] })).toEqual([]);
  });
});

describe("analyzeSearchConsole", () => {
  const result = analyzeSearchConsole({
    pages: [
      page("/a", 500, 2, 4), // visible, low CTR
      page("/b", 30, 1, 15), // dropped from 200
      page("/c", 300, 30, 8), // grew from 100
    ],
    previousPages: [page("/a", 480, 3, 5), page("/b", 200, 5, 9), page("/c", 100, 5, 12)],
    queries: [
      query("location table ronde mariage", "/a", 40, 0, 14), // page 2 + long tail
      query("location barnum", "/b", 15, 0, 35), // unanswered
      query("location chaise", "/a", 60, 1, 6), // cannibalised
      query("location chaise", "/c", 50, 2, 7),
    ],
  });

  it("flags visible pages with a low CTR", () => {
    expect(result.lowCtrPages.map((p) => p.page)).toEqual(["/a"]);
  });

  it("flags second-page, unanswered and long-tail queries", () => {
    expect(result.secondPageQueries.map((q) => q.query)).toEqual(["location table ronde mariage"]);
    expect(result.unansweredQueries.map((q) => q.query)).toEqual(["location barnum"]);
    expect(result.longTailQueries.map((q) => q.query)).toEqual(["location table ronde mariage"]);
  });

  it("detects losing and gaining pages against the previous period", () => {
    expect(result.losingPages.map((p) => p.page)).toEqual(["/b"]);
    expect(result.gainingPages.map((p) => p.page)).toEqual(["/c"]);
  });

  it("detects two pages sharing one query", () => {
    expect(result.cannibalisedQueries).toHaveLength(1);
    expect(result.cannibalisedQueries[0].pages.map((p) => p.page)).toEqual(["/a", "/c"]);
  });

  it("weights the average position by impressions", () => {
    expect(result.totals.current.impressions).toBe(830);
    expect(result.totals.current.position).toBeCloseTo((500 * 4 + 30 * 15 + 300 * 8) / 830);
  });
});
