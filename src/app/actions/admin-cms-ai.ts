"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createPage } from "@/app/actions/admin-cms";
import { AI_BLOCK_TYPES as AI_TYPES, blockSchema, contentSchema, type Block } from "@/lib/cms/schema";
import { createClient } from "@/lib/supabase/server";
import { fail, type ActionResult } from "@/lib/errors";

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

/** Sends one JSON-mode chat request to OpenRouter with the page builder's model; returns the raw answer and its cost. */
async function askModel(system: string, user: string, maxTokens: number, timeoutMs: number): Promise<{ ok: true; content: string | null | undefined; cost: number | null } | { ok: false; error: string }> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return { ok: false, error: "La clé OPENROUTER_API_KEY n'est pas configurée sur le serveur." };

  const model = await blockModel();
  if (!model) return { ok: false, error: "Aucun modèle OpenRouter choisi : réglez-le dans Admin › Paramètres." };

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
        max_tokens: maxTokens,
        usage: { include: true },
        response_format: { type: "json_object" },
        messages: [{ role: "system", content: system }, { role: "user", content: user }],
      }),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    payload = (await response.json()) as OpenRouterResponse;
    if (!response.ok) return { ok: false, error: `OpenRouter (${response.status}) : ${payload.error?.message ?? "requête refusée"}` };
  } catch {
    return { ok: false, error: "OpenRouter n'a pas répondu à temps. Réessayez." };
  }
  const cost = Number(payload.usage?.cost);
  return { ok: true, content: payload.choices?.[0]?.message?.content, cost: Number.isFinite(cost) ? cost : null };
}

/** Asks OpenRouter for new page blocks. Nothing is saved: the editor inserts them into the unsaved draft. */
export async function generateBlocksWithAi(input: unknown): Promise<ActionResult<{ blocks: Block[]; costUsd: number | null; dropped: number }>> {
  await requireAdmin();
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Demande invalide." };
  const { prompt, type, count, pageTitle } = parsed.data;

  const request = [
    pageTitle && `Page : « ${pageTitle} ».`,
    type ? `Génère exactement ${count} bloc(s) de type « ${type} ».` : `Génère ${count} bloc(s) ; choisis pour chacun le type le plus adapté parmi : ${AI_TYPES.join(", ")}.`,
    `Demande de l'administrateur : ${prompt}`,
  ].filter(Boolean).join("\n");

  const answer = await askModel(SYSTEM, request, 3000, 60000);
  if (!answer.ok) return answer;

  const raw = parseBlocks(answer.content);
  const blocks = raw
    .filter((b) => AI_TYPES.includes(b.type as AiBlockType) && (!type || b.type === type))
    .slice(0, count)
    .map((b) => blockSchema.safeParse({ ...b, id: crypto.randomUUID().slice(0, 8), anchor: "", hidden: false, image: null, product_ids: [] }))
    .filter((r) => r.success)
    .map((r) => r.data);

  if (!blocks.length) return { ok: false, error: "L'IA n'a pas produit de bloc exploitable. Reformulez la demande ou changez de modèle." };
  return { ok: true, data: { blocks, costUsd: answer.cost, dropped: Math.min(raw.length, count) - blocks.length } };
}

// ------------------------------------------------------------------ whole page

/** Block types a whole generated page may use: text-only ones, plus sections filled from the live catalogue, reviews and FAQ. */
const PAGE_TYPES = [...AI_TYPES, "animated", "categories", "products", "testimonials", "faq"] as const;

const PAGE_SPEC = `
hero: { variant: "overlay" | "centered" | "split", eyebrow, title (un mot clé entre *astérisques* s'affiche en doré), text (≤ 400 car.), primary_label, primary_href, secondary_label, secondary_href }
animated: { eyebrow, title (un mot clé entre *astérisques*), text (≤ 400 car.), height: "screen" | "large", words: "Mot 1\\nMot 2\\n…" (4 à 8 mots ou courtes expressions, un par ligne, défilent en bandeau), speed: "slow" | "normal" | "fast", cta_label, cta_href }
text: { variant: "classic" | "centered" | "highlight", eyebrow, title, body, cta_label, cta_href }
custom: { variant: "plain" | "soft" | "dark", eyebrow, title, body, cta_label, cta_href }
cta: { variant: "dark" | "light" | "band", title, text, cta_label, cta_href }
features: { variant: "steps" | "icons", title, items: [{ title, text, icon }] (2 à 8) }
process: { variant: "cards" | "timeline", title, text, items: [{ title, text, icon }] (2 à 6 étapes) }
services: { variant: "cards" | "list", title, text, items: [{ title, text, icon }] (2 à 6), cta_label, cta_href }
advantages: { variant: "cards" | "dark" | "inline", title, items: [{ title, text, icon }] (2 à 8) }
packages: { variant: "cards" | "featured" | "rows", title, text, packages: [{ name, description, indicative_price: "" }] (2 à 4), cta_label, cta_href }
categories: { variant: "grid" | "cards" | "carousel" | "mosaic", title, limit (3 à 8), link_label, link_href } — affiche les vraies catégories du catalogue
products: { variant: "grid" | "carousel", title, source: "featured", limit (4 à 8), link_label, link_href } — affiche les vrais produits mis en avant
testimonials: { variant: "cards" | "quotes", title, limit (3) } — affiche les vrais avis publiés
faq: { variant: "list" | "split", title } — affiche la vraie FAQ du site`;

const PAGE_SYSTEM = [
  "Tu conçois des pages web complètes pour ESIL-LOCATION, loueur de matériel événementiel (mariages, anniversaires, séminaires, réceptions).",
  "Ton : professionnel, chaleureux, concret, en français correct avec accents. Phrases courtes, pas de jargon ni de superlatifs creux.",
  "N'invente jamais de prix, chiffres, délais, zones, labels, avis clients ou garanties : laisse indicative_price vide et reste général sur ces points.",
  "Compose une page de 5 à 8 sections qui raconte une histoire : ouvre par « hero » ou « animated », termine par « cta ».",
  "Varie le rythme : alterne sections claires et sombres et présentations (variant) différentes, jamais deux fois le même type à la suite.",
  "Champ « body » : texte riche simple — ligne vide entre paragraphes, « ## » pour un sous-titre, « - » pour une liste, **gras**. 60 à 220 mots.",
  "Liens autorisés uniquement : /catalogue, /demande-de-devis, /contact, /faq, /blog, ou une ancre #nom.",
  `Icônes autorisées pour les éléments : ${ICONS}.`,
  "Types de sections et champs attendus :",
  PAGE_SPEC,
  'Réponds uniquement en JSON valide, sans markdown : { "title": "titre de la page (≤ 80 car.)", "seo_title": "titre pour Google (≤ 60 car.)", "description": "description pour Google (≤ 160 car.)", "blocks": [ { "type": "...", ...champs } ] }.',
].join("\n");

/** A generated blog article is one long formatted text (a single text block), not a composed page. */
const POST_SYSTEM = [
  "Tu rédiges des articles de blog pour ESIL-LOCATION, loueur de matériel événementiel (mariages, anniversaires, séminaires, réceptions).",
  "But : conseiller et inspirer le lecteur, puis l'amener naturellement vers le catalogue ou une demande de devis. Pas de ton publicitaire.",
  "Ton : expert, chaleureux, concret, en français correct avec accents. Phrases courtes, exemples pratiques, pas de superlatifs creux.",
  "N'invente jamais de prix, chiffres, statistiques, délais, études, avis clients ou garanties.",
  "Écris UN SEUL texte continu de 700 à 1 200 mots, mis en forme, comme un vrai article :",
  "- une introduction de 2 ou 3 paragraphes qui pose le sujet (sans intertitre) ;",
  "- 3 à 6 parties, chacune ouverte par un intertitre « ## » et faite de paragraphes ;",
  "- au moins une liste « - » (checklist, étapes ou conseils) là où elle aide le lecteur ;",
  "- une conclusion qui invite à consulter le catalogue ou à demander un devis.",
  "Mise en forme autorisée : ligne vide entre paragraphes, « ## » en début de ligne pour un intertitre, « - » en début de ligne pour une liste, **gras** pour quelques mots clés. Rien d'autre (pas de HTML, pas de #, pas de liens).",
  'Réponds uniquement en JSON valide, sans markdown autour : { "title": "titre de l\'article (≤ 90 car.)", "seo_title": "titre pour Google (≤ 60 car.)", "description": "description pour Google (≤ 160 car.)", "excerpt": "résumé affiché dans la liste du blog (≤ 280 car.)", "body": "le texte complet de l\'article" }.',
].join("\n");

const pageInputSchema = z.object({
  kind: z.enum(["page", "post"]).default("page"),
  prompt: z.string().trim().min(20, "Décrivez le contenu en au moins 20 caractères.").max(3000, "3 000 caractères maximum."),
  title: z.string().trim().max(160).default(""),
  // Blog category of a generated article (Blog › Catégories); ignored for pages.
  categoryId: z.uuid().nullable().default(null),
});

/**
 * Writes a whole page with OpenRouter and saves it as a new, unpublished draft (the admin reviews it in the editor).
 * Media and product ids are never taken from the model: images stay empty, product sections use the featured products.
 */
export async function generatePageWithAi(input: unknown): Promise<ActionResult<{ id: string; blocks: number; costUsd: number | null }>> {
  await requireAdmin();
  const parsed = pageInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Demande invalide.", fieldErrors: { [String(parsed.error.issues[0]?.path[0] ?? "prompt")]: parsed.error.issues[0]?.message ?? "" } };
  const { kind, prompt, title, categoryId } = parsed.data;
  const post = kind === "post";

  const request = post
    ? [title && `Titre voulu pour l'article : « ${title} ».`, `Sujet et attentes de l'administrateur pour l'article : ${prompt}`].filter(Boolean).join("\n")
    : [title && `Titre voulu pour la page : « ${title} ».`, `Ce que l'administrateur veut sur cette page : ${prompt}`].filter(Boolean).join("\n");
  const answer = await askModel(post ? POST_SYSTEM : PAGE_SYSTEM, request, 7000, 120000);
  if (!answer.ok) return answer;

  const page = parsePage(answer.content);
  // An article is one formatted text block; a page keeps the model's sections.
  const raw = post ? (page.body.length >= 800 ? [{ type: "text", variant: "classic", body: page.body.slice(0, 10_000) }] : []) : page.blocks.filter((b) => PAGE_TYPES.includes(String(b.type) as (typeof PAGE_TYPES)[number]));
  const blocks = raw
    .slice(0, 10)
    .map((b) => blockSchema.safeParse({
      ...b,
      id: crypto.randomUUID().slice(0, 8), anchor: "", hidden: false,
      image: null, images: [], video: null, media_mode: "image", product_ids: [],
      ...(b.type === "products" ? { source: "featured" } : {}),
    }))
    .filter((r) => r.success)
    .map((r) => r.data);
  const what = post ? "un article" : "une page";
  if (blocks.length < (post ? 1 : 2)) return { ok: false, error: `L'IA n'a pas produit ${what} exploitable. Reformulez la demande ou changez de modèle.` };

  const content = contentSchema.safeParse({
    title: title || page.title || (post ? "Nouvel article" : "Nouvelle page"),
    seo_title: page.seo_title.slice(0, 70),
    description: page.description.slice(0, 300),
    focus_keyword: "", image: null,
    excerpt: post ? page.excerpt.slice(0, 500) : "",
    blocks,
  });
  if (!content.success) return { ok: false, error: `L'IA a produit ${what} incomplet. Réessayez.` };

  const created = await createPage(kind, content.data.title);
  if (!created.ok) return created;
  const db = await createClient();
  const { error } = await db.from("pages").update({ draft: content.data, ...(post ? { category_id: categoryId } : {}) }).eq("id", created.data.id);
  if (error) return fail(error);
  revalidatePath(post ? "/admin/blog" : "/admin/pages");
  return {
    ok: true,
    data: { id: created.data.id, blocks: blocks.length, costUsd: answer.cost },
    message: post ? "Article généré, à relire avant publication." : `Page générée : ${blocks.length} sections, à relire avant publication.`,
  };
}

/** Title, SEO fields and blocks of the model's page answer; empty values when it is not usable JSON. */
function parsePage(content: string | null | undefined) {
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  try {
    const json = JSON.parse((content ?? "").replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, "")) as Record<string, unknown>;
    return { title: text(json.title).slice(0, 160), seo_title: text(json.seo_title), description: text(json.description), excerpt: text(json.excerpt), body: text(json.body), blocks: parseBlocks(content) };
  } catch {
    return { title: "", seo_title: "", description: "", excerpt: "", body: "", blocks: [] };
  }
}

const modelSchema = z.string().trim().min(3).max(160).regex(/^[a-zA-Z0-9._:/-]+$/, "Identifiant de modèle OpenRouter invalide.");

/** Saves the block generator's model (Admin › Paramètres). */
export async function saveCmsAiModel(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = modelSchema.safeParse(formData.get("model_id"));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Modèle invalide." };
  const db = await createClient();
  const { error } = await db.from("company_settings").update({ cms_ai_model: parsed.data }).eq("id", 1);
  if (error) return fail(error);
  revalidatePath("/admin/parametres");
  return { ok: true, data: undefined, message: "Modèle de génération des blocs enregistré." };
}

/** The block generator's model, else the SEO model (also covers the cms_ai_model migration not applied yet). */
async function blockModel(): Promise<string | null> {
  const db = await createClient();
  const { data: company } = await db.from("company_settings").select("cms_ai_model").eq("id", 1).maybeSingle();
  if (company?.cms_ai_model) return company.cms_ai_model;
  const { data: seo } = await db.from("seo_settings").select("openrouter_model").eq("id", 1).maybeSingle();
  return seo?.openrouter_model ?? null;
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
