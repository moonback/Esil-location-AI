import { describe, expect, it } from "vitest";
import {
  billedDays,
  daysCell,
  durationDiscountLabel,
  isWeekendPeriod,
  durationDiscountPercent,
  estimateTotalCents,
  eurosToCents,
  formatDays,
  formatEuros,
  lineBilledDays,
  lineTotalCents,
  parseDate,
  quoteTotals,
  rentalDays,
} from "@/lib/pricing";
import { settingsSchema } from "@/lib/validation";

describe("rentalDays", () => {
  it("counts both ends", () => {
    expect(rentalDays("2026-12-05", "2026-12-05")).toBe(1);
    expect(rentalDays("2026-12-05", "2026-12-07")).toBe(3);
    expect(rentalDays("2026-01-01", "2027-01-01")).toBe(366); // upper bound, inclusive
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
    expect(estimateTotalCents(lines, 3, GRID)).toBe(10 * 350 * 2 + 2 * 1200 * 2);
    // A product with the duration discount turned off pays every day.
    expect(estimateTotalCents([{ quantity: 1, dailyPriceCents: 1000, degressive: false }, { quantity: 1, dailyPriceCents: 1000 }], 7, GRID)).toBe(7000 + 3500);
  });
});

// Default grid installed by migration 20261201000029_duration_pricing.sql.
const GRID = [1, 1.5, 2, 2.5, 3, 3.25, 3.5];

describe("billedDays", () => {
  it("reads the grid, then adds its last step per extra day", () => {
    expect(billedDays(1, GRID)).toBe(1);
    expect(billedDays(3, GRID)).toBe(2);
    expect(billedDays(7, GRID)).toBe(3.5);
    expect(billedDays(8, GRID)).toBe(3.75);
    expect(billedDays(14, GRID)).toBe(5.25);
    expect(billedDays(30, GRID)).toBe(9.25);
    expect(billedDays(366, GRID)).toBe(93.25);
  });

  it("bills every day when the grid is empty or flat", () => {
    expect(billedDays(5)).toBe(5);
    expect(billedDays(5, [])).toBe(5);
    expect(billedDays(5, [1])).toBe(5);
    expect(billedDays(5, [1, 2])).toBe(5);
  });

  it("never lets a longer rental cost less", () => {
    for (let d = 2; d <= 366; d++) expect(billedDays(d, GRID)).toBeGreaterThan(billedDays(d - 1, GRID));
  });

  it("gives the discount shown to the customer", () => {
    expect(durationDiscountPercent(7, billedDays(7, GRID))).toBe(50);
    expect(durationDiscountPercent(1, billedDays(1, GRID))).toBe(0);
    expect(formatDays(3.5)).toBe("3,5");
    expect(durationDiscountLabel(7, 3.5)).toBe("7 jours au prix de 3,5 (−50 %)");
    expect(durationDiscountLabel(1, 1)).toBeNull();
    expect(durationDiscountLabel(3, null)).toBeNull();
    expect(daysCell(7, 3.5)).toBe("7 (3,5)");
    expect(daysCell(2, null)).toBe("2");
  });
});

describe("lineBilledDays", () => {
  it("follows the grid for degressive products and custom lines, every day otherwise", () => {
    expect(lineBilledDays(7, GRID)).toBe(3.5); // custom line (no product): degressive by default
    expect(lineBilledDays(7, GRID, true)).toBe(3.5);
    expect(lineBilledDays(7, GRID, false)).toBe(7);
    expect(lineBilledDays(30, GRID, false)).toBe(30);
    expect(lineBilledDays(1, GRID, false)).toBe(1);
  });

  it("bills a weekend product one flat rate whatever the length or degressivity", () => {
    for (const days of [1, 3, 7]) {
      expect(lineBilledDays(days, GRID, true, true)).toBe(1);
      expect(lineBilledDays(days, GRID, false, true)).toBe(1);
    }
    // No fake duration discount: with or without the grid the weekend line costs the same.
    const lines = [{ quantity: 2, dailyPriceCents: 15000, weekend: true }];
    expect(estimateTotalCents(lines, 3, GRID)).toBe(30000);
    expect(estimateTotalCents(lines, 3)).toBe(30000);
  });

  it("accepts the weekend rate only from Friday to the following Monday", () => {
    // 2026-12-04 is a Friday.
    expect(isWeekendPeriod("2026-12-04", "2026-12-07")).toBe(true); // Fri → Mon
    expect(isWeekendPeriod("2026-12-05", "2026-12-06")).toBe(true); // Sat → Sun
    expect(isWeekendPeriod("2026-12-06", "2026-12-07")).toBe(true); // Sun → Mon
    expect(isWeekendPeriod("2026-12-04", "2026-12-08")).toBe(false); // returned Tuesday
    expect(isWeekendPeriod("2026-12-03", "2026-12-07")).toBe(false); // picked up Thursday
    expect(isWeekendPeriod("2026-12-01", "2026-12-02")).toBe(false); // weekdays
    expect(isWeekendPeriod("2026-12-07", "2026-12-07")).toBe(false); // Monday only
    expect(isWeekendPeriod(null, null)).toBe(false);
  });
});

describe("lineTotalCents", () => {
  it("rounds half a cent up, like SQL round(numeric)", () => {
    expect(lineTotalCents(1, 333, 1.5)).toBe(500); // 499.5
    expect(lineTotalCents(1, 1999, 3.25)).toBe(6497); // 6496.75
    expect(lineTotalCents(80, 1050, 3.5)).toBe(294000);
  });

  it("bills a non-degressive product at full price", () => {
    expect(lineTotalCents(3, 1999, lineBilledDays(7, GRID, false))).toBe(3 * 1999 * 7);
    expect(lineTotalCents(3, 1999, lineBilledDays(7, GRID, true))).toBe(20990); // 20989.5, half up
  });
});

describe("quoteTotals", () => {
  it("applies the duration grid per line", () => {
    const totals = quoteTotals({
      lines: [{ quantity: 2, unitPriceCents: 1000, days: 7 }],
      deliveryFeeCents: 0,
      extraFeesCents: 0,
      discountCents: 0,
      grid: GRID,
    });
    expect(totals.subtotalCents).toBe(7000);
  });

  it("bills every day on lines whose product has the duration discount turned off", () => {
    const totals = quoteTotals({
      lines: [
        { quantity: 2, unitPriceCents: 1000, days: 7, degressive: false },
        { quantity: 2, unitPriceCents: 1000, days: 7 },
      ],
      deliveryFeeCents: 0,
      extraFeesCents: 0,
      discountCents: 0,
      grid: GRID,
    });
    expect(totals.subtotalCents).toBe(14000 + 7000);
  });

  it("keeps the billed days stored on an issued quote", () => {
    const line = { quantity: 1, unitPriceCents: 1000, days: 7, billed: 7 }; // issued before the grid
    expect(quoteTotals({ lines: [line], deliveryFeeCents: 0, extraFeesCents: 0, discountCents: 0, grid: GRID }).subtotalCents).toBe(7000);
  });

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

describe("duration grid validation", () => {
  const grid = settingsSchema.shape.duration_coefficients;
  it("accepts the default grid and a flat one", () => {
    expect(grid.safeParse(GRID).success).toBe(true);
    expect(grid.safeParse([1]).success).toBe(true);
  });
  it("rejects grids the database would refuse", () => {
    expect(grid.safeParse([]).success).toBe(false);
    expect(grid.safeParse([1.5, 2]).success).toBe(false); // 1 day must be 1
    expect(grid.safeParse([1, 1]).success).toBe(false); // a day for free
    expect(grid.safeParse([1, 2.5]).success).toBe(false); // a day billed more than once
    expect(grid.safeParse([1, 1.505]).success).toBe(false);
    expect(grid.safeParse([1, Number.NaN]).success).toBe(false);
  });
});
