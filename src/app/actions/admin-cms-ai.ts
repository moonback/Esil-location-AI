"use server";

import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { AI_BLOCK_TYPES as AI_TYPES, blockSchema, type Block } from "@/lib/cms/schema";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/errors";

type AiBlockType = (typeof AI_TYPES)[number];

const inputSchema = z.object({
  prompt: z.string().trim().min(10, "Décrivez le bloc en au moins 10 caractères.").max(1500, "1 500 caractères maximum."),
  type: z.enum(AI_TYPES).nullable(),
  count: z.coerce.number().int().min(1).max(4),
  pageTitle: z.string().trim().max(160).default(""),
});

const ICONS = "check, shield, messages, truck, headset, star, calendar, sparkles";
// Field shapes the model must follow, per type (images and product ids are always left empty).
const SPEC = `
hero: { eyebrow, title (entourez un mot clé de *astérisques* pour le doré), text (≤ 400 car.), primary_label, primary_href, secondary_label, secondary_href }
text: { eyebrow, title, body, cta_label, cta_href }
custom: { eyebrow, title, body, variant: "plain" | "soft" | "dark", image_side: "left" | "right", cta_label, cta_href }
cta: { title, text, cta_label, cta_href }
features: { title, variant: "steps" | "icons", items: [{ title, text, icon }] (1 à 8) }
process: { title, text, items: [{ title, text, icon }] (2 à 6 étapes) }
services: { title, text, items: [{ title, text, icon }] (1 à 6), cta_label, cta_href }
advantages: { title, items: [{ title, text, icon }] (2 à 8) }
packages: { title, text, packages: [{ name, description, indicative_price: "" }] (1 à 4), cta_label, cta_href }`;

const SYSTEM = [
  "Tu rédiges des sections de page web pour ESIL-LOCATION, loueur de matériel événementiel (mariages, anniversaires, séminaires, réceptions).",
  "Ton : professionnel, chaleureux, concret, en français correct avec accents. Phrases courtes, pas de jargon ni de superlatifs creux.",
  "N'invente jamais de prix, chiffres, délais, zones, labels, avis clients ou garanties : laisse indicative_price vide et reste général sur ces points.",
  "Champ « body » : texte riche simple — ligne vide entre paragraphes, « ## » pour un sous-titre, « - » pour une liste, **gras**. 60 à 220 mots.",
  "Liens autorisés uniquement : /catalogue, /demande-de-devis, /contact, /faq, /blog, ou une ancre #nom.",
  `Icônes autorisées pour les éléments : ${ICONS}.`,
  "Types de blocs et champs attendus :",
  SPEC,
  'Réponds uniquement en JSON valide, sans markdown : { "blocks": [ { "type": "...", ...champs } ] }.',
].join("\n");

type OpenRouterResponse = {
  choices?: { message?: { content?: string | null } }[];
  usage?: { cost?: number | string };
  error?: { message?: string };
};

/** Asks OpenRouter for new page blocks. Nothing is saved: the editor inserts them into the unsaved draft. */
export async function generateBlocksWithAi(input: unknown): Promise<ActionResult<{ blocks: Block[]; costUsd: number | null; dropped: number }>> {
  await requireAdmin();
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Demande invalide." };
  const { prompt, type, count, pageTitle } = parsed.data;

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return { ok: false, error: "La clé OPENROUTER_API_KEY n'est pas configurée sur le serveur." };

  const db = await createClient();
  const { data: settings } = await db.from("seo_settings").select("openrouter_model").eq("id", 1).single();
  const model = settings?.openrouter_model;
  if (!model) return { ok: false, error: "Aucun modèle OpenRouter choisi : réglez-le dans Admin › SEO." };

  const request = [
    pageTitle && `Page : « ${pageTitle} ».`,
    type ? `Génère exactement ${count} bloc(s) de type « ${type} ».` : `Génère ${count} bloc(s) ; choisis pour chacun le type le plus adapté parmi : ${AI_TYPES.join(", ")}.`,
    `Demande de l'administrateur : ${prompt}`,
  ].filter(Boolean).join("\n");

  let payload: OpenRouterResponse;
  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL ?? "https://esil-location.fr",
        "X-Title": "ESIL-LOCATION Page Builder",
      },
      body: JSON.stringify({
        model,
        temperature: 0.6,
        // shortcut: fixed output cap, no budget ledger like the SEO agent; add one if editors generate at volume.
        max_tokens: 3000,
        usage: { include: true },
        response_format: { type: "json_object" },
        messages: [{ role: "system", content: SYSTEM }, { role: "user", content: request }],
      }),
      signal: AbortSignal.timeout(60000),
      cache: "no-store",
    });
    payload = (await response.json()) as OpenRouterResponse;
    if (!response.ok) return { ok: false, error: `OpenRouter (${response.status}) : ${payload.error?.message ?? "requête refusée"}` };
  } catch {
    return { ok: false, error: "OpenRouter n'a pas répondu à temps. Réessayez." };
  }

  const raw = parseBlocks(payload.choices?.[0]?.message?.content);
  const blocks = raw
    .filter((b) => AI_TYPES.includes(b.type as AiBlockType) && (!type || b.type === type))
    .slice(0, count)
    .map((b) => blockSchema.safeParse({ ...b, id: crypto.randomUUID().slice(0, 8), anchor: "", hidden: false, image: null, product_ids: [] }))
    .filter((r) => r.success)
    .map((r) => r.data);

  if (!blocks.length) return { ok: false, error: "L'IA n'a pas produit de bloc exploitable. Reformulez la demande ou changez de modèle." };
  const cost = Number(payload.usage?.cost);
  return { ok: true, data: { blocks, costUsd: Number.isFinite(cost) ? cost : null, dropped: Math.min(raw.length, count) - blocks.length } };
}

/** Extracts the blocks array from the model answer, tolerating a stray ```json fence. */
function parseBlocks(content: string | null | undefined): Record<string, unknown>[] {
  if (!content) return [];
  try {
    const json = JSON.parse(content.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, "")) as { blocks?: unknown };
    return Array.isArray(json.blocks) ? json.blocks.filter((b): b is Record<string, unknown> => !!b && typeof b === "object") : [];
  } catch {
    return [];
  }
}
