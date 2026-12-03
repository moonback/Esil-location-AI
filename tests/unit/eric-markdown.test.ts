import { describe, expect, it } from "vitest";
import { parseBlocks, parseInline, referenceHref, safeHref } from "@/lib/eric/markdown";

describe("Eric chat markdown", () => {
  it("parses bold, italic, code and safe links", () => {
    expect(parseInline("Voir **JBL EON** et *stock* : `3` sur [la fiche](/produits/jbl)")).toEqual([
      { type: "text", text: "Voir " },
      { type: "strong", text: "JBL EON" },
      { type: "text", text: " et " },
      { type: "em", text: "stock" },
      { type: "text", text: " : " },
      { type: "code", text: "3" },
      { type: "text", text: " sur " },
      { type: "link", text: "la fiche", href: "/produits/jbl" },
    ]);
  });

  it("keeps a bolded link parseable (the component parses strong text again)", () => {
    const [strong] = parseInline("**[1 × JBL Eon 206 P](/produits/jbl-eon)**");
    expect(strong).toEqual({ type: "strong", text: "[1 × JBL Eon 206 P](/produits/jbl-eon)" });
    expect(parseInline(strong.text)).toEqual([{ type: "link", text: "1 × JBL Eon 206 P", href: "/produits/jbl-eon" }]);
  });

  it("never links dangerous URLs", () => {
    expect(parseInline("[clic](javascript:alert(1))")[0]).toMatchObject({ type: "text" });
    expect(safeHref("//evil.example")).toBeNull();
    expect(safeHref("data:text/html,x")).toBeNull();
    expect(safeHref("https://jbl.com/eon")).toBe("https://jbl.com/eon");
  });

  it("links back-office references and leaves snake_case alone", () => {
    expect(parseInline("Devis DEV-2026-0012.")).toEqual([
      { type: "text", text: "Devis " },
      { type: "link", text: "DEV-2026-0012", href: referenceHref("DEV-2026-0012") },
      { type: "text", text: "." },
    ]);
    expect(parseInline("outil chercher_produit")).toEqual([{ type: "text", text: "outil chercher_produit" }]);
  });

  it("groups lines into headings, paragraphs and lists", () => {
    expect(parseBlocks("## Stock\nDeux lignes\nde texte\n\n- un\n- deux\n  suite\n1. premier\n2. second")).toEqual([
      { type: "h", text: "Stock" },
      { type: "p", lines: ["Deux lignes", "de texte"] },
      { type: "ul", items: ["un", "deux suite"] },
      { type: "ol", items: ["premier", "second"] },
    ]);
  });
});
