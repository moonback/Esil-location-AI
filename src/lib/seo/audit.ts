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

function plainText(value: string | null): string {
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

/** Deterministic catalogue-only checks. It never infers stock, delivery, location or product features. */
export function auditProductSeo(product: SeoProductInput): SeoProductAudit {
  const findings: SeoFinding[] = [];
  const suggestions: SeoSuggestion[] = [];
  const category = product.categories?.name?.trim() ?? "";
  const keyword = `location ${product.name}`.toLocaleLowerCase("fr-FR");
  const effectiveTitle = product.seo_title?.trim() || `Location ${product.name}`;
  const effectiveDescription = product.seo_description?.trim() || plainText(product.short_description) ||
    `Location ${product.name}${category ? ` — ${category.toLocaleLowerCase("fr-FR")}` : ""}. Consultez les caractéristiques et demandez un devis personnalisé.`;

  if (!product.seo_title?.trim()) {
    findings.push({ code: "seo_title_missing", severity: "warning", message: "Aucun titre SEO personnalisé : le titre automatique est utilisé." });
    const candidate = fit(`Location ${product.name}${category ? ` | ${category}` : " | ESIL-LOCATION"}`, 70);
    suggestions.push({
      fieldName: "seo_title",
      currentValue: product.seo_title,
      proposedValue: candidate,
      rationale: "Titre construit uniquement à partir du nom de la fiche et de sa catégorie.",
      targetKeyword: keyword,
      confidence: 0.86,
      priority: "normal",
    });
  } else if (effectiveTitle.length > 70) {
    findings.push({ code: "seo_title_too_long", severity: "warning", message: `Le titre SEO compte ${effectiveTitle.length} caractères (maximum conseillé : 70).` });
  }

  if (!product.seo_description?.trim()) {
    findings.push({ code: "seo_description_missing", severity: "warning", message: "Aucune description SEO personnalisée : la description de la fiche est utilisée en repli." });
    const source = plainText(product.short_description) || plainText(product.description);
    const candidate = source
      ? fit(source, 160)
      : fit(`Location de ${product.name}${category ? ` (${category.toLocaleLowerCase("fr-FR")})` : ""}. Consultez les caractéristiques et demandez un devis personnalisé auprès d’ESIL-LOCATION.`, 160);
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
  } else if (effectiveDescription.length > 170) {
    findings.push({ code: "seo_description_too_long", severity: "warning", message: `La description SEO compte ${effectiveDescription.length} caractères (maximum conseillé : 170).` });
  } else if (effectiveDescription.length < 70) {
    findings.push({ code: "seo_description_short", severity: "info", message: "La description SEO est courte ; vérifiez qu’elle décrit suffisamment la fiche." });
  }

  const features = Array.isArray(product.features) ? product.features : [];
  if (features.length === 0 && !plainText(product.description)) {
    findings.push({ code: "product_content_thin", severity: "warning", message: "La fiche ne contient ni caractéristiques structurées ni description détaillée." });
  }

  if (product.product_images.length > 0 && product.product_images.every((image) => !image.alt?.trim())) {
    findings.push({ code: "image_alt_missing", severity: "info", message: "Aucune image de la fiche ne possède de texte alternatif." });
  }

  const penalty = findings.reduce((total, finding) => total + (finding.severity === "critical" ? 35 : finding.severity === "warning" ? 15 : 5), 0);
  return { score: Math.max(0, 100 - penalty), findings, suggestions };
}

/** Stable fingerprint of every catalogue fact used by a metadata proposal. */
export function hashSeoProductSource(product: SeoProductInput): string {
  const source = {
    name: product.name,
    slug: product.slug,
    short_description: product.short_description,
    description: product.description,
    features: product.features,
    category: product.categories?.name ?? null,
    updated_at: product.updated_at ?? null,
  };
  return createHash("sha256").update(JSON.stringify(source)).digest("hex");
}
