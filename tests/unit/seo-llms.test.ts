import { describe, expect, it } from "vitest";
import { buildLlmText } from "@/lib/seo/llms";

describe("buildLlmText", () => {
  it("explains the quote-only business model without implying a confirmed reservation", () => {
    const text = buildLlmText({ siteUrl: "https://example.fr/", categories: [], products: [], pages: [] });
    expect(text).toContain("une demande ne constitue pas une réservation ferme");
    expect(text).toContain("Aucun paiement en ligne");
    expect(text).toContain("https://example.fr/sitemap.xml");
  });

  it("links only supplied public categories, products and editorial pages", () => {
    const text = buildLlmText({
      siteUrl: "https://example.fr",
      categories: [{ name: "Sonorisation", slug: "sonorisation" }],
      products: [{ name: "Enceinte active", slug: "enceinte-active", short_description: "Puissance adaptée aux événements." }],
      pages: [{ kind: "post", slug: "guide-son", title: "Guide sonorisation", description: "Conseils de choix." }],
    });
    expect(text).toContain("https://example.fr/catalogue?categorie=sonorisation");
    expect(text).toContain("https://example.fr/produits/enceinte-active");
    expect(text).toContain("https://example.fr/blog/guide-son");
    expect(text).not.toContain("undefined");
  });

  it("cleans HTML and line breaks from published text", () => {
    const text = buildLlmText({
      siteUrl: "https://example.fr",
      categories: [],
      products: [{ name: "Produit", slug: "produit", short_description: "<p>Texte\navec <strong>HTML</strong></p>" }],
      pages: [],
    });
    expect(text).toContain("Texte avec HTML");
    expect(text).not.toContain("<strong>");
  });
});
