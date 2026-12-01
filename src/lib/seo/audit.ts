import { createHash } from "node:crypto";

export type SeoFindingSeverity = "info" | "warning" | "critical";

export type SeoFinding = {
  code: string;
  severity: SeoFindingSeverity;
  message: string;
};

export type SeoSuggestion = {
  fieldName: "seo_title" | "seo_description";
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
  features: unknown;
  categories: { name: string; slug: string } | null;
  product_images: { alt: string | null }[];
  updated_at?: string;
};

export type SeoProductAudit = {
  score: number;
  findings: SeoFinding[];
  suggestions: SeoSuggestion[];
};

/** Lengths Google displays without truncation (title ≈ 580 px, description ≈ 920 px). */
export const SEO_LIMITS = { titleMin: 30, titleMax: 60, descriptionMin: 70, descriptionMax: 160 } as const;

/** Finding codes the AI generator is allowed to fix, per field. */
export const SEO_TITLE_CODES = ["seo_title_missing", "seo_title_too_long", "seo_title_short", "seo_title_without_name"];
export const SEO_DESCRIPTION_CODES = ["seo_description_missing", "seo_description_too_long", "seo_description_short"];

const BRAND = "ESIL-LOCATION";

export function plainText(value: string | null | undefined): string {
  return (value ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function fit(value: string, max: number): string {
  const clean = value.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const shortened = clean.slice(0, max - 1);
  const boundary = shortened.lastIndexOf(" ");
  return `${(boundary > max * 0.6 ? shortened.slice(0, boundary) : shortened).trim()}…`;
}

/** Longest catalogue-only title that fits, brand and category dropped first. */
function buildTitle(name: string, category: string): string {
  const candidates = [
    category && `Location ${name} – ${category} | ${BRAND}`,
    category && `Location ${name} | ${category}`,
    `Location ${name} | ${BRAND}`,
    `Location ${name}`,
  ].filter(Boolean) as string[];
  return candidates.find((title) => title.length <= SEO_LIMITS.titleMax) ?? fit(`Location ${name}`, SEO_LIMITS.titleMax);
}

/** Deterministic catalogue-only checks. It never infers stock, delivery, location or product features. */
export function auditProductSeo(product: SeoProductInput): SeoProductAudit {
  const findings: SeoFinding[] = [];
  const suggestions: SeoSuggestion[] = [];
  const category = product.categories?.name?.trim() ?? "";
  const name = product.name.trim();
  const keyword = `location ${name}`.toLocaleLowerCase("fr-FR");
  const customTitle = product.seo_title?.trim() ?? "";
  const customDescription = product.seo_description?.trim() ?? "";

  let titleIssue: string | null = null;
  if (!customTitle) {
    findings.push({ code: "seo_title_missing", severity: "warning", message: "Aucun titre SEO personnalisé : le titre automatique est utilisé." });
    titleIssue = "Titre construit uniquement à partir du nom de la fiche et de sa catégorie.";
  } else if (customTitle.length > SEO_LIMITS.titleMax) {
    findings.push({ code: "seo_title_too_long", severity: "warning", message: `Le titre SEO compte ${customTitle.length} caractères : Google le tronquera au-delà d’environ ${SEO_LIMITS.titleMax}.` });
    titleIssue = `Titre raccourci sous ${SEO_LIMITS.titleMax} caractères pour rester entièrement visible dans Google.`;
  } else if (customTitle.length < SEO_LIMITS.titleMin) {
    findings.push({ code: "seo_title_short", severity: "info", message: `Le titre SEO ne compte que ${customTitle.length} caractères : il reste de la place pour la catégorie ou la marque.` });
    titleIssue = "Titre enrichi avec la catégorie et la marque, sans information inventée.";
  } else if (name.length <= SEO_LIMITS.titleMax - 10 && !customTitle.toLocaleLowerCase("fr-FR").includes(name.toLocaleLowerCase("fr-FR"))) {
    findings.push({ code: "seo_title_without_name", severity: "info", message: "Le titre SEO ne reprend pas le nom exact du matériel, souvent tapé tel quel dans les recherches." });
    titleIssue = "Titre reprenant le nom exact du matériel, principal terme de recherche.";
  }
  if (titleIssue) {
    const candidate = buildTitle(name, category);
    if (candidate !== customTitle) {
      suggestions.push({
        fieldName: "seo_title",
        currentValue: product.seo_title,
        proposedValue: candidate,
        rationale: titleIssue,
        targetKeyword: keyword,
        confidence: 0.86,
        priority: customTitle ? "high" : "normal",
      });
    }
  }

  if (!customDescription) {
    findings.push({ code: "seo_description_missing", severity: "warning", message: "Aucune description SEO personnalisée : la description de la fiche est utilisée en repli." });
    const source = plainText(product.short_description) || plainText(product.description);
    const candidate = source.length >= SEO_LIMITS.descriptionMin
      ? fit(source, SEO_LIMITS.descriptionMax)
      : fit(`${source ? `${source} ` : ""}Location de ${name}${category ? ` (${category.toLocaleLowerCase("fr-FR")})` : ""} : consultez les caractéristiques et demandez un devis personnalisé auprès d’${BRAND}.`, SEO_LIMITS.descriptionMax);
    suggestions.push({
      fieldName: "seo_description",
      currentValue: product.seo_description,
      proposedValue: candidate,
      rationale: source
        ? "Description dérivée du contenu déjà présent sur la fiche, sans ajout de caractéristique."
        : "Texte neutre limité au nom du matériel et à l'action de demande de devis.",
      targetKeyword: keyword,
      confidence: source ? 0.82 : 0.68,
      priority: source ? "normal" : "high",
    });
  } else if (customDescription.length > SEO_LIMITS.descriptionMax) {
    findings.push({ code: "seo_description_too_long", severity: "warning", message: `La description SEO compte ${customDescription.length} caractères : Google la coupera au-delà d’environ ${SEO_LIMITS.descriptionMax}.` });
  } else if (customDescription.length < SEO_LIMITS.descriptionMin) {
    findings.push({ code: "seo_description_short", severity: "info", message: `La description SEO ne compte que ${customDescription.length} caractères ; visez ${SEO_LIMITS.descriptionMin} à ${SEO_LIMITS.descriptionMax}.` });
  }

  const features = Array.isArray(product.features) ? product.features : [];
  if (features.length === 0 && !plainText(product.description)) {
    findings.push({ code: "product_content_thin", severity: "warning", message: "La fiche ne contient ni caractéristiques structurées ni description détaillée." });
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
  return { score: Math.max(0, 100 - penalty), findings, suggestions };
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
