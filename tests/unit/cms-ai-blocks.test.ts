import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ requireAdmin: vi.fn(async () => ({ user: { id: "admin" } })) }));
const rows: Record<string, Record<string, unknown>> = { company_settings: { cms_ai_model: null }, seo_settings: { openrouter_model: "test/seo-model" } };
// vi.mock factories are hoisted above the imports: shared spies must be hoisted too.
const { savedDrafts, savedRows, createPage } = vi.hoisted(() => ({
  savedDrafts: [] as unknown[],
  savedRows: [] as Record<string, unknown>[],
  createPage: vi.fn(async (_kind: string, title: string) => ({ ok: true as const, data: { id: "page-1" }, message: title })),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (table: string) => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: rows[table] }) }) }),
      update: (values: { draft: unknown }) => ({ eq: async () => { savedDrafts.push(values.draft); savedRows.push(values); return { error: null }; } }),
    }),
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/app/actions/admin-cms", () => ({ createPage }));

/** Model id sent in the last OpenRouter request. */
const sentModel = () => JSON.parse((vi.mocked(fetch).mock.calls.at(-1)?.[1] as RequestInit).body as string).model;

const { generateBlocksWithAi, generatePageWithAi } = await import("@/app/actions/admin-cms-ai");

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

describe("generatePageWithAi", () => {
  beforeEach(() => { vi.stubEnv("OPENROUTER_API_KEY", "test-key"); savedDrafts.length = 0; createPage.mockClear(); });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("saves a draft page with the valid sections, without media or product ids from the model", async () => {
    mockAnswer(JSON.stringify({
      title: "Mariages", seo_title: "Location mariage", description: "Tout pour votre mariage.",
      blocks: [
        { type: "animated", title: "Votre *mariage*", words: "Élégance\nÉmotion", image: { url: "https://evil.example/x.jpg", alt: "x" } },
        { type: "products", title: "Nos essentiels", source: "manual", product_ids: ["11111111-1111-4111-8111-111111111111"] },
        { type: "pickup", address: "Inventée" },
        { type: "cta", variant: "band", title: "Un projet ?", cta_label: "Devis", cta_href: "/demande-de-devis" },
      ],
    }));
    const result = await generatePageWithAi({ prompt: "Une page complète pour les mariages, avec animation" });
    expect(result.ok).toBe(true);
    expect(createPage).toHaveBeenCalledWith("page", "Mariages");
    const draft = savedDrafts[0] as { title: string; seo_title: string; blocks: Record<string, unknown>[] };
    expect(draft.seo_title).toBe("Location mariage");
    expect(draft.blocks.map((b) => b.type)).toEqual(["animated", "products", "cta"]);
    expect(draft.blocks[0].image).toBeNull();
    expect(draft.blocks[1]).toMatchObject({ source: "featured", product_ids: [] });
    expect(draft.blocks[2]).toMatchObject({ variant: "band" });
  });

  it("uses the title typed by the admin and refuses a page with too few sections", async () => {
    mockAnswer(JSON.stringify({ title: "Autre", blocks: [{ type: "cta", title: "Seul" }] }));
    expect((await generatePageWithAi({ prompt: "Une page pour les séminaires d'entreprise", title: "Séminaires" })).ok).toBe(false);
    expect(createPage).not.toHaveBeenCalled();
    mockAnswer(JSON.stringify({ title: "Autre", blocks: [{ type: "cta", title: "Un" }, { type: "cta", title: "Deux" }] }));
    await generatePageWithAi({ prompt: "Une page pour les séminaires d'entreprise", title: "Séminaires" });
    expect(createPage).toHaveBeenCalledWith("page", "Séminaires");
  });

  it("writes a blog article as one formatted text block, with its excerpt and category", async () => {
    savedRows.length = 0;
    const body = "Introduction de l'article.\n\n## Le mobilier\n\n" + "Des tables et des chaises adaptées au terrain. ".repeat(30) + "\n\n- Tables\n- Chaises";
    mockAnswer(JSON.stringify({ title: "Mariage champêtre", excerpt: "Nos conseils pour une réception en plein air.", body, blocks: [{ type: "hero", title: "Ignoré" }] }));
    const categoryId = "22222222-2222-4222-8222-222222222222";
    const result = await generatePageWithAi({ kind: "post", prompt: "Un article sur le mariage champêtre en extérieur", categoryId });
    expect(result.ok).toBe(true);
    expect(createPage).toHaveBeenCalledWith("post", "Mariage champêtre");
    const draft = savedDrafts[0] as { excerpt: string; blocks: { type: string; body: string }[] };
    expect(draft.excerpt).toBe("Nos conseils pour une réception en plein air.");
    expect(draft.blocks).toHaveLength(1);
    expect(draft.blocks[0]).toMatchObject({ type: "text", body });
    expect(savedRows[0].category_id).toBe(categoryId);
  });

  it("refuses an article whose text is too short", async () => {
    mockAnswer(JSON.stringify({ title: "Court", body: "Trop court." }));
    expect((await generatePageWithAi({ kind: "post", prompt: "Un article sur le mariage champêtre en extérieur" })).ok).toBe(false);
    expect(createPage).not.toHaveBeenCalled();
  });

  it("rejects a too short description before calling OpenRouter", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const result = await generatePageWithAi({ prompt: "Mariage" });
    expect(result.ok || result.fieldErrors?.prompt).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
