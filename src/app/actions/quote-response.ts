"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { fail, type ActionResult } from "@/lib/errors";
import { notifyQuoteAnswered } from "@/lib/services/notifications";

/** Accept or refuse a sent quote. The token is the capability; the RPC checks status and validity. */
export async function respondToQuote(token: string, accept: boolean): Promise<ActionResult> {
  if (!z.uuid().safeParse(token).success || typeof accept !== "boolean") {
    return { ok: false, error: "Lien de devis invalide." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("respond_to_quote", { p_token: token, p_accept: accept });
  if (error) return fail(error);
  await notifyQuoteAnswered((data as { quote_id: string }).quote_id, accept);
  revalidatePath(`/devis/${token}`);
  revalidatePath("/compte", "layout");
  return { ok: true, data: undefined, message: accept ? "Devis accepté" : "Devis refusé" };
}
