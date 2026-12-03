import { describe, expect, it } from "vitest";
import { parseSerializedToolCalls } from "@/lib/eric/tool-call-parser";

describe("parseSerializedToolCalls", () => {
  it("converts the XML-like tool call shown by OpenRouter models into a tool invocation", () => {
    const source = ["Je recherche le produit.", "<tool_call>", "<function=chercher_produit>", "<parameter=requete>", "son", "</parameter>", "</function>", "</tool_call>"].join("\\n");
    const result = parseSerializedToolCalls(source, ["chercher_produit", "fiche_produit"]);
    expect(result.calls).toEqual([{ id: "text-call-0", name: "chercher_produit", args: { requete: "son" } }]);
    expect(result.text).toBe("Je recherche le produit.");
  });

  it("supports JSON-style tool calls and preserves unknown tool markup", () => {
    const json = parseSerializedToolCalls('<tool_call>{"name":"fiche_produit","arguments":{"slug":"enceinte"}}</tool_call>', ["fiche_produit"]);
    expect(json.calls[0]).toMatchObject({ name: "fiche_produit", args: { slug: "enceinte" } });
    expect(json.text).toBe("");
    const unknown = "<tool_call><function=delete_everything></function></tool_call>";
    expect(parseSerializedToolCalls(unknown, ["chercher_produit"]).text).toBe(unknown);
  });

  it("keeps ordinary assistant text unchanged", () => {
    expect(parseSerializedToolCalls("Voici le résultat.", ["chercher_produit"])).toEqual({ calls: [], text: "Voici le résultat." });
  });
});
