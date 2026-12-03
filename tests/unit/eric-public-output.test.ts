import { describe, expect, it } from "vitest";
import { visitorToolOutput } from "../../src/lib/eric/public-output";

describe("visitorToolOutput", () => {
  it("retire les chiffres de stock à tous les niveaux", () => {
    const output = visitorToolOutput("chercher_produit", { requete: "enceinte" }, {
      resultats: [{ nom: "Enceinte", slug: "enceinte", stock: 4, visibleSurLeSite: true, prixParJour: "50,00 € TTC" }],
      conseil: "…",
    });
    expect(JSON.stringify(output)).not.toMatch(/stock|visibleSurLeSite/);
    expect(output).toEqual({ resultats: [{ nom: "Enceinte", slug: "enceinte", prixParJour: "50,00 € TTC" }], conseil: "…" });
  });

  it("traduit la disponibilité en statut, sans nombre d'unités", () => {
    const base = { produit: "Enceinte", du: "2027-06-14", au: "2027-06-14", stockTotal: 6 };
    expect(visitorToolOutput("disponibilite", { quantite: 2 }, { ...base, disponibles: 3 }).statut).toBe("disponible à vos dates");
    expect(visitorToolOutput("disponibilite", { quantite: 4 }, { ...base, disponibles: 3 }).statut).toBe("la quantité souhaitée n'est pas disponible en totalité à ces dates");
    expect(visitorToolOutput("disponibilite", {}, { ...base, disponibles: 0 }).statut).toBe("indisponible à ces dates");
    expect(JSON.stringify(visitorToolOutput("disponibilite", {}, { ...base, disponibles: 3 }))).not.toMatch(/\b[36]\b/);
  });

  it("traduit une vérification groupée produit par produit", () => {
    const output = visitorToolOutput("disponibilite", { produits: [] }, {
      du: "2027-06-14", au: "2027-06-14",
      produits: [
        { produit: "Enceinte", slug: "enceinte", quantiteDemandee: 2, stockTotal: 8, disponibles: 5 },
        { produit: "Micro", slug: "micro", quantiteDemandee: 3, stockTotal: 4, disponibles: 1 },
        { slug: "inconnu", erreur: "Produit introuvable." },
      ],
    });
    expect(output.produits).toEqual([
      { produit: "Enceinte", slug: "enceinte", quantiteDemandee: 2, statut: "disponible à vos dates" },
      { produit: "Micro", slug: "micro", quantiteDemandee: 3, statut: "la quantité souhaitée n'est pas disponible en totalité à ces dates" },
      { slug: "inconnu", erreur: "Produit introuvable." },
    ]);
    expect(JSON.stringify(output)).not.toMatch(/stockTotal|disponibles/);
  });

  it("écarte les produits masqués, même lus sous une session admin", () => {
    const list = visitorToolOutput("lister_produits", {}, { produits: [{ nom: "Publié", visibleSurLeSite: true }, { nom: "Masqué", visibleSurLeSite: false }] });
    expect(list).toEqual({ produits: [{ nom: "Publié" }] });
    expect(visitorToolOutput("fiche_produit", { slug: "x" }, { nom: "Masqué", visibleSurLeSite: false, remarque: "…" })).toEqual({ erreur: "Produit introuvable." });
  });

  it("laisse passer les erreurs telles quelles", () => {
    expect(visitorToolOutput("disponibilite", {}, { erreur: "Produit introuvable." })).toEqual({ erreur: "Produit introuvable." });
  });
});
