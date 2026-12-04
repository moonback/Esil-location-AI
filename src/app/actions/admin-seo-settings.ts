"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { SEO_DEFAULT_PROMPT, SEO_PROMPT_MAX_LENGTH } from "@/lib/seo/openrouter";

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

const promptSchema = z.string().trim().max(SEO_PROMPT_MAX_LENGTH, `Le prompt ne doit pas dépasser ${SEO_PROMPT_MAX_LENGTH} caractères.`);

/** Saves the editorial SEO prompt; empty or identical to the default stores null (= follow future defaults). */
export async function saveSeoPrompt(formData: FormData): Promise<ActionResult> {
  const { user } = await requireAdmin();
  const parsed = promptSchema.safeParse(formData.get("prompt") ?? "");
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Prompt invalide." };
  const prompt = parsed.data && parsed.data !== SEO_DEFAULT_PROMPT ? parsed.data : null;
  const db = await createClient();
  const { error } = await db.from("seo_settings").update({ ai_prompt: prompt, updated_by: user.id }).eq("id", 1);
  if (error) return fail(error);
  revalidatePath("/admin/seo");
  return { ok: true, data: undefined, message: prompt ? "Prompt SEO enregistré." : "Prompt par défaut rétabli." };
}
