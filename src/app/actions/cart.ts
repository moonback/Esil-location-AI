"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { AVAILABILITY_UNVERIFIED } from "@/lib/availability";
import type { ActionResult } from "@/lib/errors";
import { rentalDays } from "@/lib/pricing";

const idsSchema = z.array(z.uuid()).max(100);

/** Current price, stock and status of the products in a cart. Missing ids are inactive or deleted. */
export async function getCartProducts(ids: string[]) {
  const parsed = idsSchema.safeParse(ids);
  if (!parsed.success || parsed.data.length === 0) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("*")
    .in("id", parsed.data)
    .eq("is_active", true);
  return data ?? [];
}

const rowsSchema = z.array(z.object({ product_id: z.string(), available: z.number().int().min(0) }));

/**
 * Units still free over the whole period (confirmed rentals only; quote requests never block stock).
 * A failed check is `ok: false`, never an empty map that would read as "no conflict".
 */
export async function getAvailability(ids: string[], start: string, end: string): Promise<ActionResult<Record<string, number>>> {
  const parsed = idsSchema.safeParse(ids);
  if (!parsed.success || parsed.data.length === 0 || rentalDays(start, end) === null) {
    return { ok: false, error: AVAILABILITY_UNVERIFIED };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("product_availability", {
    p_product_ids: parsed.data,
    p_start: start,
    p_end: end,
  });
  const rows = rowsSchema.safeParse(data);
  if (error || !rows.success) {
    console.error("[getAvailability]", error ?? rows.error);
    return { ok: false, error: AVAILABILITY_UNVERIFIED };
  }
  return { ok: true, data: Object.fromEntries(rows.data.map((row) => [row.product_id, row.available])) };
}
