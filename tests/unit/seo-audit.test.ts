import { describe, expect, it } from "vitest";
import { auditProductSeo, hashSeoProductSource, SEO_LIMITS, type SeoProductInput } from "@/lib/seo/audit";

const product = (overrides: Partial<SeoProductInput> = {}): SeoProductInput => ({
  id: "product-1",
  name: "Chaise pliante blanche",
  slug: "chaise-pliante-blanche",
  short_description: "Chaise pliante blanche pour vos réceptions et événements.",
  description: null,
  seo_title: null,
  seo_description: null,
  features: [{ label: "Couleur", value: "Blanc" }],
  categories: { name: "Mobilier", slug: "mobilier" },
  product_images: [{ alt: null }],
  ...overrides,
});

describe("auditProductSeo", () => {
  it("propose des métadonnées dédiées à partir des seules données catalogue", () => {
    const result = auditProductSeo(product());
    expect(result.suggestions.map((item) => item.fieldName)).toEqual(["seo_title", "seo_description"]);
    expect(result.suggestions[0].proposedValue).toContain("Chaise pliante blanche");
    expect(result.suggestions[1].proposedValue).toContain("Chaise pliante blanche");
    expect(result.findings.some((item) => item.code === "image_alt_missing")).toBe(true);
  });

  it("ne remplace pas les métadonnées déjà renseignées", () => {
    const result = auditProductSeo(product({
      seo_title: "Location chaise pliante blanche | Mobilier",
      seo_description: "Louez une chaise pliante blanche pour aménager vos réceptions et événements. Demandez votre devis personnalisé.",
      product_images: [{ alt: "Chaise pliante blanche" }],
    }));
    expect(result.suggestions).toHaveLength(0);
    expect(result.findings).toHaveLength(0);
    expect(result.score).toBe(100);
  });

  it("ne fabrique pas de caractéristiques quand la fiche est vide", () => {
    const result = auditProductSeo(product({ short_description: null, description: null, features: [] }));
    expect(result.suggestions[1].proposedValue).not.toMatch(/dimensions|matière|capacité|stock/i);
    expect(result.findings.some((item) => item.code === "product_content_thin")).toBe(true);
  });

  it("respecte les limites de longueur des métadonnées proposées", () => {
    const result = auditProductSeo(product({ name: "Matériel événementiel très long ".repeat(5) }));
    expect(result.suggestions.find((item) => item.fieldName === "seo_title")?.proposedValue.length).toBeLessThanOrEqual(SEO_LIMITS.titleMax);
    expect(result.suggestions.find((item) => item.fieldName === "seo_description")?.proposedValue.length).toBeLessThanOrEqual(SEO_LIMITS.descriptionMax);
  });

  it("propose un titre plus court quand le titre existant dépasse la limite", () => {
    const result = auditProductSeo(product({ seo_title: "Location chaise pliante blanche pour mariages, séminaires et réceptions en extérieur" }));
    const title = result.suggestions.find((item) => item.fieldName === "seo_title");
    expect(result.findings.some((item) => item.code === "seo_title_too_long")).toBe(true);
    expect(title?.proposedValue.length).toBeLessThanOrEqual(SEO_LIMITS.titleMax);
    expect(title?.proposedValue).toContain("Chaise pliante blanche");
  });

  it("signale les titres trop courts ou sans le nom du matériel", () => {
    expect(auditProductSeo(product({ seo_title: "Chaise blanche" })).findings.map((item) => item.code)).toContain("seo_title_short");
    expect(auditProductSeo(product({ seo_title: "Mobilier de réception à louer pour vos événements" })).findings.map((item) => item.code)).toContain("seo_title_without_name");
  });

  it("compte les images sans texte alternatif et les fiches sans image", () => {
    const partial = auditProductSeo(product({ product_images: [{ alt: "Chaise" }, { alt: null }] }));
    expect(partial.findings.find((item) => item.code === "image_alt_missing")?.severity).toBe("info");
    expect(auditProductSeo(product({ product_images: [] })).findings.map((item) => item.code)).toContain("image_missing");
  });
});

describe("hashSeoProductSource", () => {
  it("ignore updated_at et les champs SEO pour qu'une validation n'invalide pas l'autre proposition", () => {
    const base = product({ updated_at: "2026-12-01T10:00:00Z" });
    const afterTitleApplied = { ...base, seo_title: "Location Chaise pliante blanche | Mobilier", updated_at: "2026-12-01T11:00:00Z" };
    expect(hashSeoProductSource(afterTitleApplied)).toBe(hashSeoProductSource(base));
    expect(hashSeoProductSource({ ...base, name: "Chaise pliante noire" })).not.toBe(hashSeoProductSource(base));
  });
});
