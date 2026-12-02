import { differenceInCalendarDays, format, isValid, parseISO } from "date-fns";

/** Same rules as the database: inclusive dates, at most 366 days, integer cents. */
export const MAX_RENTAL_DAYS = 366;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Parses a `yyyy-MM-dd` string as a local calendar date (never `new Date(str)`, which is UTC). */
export function parseDate(value: string): Date | null {
  if (!ISO_DATE.test(value)) return null;
  const date = parseISO(value);
  return isValid(date) ? date : null;
}

export function toISODate(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

/** Number of billed days, both ends included. Returns null if the period is invalid. */
export function rentalDays(start: string, end: string): number | null {
  const s = parseDate(start);
  const e = parseDate(end);
  if (!s || !e) return null;
  const days = differenceInCalendarDays(e, s) + 1;
  return days >= 1 && days <= MAX_RENTAL_DAYS ? days : null;
}

/** Admin grid (Admin › Paramètres): billed days for a rental of 1, 2, … n days. Empty = no degressivity. */
export type DurationGrid = readonly number[];

/**
 * Billed days ("coefficient") for a rental of `days`. Beyond the grid, each extra day adds the
 * grid's last step. Same rule as `private.billed_days()` in SQL; result has 2 decimals.
 */
export function billedDays(days: number, grid: DurationGrid = []): number {
  const c = grid.map((x) => Math.round(x * 100));
  if (!c.length) return days;
  if (days <= c.length) return c[days - 1] / 100;
  const last = c[c.length - 1];
  const step = last - (c.length > 1 ? c[c.length - 2] : 0);
  return (last + (days - c.length) * step) / 100;
}

/**
 * A weekend-priced product's flat rate covers a period inside one weekend: from Friday (or Saturday/Sunday)
 * to the following Monday at the latest. Any other period (weekdays, longer) is quoted by hand.
 */
export function isWeekendPeriod(start: string | null, end: string | null): boolean {
  const s = start ? parseDate(start) : null;
  const e = end ? parseDate(end) : null;
  if (!s || !e || e < s) return false;
  const dow = s.getDay(); // 0 = Sunday, 5 = Friday, 6 = Saturday
  if (dow !== 5 && dow !== 6 && dow !== 0) return false;
  return differenceInCalendarDays(e, s) <= (8 - dow) % 7; // days left until Monday
}

/** Billed days of one line: weekend products bill one flat rate, products without the duration discount every day. */
export function lineBilledDays(days: number, grid: DurationGrid = [], degressive = true, weekend = false): number {
  if (weekend) return 1;
  return degressive ? billedDays(days, grid) : days;
}

/** "TTC / jour" or "TTC / week-end". */
export function priceUnit(weekend: boolean | null | undefined): string {
  return weekend ? "TTC / week-end" : "TTC / jour";
}

/** Duration discount in whole percent, compared with paying every day in full. */
export function durationDiscountPercent(days: number, billed: number): number {
  return Math.round((1 - billed / days) * 100);
}

/** quantity × unit price × billed days, rounded to the cent (SQL `round(numeric)`, half up). */
export function lineTotalCents(quantity: number, unitPriceCents: number, billed: number): number {
  return Math.round((quantity * unitPriceCents * Math.round(billed * 100)) / 100);
}

/** `degressive: false` = duration discount off; `weekend` = flat weekend rate (Admin › Produits). */
export type EstimateLine = { quantity: number; dailyPriceCents: number; degressive?: boolean; weekend?: boolean };

export function estimateTotalCents(lines: EstimateLine[], days: number, grid: DurationGrid = []): number {
  return lines.reduce(
    (sum, l) => sum + lineTotalCents(l.quantity, l.dailyPriceCents, lineBilledDays(days, grid, l.degressive, l.weekend)),
    0,
  );
}

/** `billed` overrides the grid (lines already stored with their billed days). */
export type QuoteLine = { quantity: number; unitPriceCents: number; days: number; billed?: number; degressive?: boolean; weekend?: boolean };

/** Mirrors the `quote_before_write` trigger: total = subtotal + delivery + extra − discount. */
export function quoteTotals(input: {
  lines: QuoteLine[];
  deliveryFeeCents: number;
  extraFeesCents: number;
  discountCents: number;
  grid?: DurationGrid;
}) {
  const subtotalCents = input.lines.reduce(
    (sum, l) => sum + lineTotalCents(l.quantity, l.unitPriceCents, l.billed ?? lineBilledDays(l.days, input.grid, l.degressive, l.weekend)),
    0,
  );
  const totalCents =
    subtotalCents + input.deliveryFeeCents + input.extraFeesCents - input.discountCents;
  return { subtotalCents, totalCents };
}

const euro = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });

export function formatEuros(cents: number): string {
  return euro.format(cents / 100);
}

/** Converts a user-typed euro amount ("12,50", "12.5") to integer cents, or null. */
export function eurosToCents(value: string): number | null {
  const normalized = value.replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return Math.round(Number(normalized) * 100);
}

const decimal = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

/** "3,5" — billed days or a grid coefficient, French decimal comma. */
export function formatDays(value: number): string {
  return decimal.format(value);
}

/** "7 jours au prix de 3,5 (−50 %)", or null when the duration gives no discount. */
export function durationDiscountLabel(days: number, billed: number | null | undefined): string | null {
  if (billed == null || billed >= days) return null;
  return `${days} jours au prix de ${formatDays(billed)} (−${durationDiscountPercent(days, billed)} %)`;
}

/** Days column of a quote line: "7 (3,5)" when the duration discount bills fewer days. */
export function daysCell(days: number, billed: number | null | undefined): string {
  return billed != null && billed < days ? `${days} (${formatDays(billed)})` : String(days);
}

export function centsToEurosInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}
