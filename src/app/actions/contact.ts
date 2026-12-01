"use server";

import { fail, invalid, type ActionResult } from "@/lib/errors";
import { notifyContactMessage } from "@/lib/services/notifications";
import { createClient } from "@/lib/supabase/server";
import { contactSchema } from "@/lib/validation";

export async function sendContactMessage(input: unknown): Promise<ActionResult> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("submit_contact_message", {
    p_name: v.name,
    p_email: v.email,
    p_phone: v.phone,
    p_message: v.message,
  });
  if (error) return fail(error);
  await notifyContactMessage(id, v);
  return { ok: true, data: undefined, message: "Message envoyé. Nous vous répondons au plus vite." };
}
