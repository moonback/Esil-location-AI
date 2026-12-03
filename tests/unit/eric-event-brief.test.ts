import { describe, expect, it } from "vitest";
import { eventBrief } from "@/lib/eric/event-brief";

describe("eventBrief", () => {
  it("reads type, guests, date, place and budget", () => {
    expect(eventBrief(["Je prépare un mariage en extérieur le 14 juin 2027 pour 120 invités, budget d'environ 3000 €"])).toEqual({
      type: "Mariage",
      guests: 120,
      date: "14 juin 2027",
      place: "extérieur",
      budget: "3000 €",
    });
  });

  it("matches accented words and numeric dates", () => {
    expect(eventBrief(["Une soirée le 12/09 sous chapiteau"])).toEqual({ type: "Soirée", date: "12/09", place: "sous chapiteau" });
  });

  it("keeps the latest value and ignores product mentions", () => {
    expect(eventBrief(["80 personnes", "finalement 150 personnes, avec @[Sono mariage](/produits/sono)"])).toEqual({ guests: 150 });
  });

  it("does not take a word inside another one", () => {
    expect(eventBrief(["Je veux maintenant une enceinte"])).toEqual({});
  });
});
