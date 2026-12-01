import { describe, expect, it } from "vitest";
import {
  estimateTotalCents,
  eurosToCents,
  formatEuros,
  parseDate,
  quoteTotals,
  rentalDays,
} from "@/lib/pricing";

describe("rentalDays", () => {
  it("counts both ends", () => {
    expect(rentalDays("2026-12-05", "2026-12-05")).toBe(1);
    expect(rentalDays("2026-12-05", "2026-12-07")).toBe(3);
  });

  it("is not shifted by daylight saving time", () => {
    // France switches to winter time on 2026-10-25.
    expect(rentalDays("2026-10-24", "2026-10-26")).toBe(3);
  });

  it("rejects reversed, malformed and too long periods", () => {
    expect(rentalDays("2026-12-07", "2026-12-05")).toBeNull();
    expect(rentalDays("05/12/2026", "2026-12-07")).toBeNull();
    expect(rentalDays("2026-02-30", "2026-03-01")).toBeNull();
    expect(rentalDays("2026-01-01", "2027-01-02")).toBeNull(); // 367 days
  });
});

describe("parseDate", () => {
  it("parses as a local calendar date", () => {
    const d = parseDate("2026-12-01");
    expect(d?.getDate()).toBe(1);
    expect(d?.getMonth()).toBe(11);
  });
});

describe("estimateTotalCents", () => {
  it("multiplies quantity, daily price and days", () => {
    const lines = [
      { quantity: 10, dailyPriceCents: 350 },
      { quantity: 2, dailyPriceCents: 1200 },
    ];
    expect(estimateTotalCents(lines, 3)).toBe(10 * 350 * 3 + 2 * 1200 * 3);
    expect(estimateTotalCents([], 3)).toBe(0);
  });
});

describe("quoteTotals", () => {
  it("adds fees and subtracts the discount", () => {
    const totals = quoteTotals({
      lines: [
        { quantity: 4, unitPriceCents: 1500, days: 2 },
        { quantity: 1, unitPriceCents: 9900, days: 1 },
      ],
      deliveryFeeCents: 5000,
      extraFeesCents: 2000,
      discountCents: 1000,
    });
    expect(totals.subtotalCents).toBe(12000 + 9900);
    expect(totals.totalCents).toBe(21900 + 5000 + 2000 - 1000);
  });
});

describe("euro helpers", () => {
  it("converts typed amounts to cents without float drift", () => {
    expect(eurosToCents("12,50")).toBe(1250);
    expect(eurosToCents("0.1")).toBe(10);
    expect(eurosToCents("19.99")).toBe(1999);
    expect(eurosToCents("1 234,56")).toBe(123456);
    expect(eurosToCents("12,345")).toBeNull();
    expect(eurosToCents("-5")).toBeNull();
    expect(eurosToCents("abc")).toBeNull();
  });

  it("formats in French", () => {
    expect(formatEuros(123456).replace(/\s/g, " ")).toBe("1 234,56 €");
  });
});
