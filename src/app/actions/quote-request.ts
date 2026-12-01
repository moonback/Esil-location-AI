"use server";

import { createClient } from "@/lib/supabase/server";
import { fail, invalid, type ActionResult } from "@/lib/errors";
import { quoteRequestSchema } from "@/lib/validation";
import { notifyRequestSubmitted } from "@/lib/services/notifications";

/**
 * Guests and customers. The browser only sends product ids and quantities:
 * the RPC re-reads prices, active status and stock inside one transaction.
 */
export async function submitQuoteRequest(input: unknown): Promise<ActionResult<{ requestNumber: string }>> {
  const parsed = quoteRequestSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_quote_request", {
    p_first_name: v.first_name,
    p_last_name: v.last_name,
    p_email: v.email,
    p_phone: v.phone,
    p_event_type: v.event_type,
    p_event_address: v.event_address,
    p_delivery_mode: v.delivery_mode,
    p_delivery_address: v.delivery_address,
    p_start_date: v.start_date,
    p_end_date: v.end_date,
    p_comment: v.comment,
    p_items: v.items,
  });
  if (error) return fail(error);

  const result = data as { id: string; request_number: string };
  await notifyRequestSubmitted(result.id);
  return { ok: true, data: { requestNumber: result.request_number } };
}
