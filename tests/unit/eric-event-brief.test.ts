import { describe, expect, it } from "vitest";
import { eventBrief, mergedEventBrief } from "@/lib/eric/event-brief";

describe("mergedEventBrief", () => {
  it("complète la lecture des messages par les notes de l'assistant, la plus récente l'emportant", () => {
    const messages = [
      { kind: "admin", content: "Mariage pour 80 personnes" },
      { kind: "eric", content: "…", tool_result: { evenement: { venue: "salle des fêtes à Lyon", guests: 90 } } },
      { kind: "admin", content: "Plutôt une ambiance bohème, discours et DJ" },
      { kind: "eric", content: "…", tool_result: { evenement: { mood: "bohème", moments: "discours, DJ", guests: 100 } } },
    ];
    expect(mergedEventBrief(messages)).toEqual({ type: "Mariage", guests: 100, venue: "salle des fêtes à Lyon", mood: "bohème", moments: "discours, DJ" });
  });

  it("laisse une correction du visiteur l'emporter sur une note plus ancienne", () => {
    const messages = [
      { kind: "eric", content: "…", tool_result: { evenement: { guests: 100 } } },
      { kind: "admin", content: "finalement 150 personnes" },
    ];
    expect(mergedEventBrief(messages)).toEqual({ guests: 150 });
  });

  it("ignore des notes invalides", () => {
    expect(mergedEventBrief([{ kind: "eric", content: "…", tool_result: { evenement: { type: "Piscine", guests: -3 } } }])).toEqual({});
  });
});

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
