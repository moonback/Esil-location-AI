"use client";

import { useEffect, useState } from "react";
import { addMonths, eachDayOfInterval, endOfMonth, format, getDay, startOfMonth, subMonths } from "date-fns";
import { fr } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { MAX_RENTAL_DAYS, parseDate, rentalDays, toISODate } from "@/lib/pricing";
import { cartActions, useCart } from "./use-cart";

/** One inclusive rental period shared by every item in the cart. */
export function PeriodFields({ idPrefix = "period" }: { idPrefix?: string }) {
  const { startDate, endDate, days } = useCart();
  const today = toISODate(new Date());
  const maxEndDate = startDate && parseDate(startDate)
    ? toISODate(new Date(parseDate(startDate)!.getFullYear(), parseDate(startDate)!.getMonth(), parseDate(startDate)!.getDate() + MAX_RENTAL_DAYS - 1))
    : null;
  const [month, setMonth] = useState(() => startOfMonth(parseDate(startDate ?? "") ?? new Date()));

  useEffect(() => {
    if (startDate) {
      const parsed = parseDate(startDate);
      if (parsed) setMonth(startOfMonth(parsed));
    }
  }, [startDate]);

  const first = startOfMonth(month);
  const currentMonth = startOfMonth(new Date());
  const last = endOfMonth(month);
  const offset = (getDay(first) + 6) % 7;
  const cells: (Date | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...eachDayOfInterval({ start: first, end: last }),
  ];
  while (cells.length % 7) cells.push(null);

  function choose(date: Date) {
    const value = toISODate(date);
    if (!startDate || (endDate && endDate !== startDate) || value < startDate) {
      cartActions.setPeriod(value, value);
      return;
    }
    cartActions.setPeriod(startDate, value);
  }

  return (
    <fieldset className="space-y-3">
      <legend className="mb-1 text-sm font-semibold">Période de location</legend>
      <div className="flex items-center justify-between rounded-xl border border-[#e9e4da] bg-[#fffefa] px-3 py-2">
        <button type="button" disabled={first <= currentMonth} onClick={() => setMonth((value) => subMonths(value, 1))} className="rounded-lg p-2 hover:bg-muted disabled:cursor-not-allowed disabled:opacity-30" aria-label="Mois précédent">
          <ChevronLeft className="size-4" />
        </button>
        <p className="text-sm font-semibold capitalize" aria-live="polite">{format(month, "MMMM yyyy", { locale: fr })}</p>
        <button type="button" onClick={() => setMonth((value) => addMonths(value, 1))} className="rounded-lg p-2 hover:bg-muted" aria-label="Mois suivant">
          <ChevronRight className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {["L", "M", "M", "J", "V", "S", "D"].map((day, index) => (
          <span key={index} className="py-1 text-xs font-medium text-muted-foreground" aria-hidden>{day}</span>
        ))}
        {cells.map((date, index) => {
          if (!date) return <span key={`empty-${index}`} />;
          const value = toISODate(date);
          const isStart = value === startDate;
          const isEnd = value === endDate;
          const inRange = !!startDate && !!endDate && value >= startDate && value <= endDate;
          const disabled = value < today || (!!startDate && value > startDate && (rentalDays(startDate, value) === null || value > (maxEndDate ?? value)));
          return (
            <button
              key={value}
              type="button"
              disabled={disabled}
              aria-label={format(date, "EEEE d MMMM yyyy", { locale: fr })}
              aria-pressed={inRange}
              onClick={() => choose(date)}
              className={[
                "mx-auto flex size-9 items-center justify-center rounded-full text-sm transition-colors",
                disabled ? "cursor-not-allowed text-muted-foreground/35" : "hover:bg-[#eee7d8]",
                inRange ? "bg-[#f1e7d2] text-[#5b4520]" : "",
                isStart || isEnd ? "bg-[#9b793d] font-semibold text-white hover:bg-[#84652f]" : "",
              ].join(" ")}
            >
              {format(date, "d")}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <p className="text-muted-foreground" aria-live="polite">
          {days
            ? `${format(parseDate(startDate!)!, "d MMM", { locale: fr })} – ${format(parseDate(endDate!)!, "d MMM yyyy", { locale: fr })} · ${days} jour${days > 1 ? "s" : ""} facturé${days > 1 ? "s" : ""}`
            : startDate
              ? "Sélectionnez une date de fin."
              : "Sélectionnez le premier jour, puis le dernier."}
        </p>
        {startDate && (
          <button type="button" onClick={() => cartActions.setPeriod(null, null)} className="underline underline-offset-2 hover:text-foreground">
            Effacer les dates
          </button>
        )}
      </div>
      <p className="sr-only" id={`${idPrefix}-period-help`}>Les dates de début et de fin sont incluses dans la durée de location.</p>
    </fieldset>
  );
}
