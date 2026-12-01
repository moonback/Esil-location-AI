import { describe, expect, it } from "vitest";
import { cleanName, clip, htmlToText, mapRow, parseCsv, pickCategoryPath, slugify } from "../../scripts/lib/woocommerce.mjs";
import { slugify as appSlugify } from "@/lib/slug";

const row = (over: Record<string, string> = {}) => ({
  ID: "178", Type: "simple", Nom: "  Micro   SM 57 ", Publié: "1", "Visibilité dans le catalogue": "visible", "Mis en avant ?": "0",
  "Tarif régulier": "15", "Tarif promo": "", Stock: "", Catégories: "Sonorisation, Sonorisation > Micro > Micro filaire",
  Images: "https://esil-locations.com/a.jpg, https://esil-locations.com/b.jpg", Description: "<p>Idéal &amp; robuste</p>", "Description courte": "",
  ...over,
});

describe("WooCommerce import", () => {
  it("parses quoted CSV fields with commas, quotes and newlines", () => {
    const rows = parseCsv('﻿ID,Nom\n1,"Pack ""son"", lumière\net karaoké"\n');
    expect(rows).toEqual([{ ID: "1", Nom: 'Pack "son", lumière\net karaoké' }]);
  });

  it("keeps the most specific category path, unescapes commas and stops at three levels", () => {
    expect(pickCategoryPath("Jeux de Lumière, Jeux de Lumière > Machine à effet (fumée\\, bulles) > Machine à Fumée")).toEqual(["Jeux de Lumière", "Machine à effet (fumée, bulles)", "Machine à Fumée"]);
    expect(pickCategoryPath("Non classé, Games")).toEqual(["Games"]);
    expect(pickCategoryPath("")).toEqual(["Non classé"]);
    expect(pickCategoryPath("A > B > C > D")).toEqual(["A", "B", "C"]);
  });

  it("turns HTML into plain text without tags or entities", () => {
    expect(htmlToText("<h2>Titre</h2><ul><li>Un</li><li>Deux &#x1f389;</li></ul><iframe src=x></iframe>Fin&nbsp;!")).toBe("Titre\n\n- Un\n- Deux 🎉\nFin !");
    expect(clip("un deux trois quatre", 10).length).toBeLessThanOrEqual(10);
  });

  it("maps a row to a product (price in cents, one unit of stock, active only if published and visible)", () => {
    const p = mapRow(row())!;
    expect(p).toMatchObject({ external_ref: "woo:178", name: "Micro SM 57", daily_price_cents: 1500, stock_quantity: 1, is_active: true, description: "Idéal & robuste", categoryPath: ["Sonorisation", "Micro", "Micro filaire"] });
    expect(p.images).toHaveLength(2);
    expect(mapRow(row({ "Visibilité dans le catalogue": "hidden" }))!.is_active).toBe(false);
    expect(mapRow(row({ Publié: "-1" }))!.is_active).toBe(false);
    expect(mapRow(row({ "Tarif régulier": "", "Tarif promo": "9,5" }))!.daily_price_cents).toBe(950);
  });

  it("drops shop boilerplate from short descriptions and skips non-products", () => {
    expect(mapRow(row({ "Description courte": "Demande de devis au : 5 impasse…, 78520 Limay" }))!.short_description).toBeNull();
    expect(mapRow(row({ Nom: "AUTO-DRAFT" }))).toBeNull();
    expect(mapRow(row({ Type: "variation, virtual" }))).toBeNull();
  });

  it("removes the shop's « Location … week end » prefix from names", () => {
    expect(cleanName("Location pas chère pour le week end console Yamaha 01 V 96")).toBe("Console Yamaha 01 V 96");
    expect(cleanName("location le week end Micro Fils Shure - PG 81 XLR")).toBe("Micro Fils Shure - PG 81 XLR");
    expect(cleanName("Location le week end - LYRES WASH LED")).toBe("LYRES WASH LED");
    expect(cleanName("Location de La bam 10 de chez chesley")).toBe("La bam 10 de chez chesley");
    expect(cleanName("location matériel karaoké")).toBe("Matériel karaoké");
    expect(cleanName("Air Hockey de location")).toBe("Air Hockey de location");
    expect(cleanName("Location")).toBe("Location");
    expect(mapRow(row({ Nom: "location pour le week end Micro SM 58 Shure" }))!.name).toBe("Micro SM 58 Shure");
  });

  it("builds the same slugs as the app", () => {
    for (const s of ["Jeu de la pince \"fête foraine\"", "Œuvre Napoléon III", "Vidéo Projecteur, Tv & Mur de LED"]) expect(slugify(s)).toBe(appSlugify(s));
  });
});
