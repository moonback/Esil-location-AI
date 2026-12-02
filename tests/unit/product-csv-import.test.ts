import { describe, expect, it } from "vitest";
import { categoryName, mapRow, parseCsv } from "@/lib/products/csv-import";

const HEADER = "ID;Nom;Slug;Catégorie;Sous-catégorie;Sous-sous-catégorie;Description;Prix TTC;En promo;Prix TTC promo;Stock;Disponible;Images;Caractéristiques techniques;SEO titre;SEO mots-clés";

describe("product CSV import", () => {
  it("parses ';' files with a BOM, quoted delimiters, doubled quotes and newlines", () => {
    const rows = parseCsv(`﻿${HEADER}\r\nabc;Pack "son";;technique;;;"<p>a; b ""c""</p>\n<p>d</p>";298.8;Non;;0;Oui;;{};;\r\n`);
    expect(rows).toHaveLength(1);
    expect(rows[0]["ID"]).toBe("abc");
    expect(rows[0]["Description"]).toBe('<p>a; b "c"</p>\n<p>d</p>');
  });

  it("still reads comma-separated files", () => {
    expect(parseCsv("Nom,Prix TTC\nMicro,15\n")).toEqual([{ Nom: "Micro", "Prix TTC": "15" }]);
  });

  it("maps a row: TTC price in cents, category slugs, features from JSON, images split on '|'", () => {
    const [row] = parseCsv(`${HEADER}\nabc;  Micro   SM 57 ;;Technique;Sono;;<p>x</p>;298.8;Non;;0;Non;https://a.co/1.png | https://a.co/2.jpg;"{""Puissance"":""600 W""}";${"t".repeat(80)};a, b, a\n`);
    const p = mapRow(row, 0);
    expect(p).toMatchObject({
      line: 2,
      externalRef: "csv:abc",
      name: "Micro SM 57",
      slug: "micro-sm-57",
      categorySlugs: ["technique", "sono"],
      daily_price_cents: 29880,
      stock: null,
      is_active: false,
      features: [{ label: "Puissance", value: "600 W" }],
      images: ["https://a.co/1.png", "https://a.co/2.jpg"],
    });
    expect(p.seo_title.length).toBeLessThanOrEqual(70);
  });

  it("uses the promo price when the product is on sale and ignores invalid JSON features", () => {
    const [row] = parseCsv(`${HEADER}\n1;A;a;jeux;;;;100;Oui;80,5;3;Oui;;pas du json;;\n`);
    expect(mapRow(row, 0)).toMatchObject({ daily_price_cents: 8050, stock: 3, is_active: true, features: [] });
  });

  it("names created categories from their slug", () => {
    expect(categoryName("coupe-du-monde-football")).toBe("Coupe du monde football");
  });
});
