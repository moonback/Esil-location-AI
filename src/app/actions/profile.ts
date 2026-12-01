"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { fail, invalid, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { profileSchema } from "@/lib/validation";

export async function updateProfile(input: unknown): Promise<ActionResult> {
  const { user } = await requireUser("/compte/profil");
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const supabase = await createClient();
  // Only these columns are written; role and email are guarded by a database trigger anyway.
  const { error } = await supabase
    .from("profiles")
    .update({
      first_name: v.first_name,
      last_name: v.last_name,
      phone: v.phone || null,
      company: v.company || null,
      address: v.address || null,
    })
    .eq("id", user.id);
  if (error) return fail(error);
  revalidatePath("/compte", "layout");
  return { ok: true, data: undefined, message: "Profil enregistré" };
}
