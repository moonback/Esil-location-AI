import { describe, expect, it } from "vitest";
import { auditProductSeo, type SeoProductInput } from "@/lib/seo/audit";
import { contentSchema, readContent } from "@/lib/cms/schema";
import {
  auditCategorySeo,
  auditCmsSeo,
  cmsOutline,
  contentSimilarity,
  findNearDuplicates,
  type SeoCategoryInput,
} from "@/lib/seo/page-audit";

const words = (n: number, seed = "mot") => Array.from({ length: n }, (_, i) => `${seed}${i}`).join(" ");
const codes = (findings: { code: string }[]) => findings.map((f) => f.code);

const category = (overrides: Partial<SeoCategoryInput> = {}): SeoCategoryInput => ({
  name: "Tables de réception",
  slug: "tables-de-reception",
  description: "Tables rondes et rectangulaires pour vos réceptions, mariages et séminaires.",
  intro: words(150),
  image_url: "https://example.test/tables.jpg",
  seo_title: "Location tables de réception | ESIL-LOCATION",
  seo_description: "Location de tables de réception rondes et rectangulaires pour mariages, séminaires et repas associatifs. Devis personnalisé.",
  seo_focus_keyword: "location tables de réception",
  activeProducts: 4,
  ...overrides,
});

describe("contentSimilarity / findNearDuplicates", () => {
  it("scores identical texts 1 and unrelated texts 0", () => {
    const text = words(40);
    expect(contentSimilarity(text, text)).toBe(1);
    expect(contentSimilarity(words(40, "a"), words(40, "b"))).toBe(0);
  });

  it("pairs near-duplicates both ways and ignores short texts", () => {
    const base = words(60);
    const result = findNearDuplicates([
      { key: "a", text: base },
      { key: "b", text: `${base} variante` },
      { key: "c", text: words(60, "autre") },
      { key: "d", text: "trop court" },
    ]);
    expect(result.get("a")?.key).toBe("b");
    expect(result.get("b")?.key).toBe("a");
    expect(result.has("c")).toBe(false);
    expect(result.has("d")).toBe(false);
  });
});

describe("auditCategorySeo", () => {
  it("gives a complete category a perfect score", () => {
    const audit = auditCategorySeo(category({ intro: `Nos tables de réception : ${words(150)}` }));
    expect(audit.findings).toEqual([]);
    expect(audit.score).toBe(100);
  });

  it("flags an empty category as critical (soft 404 risk)", () => {
    const audit = auditCategorySeo(category({ activeProducts: 0 }));
    expect(audit.findings.find((f) => f.code === "category_without_products")?.severity).toBe("critical");
  });

  it("flags missing editorial text and metadata", () => {
    const audit = auditCategorySeo(category({ intro: null, seo_title: null, seo_description: null, description: null, seo_focus_keyword: null }));
    expect(codes(audit.findings)).toEqual(expect.arrayContaining(["category_intro_missing", "seo_title_missing", "seo_description_missing", "seo_keywords_missing"]));
  });

  it("explains a long description used as meta description", () => {
    const audit = auditCategorySeo(category({ seo_description: null, description: "x ".repeat(120) }));
    expect(codes(audit.findings)).toEqual(expect.arrayContaining(["seo_description_too_long", "category_description_used_as_meta"]));
  });

  it("reports cannibalisation and duplicate content from the catalogue context", () => {
    const audit = auditCategorySeo(category(), { duplicateFocusKeyword: true, duplicateTitle: true, similarTo: "Mobilier" });
    expect(codes(audit.findings)).toEqual(expect.arrayContaining(["seo_keyword_cannibalization", "seo_title_duplicate", "content_duplicate"]));
  });
});

describe("cmsOutline", () => {
  it("collects readable text, headings, internal links and images without alt", () => {
    const outline = cmsOutline([
      { id: "1", type: "text", title: "Bien choisir", body: "## Les chaises\nVoir [le catalogue](/catalogue).", hidden: false },
      { id: "2", type: "cta", title: "Devis", cta_href: "/demande-de-devis", hidden: false },
      { id: "3", type: "gallery", title: "", images: [{ url: "https://x.test/a.jpg", alt: "" }, { url: "https://x.test/b.jpg", alt: "Salle" }], hidden: false },
      { id: "4", type: "text", title: "Masqué", body: "secret", hidden: true },
    ]);
    expect(outline.text).toContain("Les chaises");
    expect(outline.text).not.toContain("secret");
    expect(outline.headings).toBe(3);
    expect(outline.internalLinks).toBe(2);
    expect(outline.images).toBe(2);
    expect(outline.imagesWithoutAlt).toBe(1);
  });
});

describe("auditCmsSeo", () => {
  const post = {
    kind: "post" as const,
    title: "Quel mobilier choisir pour une réception ?",
    seo_title: "",
    focus_keyword: "",
    description: "",
    excerpt: "",
    image: null,
    blocks: [{ id: "1", type: "text", title: "", body: "Un texte court.", hidden: false }],
  };

  it("lists the weaknesses of a thin, unstructured post", () => {
    const audit = auditCmsSeo(post);
    expect(codes(audit.findings)).toEqual(expect.arrayContaining([
      "search_intent_missing", "seo_description_missing", "content_thin", "content_without_structure", "intro_weak", "internal_links_missing", "og_image_missing",
    ]));
    expect(audit.score).toBeLessThan(50);
  });

  it("accepts a substantial, linked and structured post", () => {
    const audit = auditCmsSeo({
      ...post,
      focus_keyword: "mobilier réception",
      description: "Comment choisir le mobilier d'une réception : tables, chaises, mange-debout. Conseils de quantités et d'agencement selon le nombre d'invités.",
      excerpt: "Tables, chaises, mange-debout : voici comment choisir le mobilier de votre réception selon le lieu et le nombre d'invités.",
      image: { url: "https://x.test/cover.jpg", alt: "Salle de réception dressée" },
      blocks: [{ id: "1", type: "text", title: "", body: `## Le mobilier de réception\n${words(650)}\n## Les quantités\nVoir [nos tables](/catalogue?categorie=tables).`, hidden: false }],
    });
    expect(audit.findings).toEqual([]);
  });
});

describe("CMS content schema", () => {
  it("keeps parsing snapshots published before seo_title / focus_keyword existed", () => {
    const old = { title: "À propos", description: "", image: null, excerpt: "", blocks: [] };
    expect(contentSchema.safeParse(old).success).toBe(true);
    expect(readContent(old)).toMatchObject({ title: "À propos", seo_title: "", focus_keyword: "" });
  });
});

describe("auditProductSeo duplicate content", () => {
  it("reports a product whose description mirrors another one", () => {
    const product: SeoProductInput = {
      id: "p1", name: "Chaise pliante", slug: "chaise-pliante", short_description: null, description: null,
      seo_title: null, seo_description: null, features: [], categories: null, product_images: [],
    };
    expect(codes(auditProductSeo(product, { similarTo: "Chaise pliante noire" }).findings)).toContain("content_duplicate");
    expect(codes(auditProductSeo(product).findings)).not.toContain("content_duplicate");
  });
});
