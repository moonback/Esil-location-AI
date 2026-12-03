import { describe, expect, it } from "vitest";
import { followUps } from "@/lib/eric/follow-ups";

describe("followUps", () => {
  it("offers nothing when Eric ends on a question", () => {
    expect(followUps("Combien d'invités attendez-vous ?")).toEqual([]);
    expect(followUps("Pour quelle date ? **")).toEqual([]);
    expect(followUps("  ")).toEqual([]);
  });

  it("asks about availability when products are cited", () => {
    const picks = followUps("Je vous propose la [Sono 500W](/produits/sono-500w) à 80 € par jour.");
    expect(picks).toHaveLength(3);
    expect(picks[0]).toMatch(/disponibles/);
    expect(picks[1]).toMatch(/moins chère/);
  });

  it("asks about the price when products come without one", () => {
    expect(followUps("Voir /produits/tente-pagode.")[1]).toMatch(/tarif/);
  });

  it("falls back to general prompts", () => {
    expect(followUps("Nous livrons en Île-de-France.")).toHaveLength(3);
  });
});
