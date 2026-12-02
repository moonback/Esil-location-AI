"use client";

import { useEffect, useState } from "react";
import { getAvailability } from "@/app/actions/cart";
import { AVAILABILITY_UNVERIFIED, currentAvailability, type AvailabilityState } from "@/lib/availability";
import type { ActionResult } from "@/lib/errors";

/** Free units per product for the period; null when there is no valid period or no product. */
export function useAvailability(ids: string[], start: string | null, end: string | null, valid: boolean): AvailabilityState | null {
  const key = valid && ids.length > 0 ? `${start}_${end}_${ids.join(",")}` : null;
  const [stored, setStored] = useState<{ key: string; result: ActionResult<Record<string, number>> } | null>(null);
  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    getAvailability(ids, start!, end!).then(
      (result) => {
        if (!cancelled) setStored({ key, result });
      },
      () => {
        if (!cancelled) setStored({ key, result: { ok: false, error: AVAILABILITY_UNVERIFIED } });
      },
    );
    return () => {
      cancelled = true;
    };
    // `key` already encodes ids, start and end.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return currentAvailability(stored, key);
}
