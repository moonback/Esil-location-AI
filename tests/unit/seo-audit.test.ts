import { describe, expect, it } from "vitest";
import { auditProductSeo, type SeoProductInput } from "@/lib/seo/audit";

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
    expect(result.suggestions.find((item) => item.fieldName === "seo_title")?.proposedValue.length).toBeLessThanOrEqual(70);
    expect(result.suggestions.find((item) => item.fieldName === "seo_description")?.proposedValue.length).toBeLessThanOrEqual(160);
  });
});
