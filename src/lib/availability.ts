import type { ActionResult } from "@/lib/errors";

export const AVAILABILITY_UNVERIFIED =
  "Disponibilité non vérifiée pour le moment. Vous pouvez envoyer votre demande : notre équipe confirmera la disponibilité.";

/** Availability for the current period and products: loading, checked (`ok: true`) or unverified (`ok: false`). */
export type AvailabilityState = { loading: true } | (ActionResult<Record<string, number>> & { loading?: false });

/** The stored response only counts if it was fetched for the current key; otherwise it is still loading. */
export function currentAvailability(
  stored: { key: string; result: ActionResult<Record<string, number>> } | null,
  key: string | null,
): AvailabilityState | null {
  if (key === null) return null;
  return stored?.key === key ? stored.result : { loading: true };
}

/** Free units for one product, or null when unknown (loading, failed check or product missing from the response). */
export function freeUnits(state: AvailabilityState | null, productId: string): number | null {
  return state && !state.loading && state.ok ? (state.data[productId] ?? null) : null;
}

/** Message to show when the check failed, so the UI never implies the stock was confirmed. */
export function availabilityError(state: AvailabilityState | null): string | null {
  return state && !state.loading && !state.ok ? state.error : null;
}
