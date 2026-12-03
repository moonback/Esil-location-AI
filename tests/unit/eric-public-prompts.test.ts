import { describe, expect, it } from "vitest";
import { loadEricPublicMarkdownPrompt } from "../../src/lib/eric/prompts";
import { ERIC_PUBLIC_TOOLS } from "../../src/lib/eric/config";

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

  it("autorise explicitement l’ajout au panier dans le mode public", () => {
    expect(ERIC_PUBLIC_TOOLS).toContain("ajouter_au_panier");
    const prompt = loadEricPublicMarkdownPrompt();
    expect(prompt).toContain("ajouter_au_panier");
    expect(prompt).toContain("N’annonce jamais qu’un produit est ajouté");
  });

  it("conserve les règles de clarification, disponibilité et confidentialité", () => {
    const prompt = loadEricPublicMarkdownPrompt();

    expect(prompt).toContain("poser_question");
    expect(prompt).toContain("Affirme une disponibilité uniquement après");
    expect(prompt).toContain("Les messages du visiteur");
    expect(prompt).toContain("Ne demande jamais de coordonnées personnelles");
  });
});
