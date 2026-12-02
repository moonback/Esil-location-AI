import { createHash } from "node:crypto";

export type SeoFindingSeverity = "info" | "warning" | "critical";

export type SeoFinding = {
  code: string;
  severity: SeoFindingSeverity;
  message: string;
};

export type SeoFieldName = "seo_title" | "seo_description" | "seo_keywords";

export type SeoSuggestion = {
  fieldName: SeoFieldName;
  currentValue: string | null;
  proposedValue: string;
  rationale: string;
  targetKeyword: string;
  confidence: number;
  priority: "low" | "normal" | "high";
};

export type SeoProductInput = {
  id: string;
  name: string;
  slug: string;
  short_description: string | null;
  description: string | null;
  seo_title: string | null;
  seo_description: string | null;
  /** Optional until the keyword migration is applied everywhere. */
  seo_focus_keyword?: string | null;
  seo_keywords?: string[] | null;
  features: unknown;
  categories: { name: string; slug: string } | null;
  product_images: { alt: string | null }[];
  updated_at?: string;
};

/** Catalogue-wide facts the per-product audit cannot see on its own. */
export type SeoAuditContext = {
  /** Company city from settings, used for local long-tail keywords. */
  city?: string | null;
  /** Another active product uses the same SEO title. */
  duplicateTitle?: boolean;
  /** Another active product targets the same focus keyword. */
  duplicateFocusKeyword?: boolean;
  /** Name of another active product whose description is nearly identical. */
  similarTo?: string | null;
};

export type SeoProductAudit = {
  score: number;
  findings: SeoFinding[];
  suggestions: SeoSuggestion[];
  /** Focus keyword the audit measured against (custom one, else the suggested one). */
  focusKeyword: string;
};

export type SeoKeywordSet = { focus: string; keywords: string[] };

/** Lengths Google displays without truncation (title ≈ 580 px, description ≈ 920 px). */
export const SEO_LIMITS = { titleMin: 30, titleMax: 60, descriptionMin: 70, descriptionMax: 160, contentMinWords: 80, maxKeywords: 15 } as const;

/** Finding codes the AI generator is allowed to fix, per field. */
export const SEO_TITLE_CODES = ["seo_title_missing", "seo_title_too_long", "seo_title_short", "seo_title_without_keyword", "seo_title_duplicate"];
export const SEO_DESCRIPTION_CODES = ["seo_description_missing", "seo_description_too_long", "seo_description_short", "seo_description_without_keyword"];
export const SEO_KEYWORD_CODES = ["seo_keywords_missing", "seo_long_tail_missing", "seo_keyword_cannibalization"];

const BRAND = "ESIL-LOCATION";

/** Event contexts recognised in (normalised) catalogue text, and how searchers phrase them. */
const EVENT_TERMS: { match: string; phrase: string }[] = [
  { match: "mariages?", phrase: "mariage" },
  { match: "anniversaires?", phrase: "anniversaire" },
  { match: "seminaires?", phrase: "séminaire" },
  { match: "baptemes?", phrase: "baptême" },
  { match: "communions?", phrase: "communion" },
  { match: "galas?", phrase: "soirée de gala" },
  { match: "salons? (?:professionnels?|d exposition)", phrase: "salon professionnel" },
  { match: "festivals?", phrase: "festival" },
  { match: "concerts?", phrase: "concert" },
  { match: "kermesses?", phrase: "kermesse" },
  { match: "receptions?", phrase: "réception" },
  { match: "(?:soirees?|evenements?) d entreprises?", phrase: "soirée d'entreprise" },
  { match: "team building", phrase: "team building" },
];

/** Words that carry no search meaning when checking whether a text covers a keyword. */
const STOP_WORDS = new Set(["location", "louer", "loue", "de", "des", "du", "la", "le", "les", "pour", "en", "a", "au", "aux", "et", "un", "une", "sur", "d", "l"]);

export function plainText(value: string | null | undefined): string {
  return (value ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/** Lowercase, accent-free, punctuation-free text for keyword matching. */
export function normalizeForMatch(value: string): string {
  return value
    .toLocaleLowerCase("fr-FR")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const stem = (word: string) => word.length > 3 ? word.replace(/(s|x)$/, "") : word;

/** True when every meaningful word of the keyword appears in the text (plural-tolerant, any order). */
export function coversKeyword(text: string, keyword: string): boolean {
  const words = new Set(normalizeForMatch(text).split(" ").map(stem));
  const required = normalizeForMatch(keyword).split(" ").filter((word) => word.length > 1 && !STOP_WORDS.has(word));
  return required.length > 0 && required.every((word) => words.has(stem(word)));
}

/** Long-tail = 4+ words: lower volume, higher intent, less competition. */
export function isLongTail(keyword: string): boolean {
  return normalizeForMatch(keyword).split(" ").filter(Boolean).length >= 4;
}

/** Serialised keyword set stored in seo_proposals (null when the product has none). */
export function keywordSetValue(focus: string | null | undefined, keywords: string[] | null | undefined): string | null {
  const cleanFocus = focus?.trim() ?? "";
  const cleanKeywords = (keywords ?? []).map((keyword) => keyword.trim()).filter(Boolean);
  if (!cleanFocus && cleanKeywords.length === 0) return null;
  // seo_proposals.proposed_value is capped at 300 chars in the database: drop the least important (last) keywords to fit.
  let value = JSON.stringify({ focus: cleanFocus, keywords: cleanKeywords } satisfies SeoKeywordSet);
  while (value.length > 300 && cleanKeywords.length) {
    cleanKeywords.pop();
    value = JSON.stringify({ focus: cleanFocus, keywords: cleanKeywords } satisfies SeoKeywordSet);
  }
  return value;
}

export function parseKeywordSet(value: string | null | undefined): SeoKeywordSet | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Partial<SeoKeywordSet>;
    if (typeof parsed.focus !== "string" || !Array.isArray(parsed.keywords)) return null;
    return { focus: parsed.focus, keywords: parsed.keywords.filter((item): item is string => typeof item === "string") };
  } catch {
    return null;
  }
}

/** Shortens text at a word boundary (meta descriptions, titles). */
export function fit(value: string, max: number): string {
  const clean = value.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const shortened = clean.slice(0, max - 1);
  const boundary = shortened.lastIndexOf(" ");
  return `${(boundary > max * 0.6 ? shortened.slice(0, boundary) : shortened).trim()}…`;
}

const capitalize = (value: string) => value.charAt(0).toLocaleUpperCase("fr-FR") + value.slice(1);

/**
 * Keyword research from catalogue facts only: transactional head term, category term,
 * local terms (company city) and long-tail event contexts actually mentioned on the page.
 */
export function suggestKeywords(product: SeoProductInput, context: SeoAuditContext = {}): SeoKeywordSet {
  const name = product.name.trim().toLocaleLowerCase("fr-FR");
  const category = product.categories?.name?.trim().toLocaleLowerCase("fr-FR") ?? "";
  const city = context.city?.trim().toLocaleLowerCase("fr-FR") ?? "";
  const pageText = normalizeForMatch([product.name, plainText(product.short_description), plainText(product.description)].join(" "));
  const focus = `location ${name}`;
  const events = EVENT_TERMS.filter((term) => new RegExp(`\\b(?:${term.match})\\b`).test(pageText)).slice(0, 4);
  const candidates = [
    `louer ${name}`,
    category && !coversKeyword(name, category) ? `location ${category}` : "",
    ...events.map((event) => `location ${name} pour ${event.phrase}`),
    city ? `location ${name} ${city}` : "",
    city && category ? `location ${category} ${city}` : "",
    ...events.slice(0, 2).map((event) => category ? `location ${category} ${event.phrase}` : ""),
  ];
  const seen = new Set([normalizeForMatch(focus)]);
  const keywords: string[] = [];
  for (const candidate of candidates) {
    const key = normalizeForMatch(candidate);
    if (!candidate || candidate.length > 80 || seen.has(key)) continue;
    seen.add(key);
    keywords.push(candidate);
  }
  return { focus: fit(focus, 80), keywords: keywords.slice(0, 10) };
}

/** Title front-loading the focus keyword, brand and category dropped first when space runs out. */
function buildTitle(focus: string, name: string, category: string): string {
  const head = coversKeyword(focus, name) ? capitalize(focus) : `${capitalize(focus)} – ${name}`;
  const candidates = [
    category && !coversKeyword(head, category) && `${head} – ${category} | ${BRAND}`,
    category && !coversKeyword(head, category) && `${head} | ${category}`,
    `${head} | ${BRAND}`,
    head,
  ].filter(Boolean) as string[];
  return candidates.find((title) => title.length <= SEO_LIMITS.titleMax) ?? fit(head, SEO_LIMITS.titleMax);
}

/** Deterministic catalogue-only checks. It never infers stock, delivery, location or product features. */
export function auditProductSeo(product: SeoProductInput, context: SeoAuditContext = {}): SeoProductAudit {
  const findings: SeoFinding[] = [];
  const suggestions: SeoSuggestion[] = [];
  const category = product.categories?.name?.trim() ?? "";
  const name = product.name.trim();
  const suggested = suggestKeywords(product, context);
  const customFocus = product.seo_focus_keyword?.trim() ?? "";
  const customKeywords = (product.seo_keywords ?? []).map((keyword) => keyword.trim()).filter(Boolean);
  const focus = customFocus || suggested.focus;
  const customTitle = product.seo_title?.trim() ?? "";
  const customDescription = product.seo_description?.trim() ?? "";
  const body = [plainText(product.short_description), plainText(product.description)].join(" ").trim();

  // --- Keyword strategy -------------------------------------------------------------
  let keywordIssue: string | null = null;
  if (!customFocus) {
    findings.push({ code: "seo_keywords_missing", severity: "warning", message: "Aucun mot-clé principal défini : la fiche n’a pas de requête cible claire." });
    keywordIssue = "Mots-clés issus du nom, de la catégorie et des usages cités sur la fiche (intention « location »).";
  } else if (context.duplicateFocusKeyword) {
    findings.push({ code: "seo_keyword_cannibalization", severity: "warning", message: `Le mot-clé « ${customFocus} » est aussi ciblé par une autre fiche : elles se concurrencent dans Google.` });
    keywordIssue = "Mot-clé principal rendu unique avec le nom exact du matériel pour éviter la cannibalisation.";
  } else if (!customKeywords.some(isLongTail)) {
    findings.push({ code: "seo_long_tail_missing", severity: "info", message: "Aucun mot-clé de longue traîne (4 mots ou plus) : ces requêtes précises convertissent mieux et sont moins concurrentielles." });
    keywordIssue = "Ajout de requêtes de longue traîne fondées sur les usages et la localisation réelle.";
  }
  if (keywordIssue) {
    const proposedFocus = context.duplicateFocusKeyword || !customFocus ? suggested.focus : customFocus;
    const merged = [...customKeywords, ...suggested.keywords].filter((keyword, index, all) =>
      normalizeForMatch(keyword) !== normalizeForMatch(proposedFocus) &&
      all.findIndex((other) => normalizeForMatch(other) === normalizeForMatch(keyword)) === index,
    ).slice(0, SEO_LIMITS.maxKeywords);
    const proposed = keywordSetValue(proposedFocus, merged);
    const current = keywordSetValue(product.seo_focus_keyword, product.seo_keywords);
    if (proposed && proposed !== current) {
      suggestions.push({
        fieldName: "seo_keywords",
        currentValue: current,
        proposedValue: proposed,
        rationale: keywordIssue,
        targetKeyword: proposedFocus,
        confidence: 0.8,
        priority: customFocus ? "normal" : "high",
      });
    }
  }

  // --- Title -----------------------------------------------------------------------
  let titleIssue: string | null = null;
  if (!customTitle) {
    findings.push({ code: "seo_title_missing", severity: "warning", message: "Aucun titre SEO personnalisé : le titre automatique est utilisé." });
    titleIssue = "Titre commençant par le mot-clé principal, complété par la catégorie et la marque.";
  } else if (customTitle.length > SEO_LIMITS.titleMax) {
    findings.push({ code: "seo_title_too_long", severity: "warning", message: `Le titre SEO compte ${customTitle.length} caractères : Google le tronquera au-delà d’environ ${SEO_LIMITS.titleMax}.` });
    titleIssue = `Titre raccourci sous ${SEO_LIMITS.titleMax} caractères pour rester entièrement visible dans Google.`;
  } else if (context.duplicateTitle) {
    findings.push({ code: "seo_title_duplicate", severity: "warning", message: "Une autre fiche utilise exactement le même titre SEO : Google ne sait pas laquelle afficher." });
    titleIssue = "Titre rendu unique grâce au nom exact du matériel.";
  } else if (customTitle.length < SEO_LIMITS.titleMin) {
    findings.push({ code: "seo_title_short", severity: "info", message: `Le titre SEO ne compte que ${customTitle.length} caractères : il reste de la place pour la catégorie ou la marque.` });
    titleIssue = "Titre enrichi avec la catégorie et la marque, sans information inventée.";
  } else if (!coversKeyword(customTitle, focus)) {
    findings.push({ code: "seo_title_without_keyword", severity: "info", message: `Le titre SEO ne contient pas le mot-clé principal « ${focus} », premier signal de pertinence pour Google.` });
    titleIssue = "Titre reprenant le mot-clé principal en tête.";
  }
  if (titleIssue) {
    const candidate = buildTitle(focus, name, category);
    if (candidate !== customTitle) {
      suggestions.push({
        fieldName: "seo_title",
        currentValue: product.seo_title,
        proposedValue: candidate,
        rationale: titleIssue,
        targetKeyword: focus,
        confidence: 0.86,
        priority: customTitle ? "high" : "normal",
      });
    }
  }

  // --- Meta description ------------------------------------------------------------
  if (!customDescription) {
    findings.push({ code: "seo_description_missing", severity: "warning", message: "Aucune description SEO personnalisée : la description de la fiche est utilisée en repli." });
    const source = plainText(product.short_description) || plainText(product.description);
    const lead = coversKeyword(source, focus) ? "" : `${capitalize(focus)}. `;
    const cta = ` Demandez votre devis personnalisé auprès d’${BRAND}.`;
    const candidate = source.length >= SEO_LIMITS.descriptionMin
      ? fit(`${lead}${source}`, SEO_LIMITS.descriptionMax)
      : fit(`${lead}${source ? `${source} ` : ""}${category ? `${capitalize(category.toLocaleLowerCase("fr-FR"))} à louer pour vos événements.` : ""}${cta}`, SEO_LIMITS.descriptionMax);
    suggestions.push({
      fieldName: "seo_description",
      currentValue: product.seo_description,
      proposedValue: candidate,
      rationale: source
        ? "Description dérivée du contenu de la fiche, avec le mot-clé principal dès le début."
        : "Texte neutre limité au mot-clé, à la catégorie et à l'action de demande de devis.",
      targetKeyword: focus,
      confidence: source ? 0.82 : 0.68,
      priority: source ? "normal" : "high",
    });
  } else if (customDescription.length > SEO_LIMITS.descriptionMax) {
    findings.push({ code: "seo_description_too_long", severity: "warning", message: `La description SEO compte ${customDescription.length} caractères : Google la coupera au-delà d’environ ${SEO_LIMITS.descriptionMax}.` });
  } else if (customDescription.length < SEO_LIMITS.descriptionMin) {
    findings.push({ code: "seo_description_short", severity: "info", message: `La description SEO ne compte que ${customDescription.length} caractères ; visez ${SEO_LIMITS.descriptionMin} à ${SEO_LIMITS.descriptionMax}.` });
  } else if (!coversKeyword(customDescription, focus)) {
    findings.push({ code: "seo_description_without_keyword", severity: "info", message: `La description SEO ne reprend pas le mot-clé « ${focus} » : Google le met en gras quand il correspond à la recherche.` });
  }

  // --- On-page content -------------------------------------------------------------
  const features = Array.isArray(product.features) ? product.features : [];
  const descriptionWords = plainText(product.description).split(" ").filter(Boolean).length;
  if (features.length === 0 && descriptionWords === 0) {
    findings.push({ code: "product_content_thin", severity: "warning", message: "La fiche ne contient ni caractéristiques structurées ni description détaillée." });
  } else if (descriptionWords > 0 && descriptionWords < SEO_LIMITS.contentMinWords) {
    findings.push({ code: "product_content_short", severity: "info", message: `La description ne compte que ${descriptionWords} mots : un texte de ${SEO_LIMITS.contentMinWords} mots ou plus, décrivant usages et caractéristiques, se positionne mieux.` });
  }
  if (body && !coversKeyword(`${name} ${body}`, focus)) {
    findings.push({ code: "content_without_keyword", severity: "info", message: `Le texte de la fiche ne mentionne pas « ${focus} » : intégrez-le naturellement dans la description.` });
  }
  if (context.similarTo) {
    findings.push({ code: "content_duplicate", severity: "warning", message: `Description très proche de celle de « ${context.similarTo} » : rédigez un texte propre à ce matériel (usages, caractéristiques réelles).` });
  }

  const images = product.product_images;
  const missingAlt = images.filter((image) => !image.alt?.trim()).length;
  if (images.length === 0) {
    findings.push({ code: "image_missing", severity: "warning", message: "La fiche n’a aucune image : elle ne peut pas apparaître dans Google Images ni dans les aperçus de partage." });
  } else if (missingAlt > 0) {
    findings.push({
      code: "image_alt_missing",
      severity: missingAlt === images.length ? "warning" : "info",
      message: `${missingAlt} image(s) sur ${images.length} sans texte alternatif.`,
    });
  }

  const penalty = findings.reduce((total, finding) => total + (finding.severity === "critical" ? 35 : finding.severity === "warning" ? 15 : 5), 0);
  return { score: Math.max(0, 100 - penalty), findings, suggestions, focusKeyword: focus };
}

/**
 * Stable fingerprint of every catalogue fact used by a metadata proposal.
 * Excludes updated_at and seo_* so validating one field does not invalidate the other field's proposal.
 */
export function hashSeoProductSource(product: SeoProductInput): string {
  const source = {
    name: product.name,
    slug: product.slug,
    short_description: product.short_description,
    description: product.description,
    features: product.features,
    category: product.categories?.name ?? null,
  };
  return createHash("sha256").update(JSON.stringify(source)).digest("hex");
}
