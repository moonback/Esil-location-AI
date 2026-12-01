"use client";

import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { parseDate, toISODate } from "@/lib/pricing";
import { cartActions, useCart } from "./use-cart";

/** One rental period for the whole cart, chosen here or on any product page. */
export function PeriodFields({ idPrefix = "period" }: { idPrefix?: string }) {
  const { startDate, endDate, days } = useCart();
  const today = toISODate(new Date());

  function onStart(value: string) {
    const start = parseDate(value) ? value : null;
    // Keep the end date valid when the start moves past it.
    const end = start && endDate && endDate < start ? start : endDate;
    cartActions.setPeriod(start, end ?? start);
  }

  return (
    <fieldset className="grid grid-cols-2 gap-3">
      <legend className="mb-2 text-sm font-medium">Période de location</legend>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-start`}>Du</Label>
        <Input
          id={`${idPrefix}-start`}
          type="date"
          min={today}
          value={startDate ?? ""}
          onChange={(e) => onStart(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-end`}>Au</Label>
        <Input
          id={`${idPrefix}-end`}
          type="date"
          min={startDate ?? today}
          value={endDate ?? ""}
          onChange={(e) => cartActions.setPeriod(startDate, parseDate(e.target.value) ? e.target.value : null)}
        />
      </div>
      <p className="text-muted-foreground col-span-2 text-xs" aria-live="polite">
        {days
          ? `${days} jour${days > 1 ? "s" : ""} facturé${days > 1 ? "s" : ""} (dates incluses).`
          : startDate && endDate
            ? "La date de fin doit suivre la date de début."
            : "Choisissez vos dates pour estimer le montant et vérifier la disponibilité."}
      </p>
    </fieldset>
  );
}
