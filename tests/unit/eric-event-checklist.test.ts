import { describe, expect, it } from "vitest";
import { eventBrief } from "@/lib/eric/event-brief";
import { briefPhrase, eventChecklist } from "@/lib/eric/event-checklist";

const labels = (items: { label: string; covered: boolean }[], covered: boolean) => items.filter((item) => item.covered === covered).map((item) => item.label);

describe("eventChecklist", () => {
  it("lists the stations of each type read by eventBrief", () => {
    for (const text of ["un mariage", "un anniversaire", "un baptême", "un séminaire", "une soirée", "un festival"]) {
      expect(eventChecklist(eventBrief([text]).type, []).length, text).toBeGreaterThan(2);
    }
    expect(eventChecklist(undefined, [])).toEqual([]);
  });

  it("marks stations covered from the cart, without taking a video projector for lighting", () => {
    const items = eventChecklist("Mariage", ["Pack Premium sonorisation et éclairage", "Vidéo - projecteur Ultra courte focale", "Machine à brouillard Fazer 2000 W"]);
    expect(labels(items, true)).toEqual(["Son", "Lumière", "Effets"]);
    expect(labels(items, false)).toEqual(["Micros", "Photobooth"]);
    expect(labels(eventChecklist("Soirée", ["Vidéo - projecteur Ultra courte focale"]), true)).toEqual([]);
  });
});

describe("briefPhrase", () => {
  it("names the event and its date", () => {
    expect(briefPhrase(eventBrief(["Un mariage le 14 juin 2027"]))).toBe("votre mariage du 14 juin 2027");
    expect(briefPhrase({ type: "Soirée", date: "septembre" })).toBe("votre soirée en septembre");
    expect(briefPhrase({ guests: 50 })).toBeNull();
  });
});
