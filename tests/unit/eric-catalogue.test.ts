import { describe, expect, it } from "vitest";
import { runEricTool } from "@/lib/eric/tools";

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
