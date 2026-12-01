import { describe, expect, it } from "vitest";
import { canAffordSession, closingDurationSeconds, monthlySpend, sessionMinutes } from "@/lib/eric/budget";
import { ERIC_TOOLS, ERIC_TOOL_NAMES, isEricToolName } from "@/lib/eric/config";
import { findGuide } from "@/lib/eric/guides";

const start = "2026-12-01T10:00:00.000Z";

describe("budget d'Eric", () => {
  it("compte une session non clôturée à sa durée maximale, par précaution", () => {
    expect(sessionMinutes({ started_at: start, ended_at: null, max_minutes: 10, estimated_cost_eur: null })).toBe(10);
  });

  it("utilise le coût enregistré d'une session clôturée", () => {
    const sessions = [
      { started_at: start, ended_at: "2026-12-01T10:03:00.000Z", max_minutes: 10, estimated_cost_eur: 0.3 },
      { started_at: start, ended_at: null, max_minutes: 10, estimated_cost_eur: null },
    ];
    expect(monthlySpend(sessions, 0.1)).toBeCloseTo(1.3);
  });

  it("refuse une session qui dépasserait le budget", () => {
    expect(canAffordSession(9, 10, 10, 0.1)).toBe(true);
    expect(canAffordSession(9.5, 10, 10, 0.1)).toBe(false);
    expect(canAffordSession(0, 0, 10, 0)).toBe(true);
  });

  it("plafonne la durée facturée à la durée maximale et ignore les horloges en avance", () => {
    expect(closingDurationSeconds(start, new Date("2026-12-01T11:00:00.000Z"), 10)).toBe(600);
    expect(closingDurationSeconds(start, new Date("2026-12-01T10:02:30.000Z"), 10)).toBe(150);
    expect(closingDurationSeconds(start, new Date("2026-12-01T09:59:00.000Z"), 10)).toBe(0);
  });
});

describe("outils d'Eric", () => {
  it("déclare chaque outil sous le nom utilisé par Gemini", () => {
    for (const name of ERIC_TOOL_NAMES) expect(ERIC_TOOLS[name].declaration.name).toBe(name);
    expect(isEricToolName("supprimer_produit")).toBe(false);
    expect(isEricToolName("lister_categories")).toBe(true);
    expect(isEricToolName("naviguer_site")).toBe(true);
  });

  it("trouve le guide correspondant à une demande parlée", () => {
    expect(findGuide("comment je crée un devis ?")).toMatchObject({ sujet: "Créer un devis" });
    expect(findGuide("valider les propositions SEO")).toMatchObject({ sujet: "Valider une proposition SEO" });
  });

  it("liste les guides quand le sujet est inconnu", () => {
    expect(findGuide("météo de demain")).toHaveProperty("sujetsDisponibles");
  });
});
