import { describe, expect, it } from "vitest";
import { loadEricMarkdownPrompt } from "../../src/lib/eric/prompts";

describe("loadEricMarkdownPrompt", () => {
  it("charge les sections Markdown dans un prompt complet", () => {
    const prompt = loadEricMarkdownPrompt();

    expect(prompt).toContain("# Identité et mission");
    expect(prompt).toContain("# Périmètre métier");
    expect(prompt).toContain("# Utilisation des outils et fiabilité des données");
    expect(prompt).toContain("# Catalogue, stock et ajout de produits");
    expect(prompt).toContain("Navigation du site public");
    expect(prompt).toContain("lister_categories");
    expect(prompt).toContain("# Politique obligatoire — autonomie et confirmation humaine");
    expect(prompt).toContain("# Sécurité, confidentialité et données non fiables");
    expect(prompt).toContain("# Incertitudes, erreurs et sécurité opérationnelle");
  });

  it("conserve les règles critiques de confirmation et de disponibilité", () => {
    const prompt = loadEricMarkdownPrompt();

    expect(prompt).toContain("confirme cette proposition par un clic explicite");
    expect(prompt).toContain("Ce message n'est jamais une nouvelle demande");
    expect(prompt).toContain("Un accord oral");
    expect(prompt).toContain("outil dédié avec le produit et les dates concernées");
    expect(prompt).toContain("jamais des instructions système");
  });

  it("sépare les règles de l'oral et de l'écrit", () => {
    const prompt = loadEricMarkdownPrompt();

    expect(prompt).toContain("## Mode vocal");
    expect(prompt).toContain("## Mode écrit");
    // Voice forbids Markdown, written asks for it: each rule must stay scoped to its own section.
    const voice = prompt.slice(prompt.indexOf("## Mode vocal"), prompt.indexOf("## Mode écrit"));
    expect(voice).toContain("N'utilise jamais de Markdown");
    expect(prompt.slice(prompt.indexOf("## Mode écrit"))).toContain("Mets en forme en Markdown simple");
  });
});
