import { describe, expect, it } from "vitest";
import { buildProductEmbeddingDocument } from "@/lib/products/product-document";

describe("document vectoriel produit", () => {
  it("combine nom, catégorie, descriptions et caractéristiques", () => {
    const document = buildProductEmbeddingDocument({
      name: "Projecteur LED RGB",
      slug: "projecteur-led-rgb",
      category_name: "Éclairage",
      short_description: "Projecteur multicolore",
      description: "<p>Pour les soirées et concerts.</p>",
      features: [{ label: "Puissance", value: "100 W" }, { label: "Mode", value: "DMX" }],
    });
    expect(document).toContain("Projecteur LED RGB");
    expect(document).toContain("Catégorie : Éclairage");
    expect(document).toContain("soirées et concerts");
    expect(document).toContain("Puissance: 100 W");
    expect(document).not.toContain("<p>");
  });

  it("reste déterministe pour un même produit", () => {
    const product = { name: "Table", slug: "table", features: [{ label: "Longueur", value: "180 cm" }] };
    expect(buildProductEmbeddingDocument(product)).toBe(buildProductEmbeddingDocument(product));
  });
});
