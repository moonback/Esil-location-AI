import { describe, expect, it } from "vitest";
import { percentile, webVitalRating } from "@/lib/seo/web-vitals-core";

describe("Core Web Vitals helpers", () => {
  it("calculates nearest-rank percentiles without mutating input", () => {
    const values = [400, 100, 300, 200];
    expect(percentile(values, 0.75)).toBe(300);
    expect(values).toEqual([400, 100, 300, 200]);
  });

  it("returns null when no measurements exist", () => {
    expect(percentile([], 0.75)).toBeNull();
  });

  it("uses Google's good thresholds for the Core Web Vitals", () => {
    expect(webVitalRating("LCP", 2500)).toBe("good");
    expect(webVitalRating("INP", 200)).toBe("good");
    expect(webVitalRating("CLS", 0.1)).toBe("good");
    expect(webVitalRating("LCP", 4001)).toBe("poor");
    expect(webVitalRating("INP", 501)).toBe("poor");
    expect(webVitalRating("CLS", 0.251)).toBe("poor");
  });
});
