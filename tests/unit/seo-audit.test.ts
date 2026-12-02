import { describe, expect, it } from "vitest";
import {
  auditProductSeo,
  coversKeyword,
  hashSeoProductSource,
  isLongTail,
  keywordSetValue,
  parseKeywordSet,
  SEO_LIMITS,
  suggestKeywords,
  type SeoProductInput,
} from "@/lib/seo/audit";

const product = (overrides: Partial<SeoProductInput> = {}): SeoProductInput => ({
  id: "product-1",
  name: "Chaise pliante blanche",
  slug: "chaise-pliante-blanche",
  short_description: "Chaise pliante blanche pour vos réceptions et événements.",
  description: null,
  seo_title: null,
  seo_description: null,
  seo_focus_keyword: null,
  seo_keywords: [],
  features: [{ label: "Couleur", value: "Blanc" }],
  categories: { name: "Mobilier", slug: "mobilier" },
  product_images: [{ alt: null }],
  ...overrides,
});

const optimised = {
  seo_title: "Location chaise pliante blanche | Mobilier",
  seo_description: "Louez une chaise pliante blanche pour aménager vos réceptions et événements. Demandez votre devis personnalisé.",
  seo_focus_keyword: "location chaise pliante blanche",
  seo_keywords: ["louer chaise pliante blanche", "location chaise pliante blanche pour réception"],
  product_images: [{ alt: "Chaise pliante blanche" }],
};

describe("auditProductSeo", () => {
  it("propose mots-clés, titre et description à partir des seules données catalogue", () => {
    const result = auditProductSeo(product());
    expect(result.suggestions.map((item) => item.fieldName)).toEqual(["seo_keywords", "seo_title", "seo_description"]);
    expect(result.suggestions[1].proposedValue).toMatch(/^Location chaise pliante blanche/);
    expect(result.suggestions[2].proposedValue).toMatch(/chaise pliante blanche/i);
    expect(result.findings.some((item) => item.code === "image_alt_missing")).toBe(true);
  });

  it("ne remplace pas une fiche déjà optimisée", () => {
    const result = auditProductSeo(product(optimised));
    expect(result.findings).toHaveLength(0);
    expect(result.suggestions).toHaveLength(0);
    expect(result.score).toBe(100);
  });

  it("ne fabrique pas de caractéristiques quand la fiche est vide", () => {
    const result = auditProductSeo(product({ short_description: null, description: null, features: [] }));
    const description = result.suggestions.find((item) => item.fieldName === "seo_description");
    expect(description?.proposedValue).not.toMatch(/dimensions|matière|capacité|stock/i);
    expect(result.findings.some((item) => item.code === "product_content_thin")).toBe(true);
  });

  it("respecte les limites de longueur des métadonnées proposées", () => {
    const result = auditProductSeo(product({ name: "Matériel événementiel très long ".repeat(5) }));
    expect(result.suggestions.find((item) => item.fieldName === "seo_title")?.proposedValue.length).toBeLessThanOrEqual(SEO_LIMITS.titleMax);
    expect(result.suggestions.find((item) => item.fieldName === "seo_description")?.proposedValue.length).toBeLessThanOrEqual(SEO_LIMITS.descriptionMax);
  });

  it("propose un titre plus court quand le titre existant dépasse la limite", () => {
    const result = auditProductSeo(product({ ...optimised, seo_title: "Location chaise pliante blanche pour mariages, séminaires et réceptions en extérieur" }));
    const title = result.suggestions.find((item) => item.fieldName === "seo_title");
    expect(result.findings.some((item) => item.code === "seo_title_too_long")).toBe(true);
    expect(title?.proposedValue.length).toBeLessThanOrEqual(SEO_LIMITS.titleMax);
    expect(title?.proposedValue).toMatch(/chaise pliante blanche/i);
  });

  it("signale les titres trop courts ou sans le mot-clé principal", () => {
    expect(auditProductSeo(product({ ...optimised, seo_title: "Chaise blanche" })).findings.map((item) => item.code)).toContain("seo_title_short");
    expect(auditProductSeo(product({ ...optimised, seo_title: "Mobilier de réception à louer pour vos événements" })).findings.map((item) => item.code)).toContain("seo_title_without_keyword");
  });

  it("détecte la cannibalisation et les titres en double sur le catalogue", () => {
    const result = auditProductSeo(product(optimised), { duplicateTitle: true, duplicateFocusKeyword: true });
    const codes = result.findings.map((item) => item.code);
    expect(codes).toContain("seo_title_duplicate");
    expect(codes).toContain("seo_keyword_cannibalization");
  });

  it("demande de la longue traîne quand il n'y a que des mots-clés courts", () => {
    const result = auditProductSeo(product({ ...optimised, seo_keywords: ["louer chaise"] }));
    expect(result.findings.map((item) => item.code)).toContain("seo_long_tail_missing");
    const keywords = parseKeywordSet(result.suggestions.find((item) => item.fieldName === "seo_keywords")?.proposedValue);
    expect(keywords?.keywords.some(isLongTail)).toBe(true);
  });

  it("compte les images sans texte alternatif et les fiches sans image", () => {
    const partial = auditProductSeo(product({ product_images: [{ alt: "Chaise" }, { alt: null }] }));
    expect(partial.findings.find((item) => item.code === "image_alt_missing")?.severity).toBe("info");
    expect(auditProductSeo(product({ product_images: [] })).findings.map((item) => item.code)).toContain("image_missing");
  });
});

describe("suggestKeywords", () => {
  it("construit la longue traîne uniquement avec les usages et la ville réellement connus", () => {
    const result = suggestKeywords(product({ description: "<p>Idéale pour les mariages et anniversaires.</p>" }), { city: "Paris" });
    expect(result.focus).toBe("location chaise pliante blanche");
    expect(result.keywords).toContain("location chaise pliante blanche pour mariage");
    expect(result.keywords).toContain("location chaise pliante blanche paris");
    expect(result.keywords.join(" ")).not.toMatch(/séminaire|baptême|lyon/);
  });

  it("n'invente pas de ville sans réglage société", () => {
    expect(suggestKeywords(product()).keywords.join(" ")).not.toMatch(/paris/);
  });
});

describe("keywordSetValue", () => {
  it("drops trailing keywords to fit the 300-char proposal limit", () => {
    const keywords = Array.from({ length: 15 }, (_, i) => `location pack coupe du monde ecran géant ${i}`);
    const value = keywordSetValue("location pack coupe du monde - ecran géant match foot", keywords)!;
    expect(value.length).toBeLessThanOrEqual(300);
    expect(parseKeywordSet(value)?.keywords).toEqual(keywords.slice(0, parseKeywordSet(value)!.keywords.length));
  });
});

describe("coversKeyword", () => {
  it("tolère accents, pluriels et ordre des mots, ignore les mots vides", () => {
    expect(coversKeyword("Louez nos chaises pliantes blanches", "location chaise pliante blanche")).toBe(true);
    expect(coversKeyword("Évènement à Créteil", "evenement creteil")).toBe(true);
    expect(coversKeyword("Table ronde", "location chaise")).toBe(false);
  });
});

describe("hashSeoProductSource", () => {
  it("ignore updated_at et les champs SEO pour qu'une validation n'invalide pas l'autre proposition", () => {
    const base = product({ updated_at: "2026-12-01T10:00:00Z" });
    const afterApplied = { ...base, seo_title: "Location Chaise pliante blanche | Mobilier", seo_focus_keyword: "location chaise", updated_at: "2026-12-01T11:00:00Z" };
    expect(hashSeoProductSource(afterApplied)).toBe(hashSeoProductSource(base));
    expect(hashSeoProductSource({ ...base, name: "Chaise pliante noire" })).not.toBe(hashSeoProductSource(base));
  });
});
