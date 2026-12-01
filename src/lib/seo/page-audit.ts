/**
 * Deterministic SEO audits for category pages and CMS pages/posts, plus near-duplicate detection.
 * Findings only: no AI, no invented facts, no automatic publication.
 */
import { coversKeyword, normalizeForMatch, plainText, SEO_LIMITS, type SeoFinding } from "@/lib/seo/audit";

export type SeoPageAudit = { score: number; findings: SeoFinding[] };

/** Similarity at or above this ratio (shared 3-word sequences) is reported as duplicate content. */
export const SIMILARITY_THRESHOLD = 0.6;
/** Texts shorter than this are too small to compare meaningfully. */
const SIMILARITY_MIN_WORDS = 30;

const wordCount = (text: string) => normalizeForMatch(text).split(" ").filter(Boolean).length;

function shingles(text: string): Set<string> {
  const words = normalizeForMatch(text).split(" ").filter(Boolean);
  const out = new Set<string>();
  for (let i = 0; i + 3 <= words.length; i++) out.add(words.slice(i, i + 3).join(" "));
  return out;
}

/** Jaccard similarity of 3-word shingles, 0 (different) to 1 (identical). */
export function contentSimilarity(a: string, b: string): number {
  const sa = shingles(a);
  const sb = shingles(b);
  if (!sa.size || !sb.size) return 0;
  let shared = 0;
  for (const s of sa) if (sb.has(s)) shared++;
  return shared / (sa.size + sb.size - shared);
}

/** For each item, the most similar other item when above the threshold (O(n²): fine for a catalogue). */
export function findNearDuplicates(items: { key: string; text: string }[], threshold = SIMILARITY_THRESHOLD): Map<string, { key: string; similarity: number }> {
  const usable = items.filter((item) => wordCount(item.text) >= SIMILARITY_MIN_WORDS).map((item) => ({ key: item.key, set: shingles(item.text) }));
  const best = new Map<string, { key: string; similarity: number }>();
  for (let i = 0; i < usable.length; i++) {
    for (let j = i + 1; j < usable.length; j++) {
      const a = usable[i].set;
      const b = usable[j].set;
      let shared = 0;
      for (const s of a) if (b.has(s)) shared++;
      const similarity = shared / (a.size + b.size - shared);
      if (similarity < threshold) continue;
      for (const [self, other] of [[usable[i].key, usable[j].key], [usable[j].key, usable[i].key]]) {
        if ((best.get(self)?.similarity ?? 0) < similarity) best.set(self, { key: other, similarity });
      }
    }
  }
  return best;
}

/** Same counts as seo_runs findings: critical 35, warning 15, info 5. */
const scoreOf = (findings: SeoFinding[]) =>
  Math.max(0, 100 - findings.reduce((total, f) => total + (f.severity === "critical" ? 35 : f.severity === "warning" ? 15 : 5), 0));

function metaFindings(findings: SeoFinding[], title: string, description: string, focus: string) {
  if (title.length > SEO_LIMITS.titleMax) findings.push({ code: "seo_title_too_long", severity: "warning", message: `Le titre compte ${title.length} caractères : Google le tronquera au-delà d’environ ${SEO_LIMITS.titleMax}.` });
  if (focus && title && !coversKeyword(title, focus)) findings.push({ code: "seo_title_without_keyword", severity: "info", message: `Le titre ne contient pas le mot-clé principal « ${focus} ».` });
  if (!description) findings.push({ code: "seo_description_missing", severity: "warning", message: "Aucune meta description : Google en extraira une du texte, souvent moins engageante." });
  else if (description.length > SEO_LIMITS.descriptionMax) findings.push({ code: "seo_description_too_long", severity: "info", message: `La description compte ${description.length} caractères : elle sera coupée au-delà d’environ ${SEO_LIMITS.descriptionMax}.` });
  else if (description.length < SEO_LIMITS.descriptionMin) findings.push({ code: "seo_description_short", severity: "info", message: `La description ne compte que ${description.length} caractères ; visez ${SEO_LIMITS.descriptionMin} à ${SEO_LIMITS.descriptionMax}.` });
}

// ------------------------------------------------------------------ categories

export type SeoCategoryInput = {
  name: string;
  slug: string;
  description: string | null;
  intro: string | null;
  image_url: string | null;
  seo_title: string | null;
  seo_description: string | null;
  seo_focus_keyword: string | null;
  /** Active products in the category and its sub-categories. */
  activeProducts: number;
};

export type SeoCategoryContext = {
  duplicateTitle?: boolean;
  duplicateFocusKeyword?: boolean;
  /** Name of another category whose text is nearly identical. */
  similarTo?: string | null;
};

/** Minimum words of editorial text that genuinely help a visitor choose (and Google understand) a category. */
export const CATEGORY_INTRO_MIN_WORDS = 120;

export function auditCategorySeo(category: SeoCategoryInput, context: SeoCategoryContext = {}): SeoPageAudit {
  const findings: SeoFinding[] = [];
  const focus = category.seo_focus_keyword?.trim() ?? "";
  // Mirrors the catalogue page metadata: custom SEO title, else "Location {name}".
  const title = category.seo_title?.trim() || `Location ${category.name.toLocaleLowerCase("fr-FR")}`;
  const description = category.seo_description?.trim() || plainText(category.description);
  const introWords = wordCount(plainText(category.intro));

  if (category.activeProducts === 0) findings.push({ code: "category_without_products", severity: "critical", message: "Aucun produit actif : la page est vide et risque d’être traitée comme une « soft 404 »." });
  if (!focus) findings.push({ code: "seo_keywords_missing", severity: "info", message: "Aucun mot-clé principal : la catégorie n’a pas de requête cible identifiée." });
  else if (context.duplicateFocusKeyword) findings.push({ code: "seo_keyword_cannibalization", severity: "warning", message: `Le mot-clé « ${focus} » est aussi ciblé par une autre catégorie : elles se concurrencent.` });
  if (!category.seo_title?.trim()) findings.push({ code: "seo_title_missing", severity: "info", message: `Titre automatique « ${title} » : un titre personnalisé peut préciser l’usage ou le type d’événement.` });
  if (context.duplicateTitle) findings.push({ code: "seo_title_duplicate", severity: "warning", message: "Une autre catégorie utilise le même titre SEO." });
  metaFindings(findings, title, description, focus);
  if (!category.seo_description?.trim() && description.length > SEO_LIMITS.descriptionMax) {
    // Already reported as too long; make the cause explicit.
    findings.push({ code: "category_description_used_as_meta", severity: "info", message: "La description courte sert de meta description et sera tronquée : renseignez une description SEO dédiée." });
  }
  if (introWords === 0) findings.push({ code: "category_intro_missing", severity: "warning", message: "Aucun texte de présentation : la page ne contient que des vignettes produits, peu de contexte pour Google et le visiteur." });
  else if (introWords < CATEGORY_INTRO_MIN_WORDS) findings.push({ code: "category_intro_short", severity: "info", message: `Le texte de présentation ne compte que ${introWords} mots : visez ${CATEGORY_INTRO_MIN_WORDS} mots ou plus (usages, conseils de choix).` });
  if (focus && introWords > 0 && !coversKeyword(`${category.name} ${plainText(category.intro)}`, focus)) findings.push({ code: "content_without_keyword", severity: "info", message: `Le texte de présentation ne mentionne pas « ${focus} ».` });
  if (context.similarTo) findings.push({ code: "content_duplicate", severity: "warning", message: `Texte très proche de celui de la catégorie « ${context.similarTo} » : contenu dupliqué.` });
  if (!category.image_url) findings.push({ code: "image_missing", severity: "info", message: "Aucune image : la page n’a pas de visuel de partage." });

  return { score: scoreOf(findings), findings };
}

// ------------------------------------------------------------------ CMS pages and blog posts

/** Keys of CMS block objects that hold text a visitor reads. Everything else is layout or settings. */
const TEXT_KEYS = new Set(["title", "text", "body", "content", "eyebrow", "subtitle", "question", "answer", "caption", "before_caption", "after_caption", "label", "quote", "description"]);

export type CmsOutline = { text: string; headings: number; internalLinks: number; images: number; imagesWithoutAlt: number };

/** Readable text, heading count, internal links and images of CMS blocks (any block type). */
export function cmsOutline(blocks: unknown): CmsOutline {
  const texts: string[] = [];
  let headings = 0;
  let internalLinks = 0;
  let images = 0;
  let imagesWithoutAlt = 0;
  const visit = (value: unknown, key = "") => {
    if (Array.isArray(value)) {
      if (key === "product_ids") internalLinks += value.length;
      for (const item of value) visit(item, key);
      return;
    }
    if (value && typeof value === "object") {
      const record = value as Record<string, unknown>;
      if ("hidden" in record && record.hidden === true) return;
      if (typeof record.url === "string" && "alt" in record) {
        images++;
        if (typeof record.alt !== "string" || !record.alt.trim()) imagesWithoutAlt++;
      }
      // A titled block renders as a section heading.
      if ("type" in record && typeof record.title === "string" && record.title.trim()) headings++;
      for (const [k, v] of Object.entries(record)) visit(v, k);
      return;
    }
    if (typeof value !== "string" || !value.trim()) return;
    if (key.endsWith("href") && value.startsWith("/")) internalLinks++;
    if (!TEXT_KEYS.has(key)) return;
    texts.push(value);
    headings += (value.match(/^#{2,3} /gm) ?? []).length;
    internalLinks += (value.match(/\]\(\/[^)]*\)/g) ?? []).length + (value.match(/href="\//g) ?? []).length;
  };
  visit(blocks);
  return { text: plainText(texts.join(" ").replace(/[#*_>[\]()]/g, " ")), headings, internalLinks, images, imagesWithoutAlt };
}

export type SeoCmsInput = {
  kind: "page" | "post";
  title: string;
  seo_title?: string | null;
  focus_keyword?: string | null;
  description: string;
  excerpt: string;
  image: { url: string; alt: string } | null;
  blocks: unknown;
};

export type SeoCmsContext = { duplicateTitle?: boolean; similarTo?: string | null };

/** Word counts below which a page brings little to a searcher. Posts compete on depth. */
export const CMS_MIN_WORDS = { page: 150, post: 600 } as const;

export function auditCmsSeo(page: SeoCmsInput, context: SeoCmsContext = {}): SeoPageAudit & { words: number } {
  const findings: SeoFinding[] = [];
  const outline = cmsOutline(page.blocks);
  const focus = page.focus_keyword?.trim() ?? "";
  const title = page.seo_title?.trim() || page.title;
  const description = (page.description || page.excerpt).trim();
  const body = `${page.excerpt} ${outline.text}`;
  const words = wordCount(body);
  const isPost = page.kind === "post";

  if (!focus) findings.push({ code: "search_intent_missing", severity: isPost ? "warning" : "info", message: "Aucun mot-clé principal : la page n’a pas d’objectif de recherche identifiable." });
  if (context.duplicateTitle) findings.push({ code: "seo_title_duplicate", severity: "warning", message: "Une autre page utilise le même titre." });
  if (title.length < SEO_LIMITS.titleMin) findings.push({ code: "seo_title_short", severity: "info", message: `Le titre ne compte que ${title.length} caractères : il peut décrire plus précisément le sujet.` });
  metaFindings(findings, title, description, focus);

  const minWords = CMS_MIN_WORDS[page.kind];
  if (words < minWords) findings.push({ code: "content_thin", severity: isPost ? "warning" : "info", message: `${words} mots de contenu : visez ${minWords} mots ou plus pour couvrir réellement le sujet.` });
  if (focus && words > 0 && !coversKeyword(`${page.title} ${body}`, focus)) findings.push({ code: "content_without_keyword", severity: "info", message: `Le contenu ne mentionne pas « ${focus} ».` });
  if (isPost && outline.headings < 2) findings.push({ code: "content_without_structure", severity: "info", message: "Moins de deux intertitres : un article structuré (H2/H3) se lit et se positionne mieux." });
  if (isPost && page.excerpt.trim().length < 80) findings.push({ code: "intro_weak", severity: "info", message: "Chapô absent ou très court : l’introduction doit annoncer clairement ce que le lecteur va apprendre." });
  if (outline.internalLinks === 0) findings.push({ code: "internal_links_missing", severity: isPost ? "warning" : "info", message: "Aucun lien interne vers le catalogue, une catégorie ou une autre page : le lecteur et Google ne sont guidés nulle part." });
  if (outline.imagesWithoutAlt > 0) findings.push({ code: "image_alt_missing", severity: "info", message: `${outline.imagesWithoutAlt} image(s) sur ${outline.images} sans texte alternatif.` });
  if (!page.image) findings.push({ code: "og_image_missing", severity: "info", message: "Aucune image de partage : l’aperçu sur les réseaux sociaux sera vide." });
  if (context.similarTo) findings.push({ code: "content_duplicate", severity: "warning", message: `Contenu très proche de « ${context.similarTo} » : les deux pages risquent de se concurrencer.` });

  return { score: scoreOf(findings), findings, words };
}
