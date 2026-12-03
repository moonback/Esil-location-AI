import { describe, expect, it, vi } from "vitest";
import { runEricTool } from "@/lib/eric/tools";
import { generateProductCopy } from "@/lib/eric/product-copy";

// No network in tests: the SEO copywriter is stubbed (null = generation unavailable).
vi.mock("@/lib/eric/product-copy", () => ({ generateProductCopy: vi.fn(async () => null) }));

const categories = [
  { id: "son", name: "Sonorisation", slug: "sonorisation", parent_id: null, sort_order: 0 },
  { id: "micro", name: "Micros", slug: "micros", parent_id: "son", sort_order: 0 },
  { id: "tente", name: "Tentes", slug: "tentes", parent_id: null, sort_order: 1 },
];

/** Minimal Supabase stand-in: records filters on `products` and returns `total` rows' count. */
function fakeDb(total: number) {
  const calls: { method: string; args: unknown[] }[] = [];
  const builder = (table: string) => {
    const b: Record<string, unknown> = {};
    for (const method of ["select", "order", "range", "eq", "in"]) b[method] = (...args: unknown[]) => { if (table === "products") calls.push({ method, args }); return b; };
    b.then = (resolve: (v: unknown) => void) => resolve(table === "categories"
      ? { data: categories, error: null }
      : { data: [{ name: "Enceinte", slug: "enceinte", stock_quantity: 4, daily_price_cents: 2500, is_active: false, categories: { name: "Sonorisation" } }], error: null, count: total });
    return b;
  };
  return { db: { from: builder } as never, calls };
}

describe("outil lister_produits d'Eric", () => {
  it("liste tout le catalogue, produits masqués compris, avec la pagination", async () => {
    const { db, calls } = fakeDb(120);
    const result = await runEricTool(db, "lister_produits", { page: 2 });
    expect(result).toMatchObject({ total: 120, page: 2, pages: 3, produits: [{ slug: "enceinte", visibleSurLeSite: false, prixParJour: "25,00 € TTC" }] });
    expect(calls).toContainEqual({ method: "range", args: [50, 99] });
    expect(calls.some((c) => c.method === "eq")).toBe(false);
  });

  it("filtre une catégorie avec ses sous-catégories, et sur demande les seuls produits publiés", async () => {
    const { db, calls } = fakeDb(3);
    const result = await runEricTool(db, "lister_produits", { categorie: "sonorisation", inclure_inactifs: false });
    expect(result).toMatchObject({ pages: 1, suite: "Liste complète." });
    expect(calls).toContainEqual({ method: "in", args: ["category_id", ["son", "micro"]] });
    expect(calls).toContainEqual({ method: "eq", args: ["is_active", true] });
  });

  it("signale une catégorie inconnue", async () => {
    const { db } = fakeDb(0);
    expect(await runEricTool(db, "lister_produits", { categorie: "inconnue" })).toHaveProperty("erreur");
  });
});

describe("outil proposer_nouveau_produit d'Eric", () => {
  const context = { adminId: "00000000-0000-4000-8000-000000000001", sessionId: "00000000-0000-4000-8000-000000000002" };
  /** Stand-in: `categoryId` and `twin` answer the lookups; inserts are recorded. */
  function proposalDb(twin: unknown = null) {
    const inserts: Record<string, unknown>[] = [];
    const from = (table: string) => {
      const b: Record<string, unknown> = {};
      for (const method of ["select", "eq"]) b[method] = () => b;
      b.insert = (row: Record<string, unknown>) => { inserts.push(row); return b; };
      b.maybeSingle = async () => ({ data: table === "categories" ? { id: "5f0c1a3e-1111-4222-8333-444455556666", name: "Sonorisation" } : twin, error: null });
      b.single = async () => ({ data: { id: "p1" }, error: null });
      return b;
    };
    return { db: { from } as never, inserts };
  }
  const args = { nom: "Enceinte JBL EON 715", categorie: "sonorisation", caracteristiques: [{ label: "Puissance", value: "1300 W" }], prix_par_jour_euros: 35, stock: 2 };

  it("prépare une proposition de produit masqué sans rien créer", async () => {
    const { db, inserts } = proposalDb();
    const result = await runEricTool(db, "proposer_nouveau_produit", args, context);
    expect(result).toMatchObject({ propositionEnAttente: true });
    expect(inserts[0]).toMatchObject({ action_type: "create_product", payload: { slug: "enceinte-jbl-eon-715", daily_price_cents: 3500, stock_quantity: 2, is_active: false, features: [{ label: "Puissance", value: "1300 W" }] } });
  });

  it("remplit la fiche avec les textes SEO générés", async () => {
    vi.mocked(generateProductCopy).mockResolvedValueOnce({
      short_description: "Location d'enceinte JBL EON 715 pour vos événements.", description: "<p>Location d'enceinte JBL EON 715…</p>",
      seo_title: "Location enceinte JBL EON 715 | ESIL-LOCATION", seo_description: "Location d'enceinte JBL EON 715 : 1300 W pour vos soirées. Demandez votre devis.",
      seo_focus_keyword: "location enceinte jbl eon 715", seo_keywords: "location sono soirée\nlocation enceinte active 15 pouces",
    });
    const { db, inserts } = proposalDb();
    const result = await runEricTool(db, "proposer_nouveau_produit", args, context);
    expect(result.textesSeo).toMatch(/rédigés automatiquement/);
    expect(inserts[0]).toMatchObject({ payload: { seo_title: "Location enceinte JBL EON 715 | ESIL-LOCATION", seo_focus_keyword: "location enceinte jbl eon 715", description: "<p>Location d'enceinte JBL EON 715…</p>" } });
  });

  it("garde la description d'Eric si la rédaction SEO échoue", async () => {
    const { db, inserts } = proposalDb();
    const result = await runEricTool(db, "proposer_nouveau_produit", { ...args, description: "Enceinte active 15 pouces." }, context);
    expect(result.textesSeo).toMatch(/indisponible/);
    expect(inserts[0]).toMatchObject({ payload: { description: "Enceinte active 15 pouces.", seo_title: "" } });
  });

  it("refuse un doublon", async () => {
    const { db, inserts } = proposalDb({ name: "Enceinte JBL EON 715", slug: "enceinte-jbl-eon-715" });
    expect(await runEricTool(db, "proposer_nouveau_produit", args, context)).toHaveProperty("erreur");
    expect(inserts).toHaveLength(0);
  });
});

describe("outil noter_evenement d'Eric", () => {
  it("traduit les champs en clés du résumé et écarte un champ invalide sans perdre les autres", async () => {
    const output = await runEricTool({} as never, "noter_evenement", { type: "Piscine", invites: "120", lieu: " salle des fêtes à Lyon ", contraintes: "pas d'électricité" });
    expect(output).toEqual({ noteEnregistree: true, evenement: { guests: 120, venue: "salle des fêtes à Lyon", constraints: "pas d'électricité" } });
  });

  it("refuse un appel sans détail valide", async () => {
    expect(await runEricTool({} as never, "noter_evenement", { ambiance: "" })).toHaveProperty("erreur");
  });
});
