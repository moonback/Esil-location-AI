"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const modelSchema = z.string().trim().min(3).max(160).regex(/^[a-zA-Z0-9._:/-]+$/, "Identifiant de modèle OpenRouter invalide.");

export async function saveSeoModel(formData: FormData): Promise<ActionResult> {
  const { user } = await requireAdmin();
  const parsed = modelSchema.safeParse(formData.get("model_id"));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Modèle invalide." };
  const db = await createClient();
  const { error } = await db.from("seo_settings").update({
    openrouter_model: parsed.data,
    updated_by: user.id,
  }).eq("id", 1);
  if (error) return fail(error);
  revalidatePath("/admin/seo");
  revalidatePath("/admin/ia");
  return { ok: true, data: undefined, message: "Modèle OpenRouter enregistré." };
}
