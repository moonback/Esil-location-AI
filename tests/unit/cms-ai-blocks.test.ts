import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ requireAdmin: vi.fn(async () => ({ user: { id: "admin" } })) }));
const rows: Record<string, Record<string, unknown>> = { company_settings: { cms_ai_model: null }, seo_settings: { openrouter_model: "test/seo-model" } };
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ from: (table: string) => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: rows[table] }) }) }) }) }),
}));

/** Model id sent in the last OpenRouter request. */
const sentModel = () => JSON.parse((vi.mocked(fetch).mock.calls.at(-1)?.[1] as RequestInit).body as string).model;

const { generateBlocksWithAi } = await import("@/app/actions/admin-cms-ai");

function mockAnswer(content: string) {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content } }], usage: { cost: 0.0012 } }), { status: 200 })));
}

describe("generateBlocksWithAi", () => {
  beforeEach(() => vi.stubEnv("OPENROUTER_API_KEY", "test-key"));
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("keeps valid allowed blocks and drops forbidden or malformed ones", async () => {
    mockAnswer("```json\n" + JSON.stringify({ blocks: [
      { type: "cta", title: "Un projet de mariage ?", text: "Parlons-en.", cta_label: "Demander un devis", cta_href: "/demande-de-devis" },
      { type: "gallery", title: "Interdit", images: [] },
      { type: "cta", title: "", cta_href: "javascript:alert(1)" },
      { type: "advantages", title: "Pourquoi nous", items: [{ title: "Conseil", text: "Une équipe à l'écoute.", icon: "headset" }] },
    ] }) + "\n```");
    const result = await generateBlocksWithAi({ prompt: "Une section pour les mariages", type: null, count: 4 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.blocks.map((b) => b.type)).toEqual(["cta", "advantages"]);
    expect(result.data.blocks.every((b) => b.id.length === 8 && !b.hidden && b.anchor === "")).toBe(true);
    expect(result.data.costUsd).toBe(0.0012);
  });

  it("uses the model set in Paramètres, else the SEO model", async () => {
    mockAnswer(JSON.stringify({ blocks: [{ type: "cta", title: "Appel" }] }));
    await generateBlocksWithAi({ prompt: "Un appel à l'action séminaire", type: null, count: 1 });
    expect(sentModel()).toBe("test/seo-model");
    rows.company_settings.cms_ai_model = "test/cms-model";
    await generateBlocksWithAi({ prompt: "Un appel à l'action séminaire", type: null, count: 1 });
    expect(sentModel()).toBe("test/cms-model");
    rows.company_settings.cms_ai_model = null;
  });

  it("only returns the requested type", async () => {
    mockAnswer(JSON.stringify({ blocks: [{ type: "text", title: "Texte", body: "Bonjour" }, { type: "cta", title: "Appel" }] }));
    const result = await generateBlocksWithAi({ prompt: "Un appel à l'action séminaire", type: "cta", count: 2 });
    expect(result.ok && result.data.blocks.map((b) => b.type)).toEqual(["cta"]);
  });

  it("fails cleanly without an API key or with an unusable answer", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "");
    expect((await generateBlocksWithAi({ prompt: "Une section quelconque", type: null, count: 1 })).ok).toBe(false);
    vi.stubEnv("OPENROUTER_API_KEY", "test-key");
    mockAnswer("pas du json");
    expect((await generateBlocksWithAi({ prompt: "Une section quelconque", type: null, count: 1 })).ok).toBe(false);
  });

  it("rejects a too short prompt before calling OpenRouter", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    expect((await generateBlocksWithAi({ prompt: "court", type: null, count: 1 })).ok).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
