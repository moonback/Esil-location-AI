"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { rentalDays } from "@/lib/pricing";

const idsSchema = z.array(z.uuid()).max(100);

/** Current price, stock and status of the products in a cart. Missing ids are inactive or deleted. */
export async function getCartProducts(ids: string[]) {
  const parsed = idsSchema.safeParse(ids);
  if (!parsed.success || parsed.data.length === 0) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("id, name, daily_price_cents, stock_quantity")
    .in("id", parsed.data)
    .eq("is_active", true);
  return data ?? [];
}

/** Units still free over the whole period (confirmed rentals only; quote requests never block stock). */
export async function getAvailability(ids: string[], start: string, end: string) {
  const parsed = idsSchema.safeParse(ids);
  if (!parsed.success || parsed.data.length === 0 || rentalDays(start, end) === null) return {};
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("product_availability", {
    p_product_ids: parsed.data,
    p_start: start,
    p_end: end,
  });
  if (error) return {};
  return Object.fromEntries(data.map((row) => [row.product_id, row.available])) as Record<string, number>;
}
