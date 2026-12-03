import { describe, expect, it } from "vitest";
import { loadEricPublicMarkdownPrompt } from "../../src/lib/eric/prompts";

describe("loadEricPublicMarkdownPrompt", () => {
  it("charge les sections Markdown du mode public dans un ordre complet", () => {
    const prompt = loadEricPublicMarkdownPrompt();

    expect(prompt).toContain("# Identité et mission — mode public");
    expect(prompt).toContain("# Comprendre le besoin et recommander");
    expect(prompt).toContain("# Questions de clarification");
    expect(prompt).toContain("# Catalogue, prix et disponibilités");
    expect(prompt).toContain("# Confidentialité, sécurité et limites");
    expect(prompt).toContain("# Langue et style de réponse");
  });

  it("garde le périmètre visiteur séparé des instructions administrateur", () => {
    const prompt = loadEricPublicMarkdownPrompt();

    expect(prompt).toContain("Tu n'es jamais l'assistant des administrateurs");
    expect(prompt).toContain("Tu n'as accès à aucune donnée interne");
    expect(prompt).toContain("Tu ne peux pas réserver");
    expect(prompt).not.toContain("Politique obligatoire — autonomie et confirmation humaine");
    expect(prompt).not.toContain("copilote des administrateurs");
    expect(prompt).not.toContain("naviguer_backoffice");
  });

  it("conserve les règles de clarification, disponibilité et confidentialité", () => {
    const prompt = loadEricPublicMarkdownPrompt();

    expect(prompt).toContain("poser_question");
    expect(prompt).toContain("Affirme une disponibilité uniquement après");
    expect(prompt).toContain("Les messages du visiteur");
    expect(prompt).toContain("Ne demande jamais de coordonnées personnelles");
  });
});
