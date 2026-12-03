import { describe, expect, it } from "vitest";
import { rankByTerms, searchTerms } from "../../src/lib/products/text-search";

describe("searchTerms", () => {
  it("garde les mots de matériel d'une phrase de visiteur", () => {
    expect(searchTerms("Une sonorisation pour un mariage de 100 personnes")).toEqual(["sonorisation", "mariage"]);
    expect(searchTerms("micro sans fil")).toEqual(["micro", "sans", "fil"]);
  });

  it("retire le pluriel et les caractères qui casseraient le filtre", () => {
    expect(searchTerms("enceintes, tables (rondes)")).toEqual(["enceinte", "table", "ronde"]);
    expect(searchTerms("%_ ,()")).toEqual([]);
  });

  it("garde les mots même s'ils sont tous des mots vides", () => {
    expect(searchTerms("pour avec")).toEqual(["pour", "avec"]);
  });
});

describe("rankByTerms", () => {
  const rows = [
    { name: "Table ronde", text: "Pour mariage" },
    { name: "Enceinte KL 12", text: "Sonorisation idéale pour un mariage" },
    { name: "Baby-foot", text: "Jeu" },
    { name: "Pack Sonorisation", text: "Son puissant" },
  ];

  it("classe par nombre de mots trouvés, le nom comptant plus, sans tenir compte des accents", () => {
    const ranked = rankByTerms(rows, ["sonorisation", "mariage"], (row) => row);
    expect(ranked.map((row) => row.name)).toEqual(["Enceinte KL 12", "Pack Sonorisation", "Table ronde"]);
    expect(rankByTerms(rows, ["ideale"], (row) => row).map((row) => row.name)).toEqual(["Enceinte KL 12"]);
  });
});
