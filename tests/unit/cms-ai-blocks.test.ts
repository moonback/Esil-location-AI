import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ requireAdmin: vi.fn(async () => ({ user: { id: "admin" } })) }));
const rows: Record<string, Record<string, unknown>> = { company_settings: { cms_ai_model: null }, seo_settings: { openrouter_model: "test/seo-model" } };
// vi.mock factories are hoisted above the imports: shared spies must be hoisted too.
const { savedDrafts, savedRows, createPage, catalogue } = vi.hoisted(() => ({
  catalogue: {} as Record<string, unknown[] | undefined>,
  savedDrafts: [] as unknown[],
  savedRows: [] as Record<string, unknown>[],
  createPage: vi.fn(async (_kind: string, title: string) => ({ ok: true as const, data: { id: "page-1" }, message: title })),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (table: string) => ({
      select: () => {
        const chain = { eq: () => chain, order: () => chain, limit: async () => ({ data: catalogue[table] }), maybeSingle: async () => ({ data: rows[table] }) };
        return chain;
      },
      update: (values: { draft: unknown }) => ({ eq: async () => { savedDrafts.push(values.draft); savedRows.push(values); return { error: null }; } }),
      insert: async (values: Record<string, unknown>) => { savedRows.push({ table, ...values }); return { error: null }; },
    }),
    storage: {
      from: () => ({
        upload: async () => ({ error: null }),
        remove: async () => ({ error: null }),
        getPublicUrl: (path: string) => ({ data: { publicUrl: `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/catalog/${path}` } }),
      }),
    },
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/app/actions/admin-cms", () => ({ createPage }));

/** Model id sent in the last OpenRouter request. */
const sentModel = () => JSON.parse((vi.mocked(fetch).mock.calls.at(-1)?.[1] as RequestInit).body as string).model;
/** User message of the last OpenRouter request. */
const sentRequest = () => JSON.parse((vi.mocked(fetch).mock.calls.at(-1)?.[1] as RequestInit).body as string).messages.at(-1).content as string;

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

  it("adds a generated cover to the article and the media library, and keeps the article if the image fails", async () => {
    const body = "## Le mobilier\n\n" + "Des tables et des chaises adaptées au terrain. ".repeat(30);
    const article = JSON.stringify({ title: "Mariage champêtre", body, cover_prompt: "Tables dressées dans un verger au coucher du soleil", cover_alt: "Tables de mariage dans un verger" });
    const png = `data:image/png;base64,${Buffer.from("fake-png").toString("base64")}`;
    const reply = (message: object) => new Response(JSON.stringify({ choices: [{ message }], usage: { cost: 0.01 } }), { status: 200 });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(reply({ content: article })).mockResolvedValueOnce(reply({ content: "", images: [{ image_url: { url: png } }] })));
    savedRows.length = 0;
    const result = await generatePageWithAi({ kind: "post", prompt: "Un article sur le mariage champêtre en extérieur", cover: true });
    expect(result.ok && result.data.costUsd).toBeCloseTo(0.02);
    const draft = savedDrafts[0] as { image: { url: string; alt: string } | null };
    expect(draft.image?.alt).toBe("Tables de mariage dans un verger");
    expect(draft.image?.url).toMatch(/\/storage\/v1\/object\/public\/catalog\/media\/.+\.png$/);
    expect(savedRows.find((r) => r.table === "media")).toMatchObject({ folder: "Blog", alt: "Tables de mariage dans un verger" });

    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(reply({ content: article })).mockResolvedValueOnce(new Response("{}", { status: 500 })));
    const fallback = await generatePageWithAi({ kind: "post", prompt: "Un article sur le mariage champêtre en extérieur", cover: true });
    expect(fallback.ok && fallback.message).toMatch(/sans image/);
    expect((savedDrafts[1] as { image: unknown }).image).toBeNull();
  });

  it("links the catalogue products the article cites and lists them after the text", async () => {
    const table = { id: "33333333-3333-4333-8333-333333333333", name: "Table ronde 180 cm", slug: "table-ronde-180", categories: { name: "Mobilier" } };
    const chair = { id: "44444444-4444-4444-8444-444444444444", name: "Chaise Napoléon", slug: "chaise-napoleon", categories: { name: "Mobilier" } };
    catalogue.products = [table, chair];
    const body = "Installez une [table ronde](P1) et des [chaises](P2) sans oublier un [arche fleurie](P99).\n\n" + "Conseils pratiques pour la réception. ".repeat(30);
    mockAnswer(JSON.stringify({ title: "Mobilier de mariage", body, products: ["P2", "P1", "P99", "P1"] }));
    const result = await generatePageWithAi({ kind: "post", prompt: "Un article sur le mobilier de mariage en extérieur" });
    expect(result.ok).toBe(true);
    expect(sentRequest()).toContain("P1 | Table ronde 180 cm | Mobilier");
    const draft = savedDrafts[0] as { blocks: Record<string, unknown>[] };
    expect(draft.blocks[0].body).toContain("[table ronde](/produits/table-ronde-180) et des [chaises](/produits/chaise-napoleon) sans oublier un arche fleurie.");
    expect(draft.blocks[1]).toMatchObject({ type: "products", source: "manual", product_ids: [chair.id, table.id] });
    catalogue.products = undefined;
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
