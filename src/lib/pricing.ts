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

export function lineTotalCents(quantity: number, unitPriceCents: number, days: number): number {
  return quantity * unitPriceCents * days;
}

export type EstimateLine = { quantity: number; dailyPriceCents: number };

export function estimateTotalCents(lines: EstimateLine[], days: number): number {
  return lines.reduce((sum, l) => sum + lineTotalCents(l.quantity, l.dailyPriceCents, days), 0);
}

export type QuoteLine = { quantity: number; unitPriceCents: number; days: number };

/** Mirrors the `quote_before_write` trigger: total = subtotal + delivery + extra − discount. */
export function quoteTotals(input: {
  lines: QuoteLine[];
  deliveryFeeCents: number;
  extraFeesCents: number;
  discountCents: number;
}) {
  const subtotalCents = input.lines.reduce(
    (sum, l) => sum + lineTotalCents(l.quantity, l.unitPriceCents, l.days),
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

export function centsToEurosInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}
