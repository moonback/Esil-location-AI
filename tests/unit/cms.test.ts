import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { departmentCode, FRANCE_SIZE, frameView, kmToUnits, project } from "@/lib/cms/france-map";
import { parseInline, parseRichText } from "@/lib/cms/rich-text";
import { blockSchema, contentSchema, emptyBlock, isAllowedImageUrl, isSafeHref, RESERVED_SLUGS, videoSchema, youtubeId, type Block, type BlockType } from "@/lib/cms/schema";
import { sanitizeProductHtml } from "@/lib/sanitize-html";

describe("delivery map", () => {
  it("places French towns inside the drawn outline box, west to east and north to south", () => {
    const brest = project(-4.49, 48.39), strasbourg = project(7.75, 48.58), lille = project(3.06, 50.63), marseille = project(5.37, 43.3);
    for (const p of [brest, strasbourg, lille, marseille]) {
      expect(p.x).toBeGreaterThan(0); expect(p.x).toBeLessThan(FRANCE_SIZE.width);
      expect(p.y).toBeGreaterThan(0); expect(p.y).toBeLessThan(FRANCE_SIZE.height);
    }
    expect(brest.x).toBeLessThan(strasbourg.x);
    expect(lille.y).toBeLessThan(marseille.y);
  });

  it("frames the areas at 4:3, never tighter than about 250 km, and the whole country when empty", () => {
    expect(frameView([])).toEqual({ x: 0, y: 0, ...FRANCE_SIZE });
    const one = frameView([{ ...project(2.12, 48.8), r: 0 }]);
    expect(one.width / one.height).toBeCloseTo(4 / 3);
    expect(one.width).toBeGreaterThanOrEqual(kmToUnits(250));
    const wide = frameView([{ ...project(2.12, 48.8), r: kmToUnits(300) }]);
    expect(wide.width).toBeGreaterThan(kmToUnits(600));
  });

  it("reads the department code typed next to a town", () => {
    expect(departmentCode("Yvelines (78)")).toBe("78");
    expect(departmentCode("2a")).toBe("2A");
    expect(departmentCode("Yvelines")).toBeNull();
  });
});

describe("product showcase block", () => {
  it("supports ten distinct presentations and a single selected catalogue product", () => {
    const variants = ["split", "reverse", "immersive", "editorial", "frame", "floating", "poster", "minimal", "orbit", "banner"] as const;
    for (const variant of variants) {
      expect(blockSchema.parse({ ...emptyBlock("productShowcase"), product_id: "00000000-0000-4000-8000-000000000001", variant })).toMatchObject({ type: "productShowcase", variant, effect: "auto" });
    }
  });

  it("allows an unconfigured product while editing and rejects invalid product ids", () => {
    expect(blockSchema.parse(emptyBlock("productShowcase"))).toMatchObject({ product_id: "", variant: "split" });
    expect(blockSchema.safeParse({ ...emptyBlock("productShowcase"), product_id: "not-a-uuid" }).success).toBe(false);
  });
});

describe("pickup block", () => {
  it("needs an address, then keeps the seeded hours and steps", () => {
    expect(blockSchema.safeParse(emptyBlock("pickup")).success).toBe(false);
    const block = blockSchema.parse({ ...emptyBlock("pickup"), address: "12 rue de la Paroisse\n78000 Versailles" });
    expect(block).toMatchObject({ type: "pickup", variant: "split", show_map: true });
    if (block.type !== "pickup") throw new Error("pickup expected");
    expect(block.hours.length).toBeGreaterThan(0);
    expect(block.items.length).toBeGreaterThan(0);
  });

  it("reads the map switch sent by the editor as text", () => {
    expect(blockSchema.parse({ id: "p1", type: "pickup", address: "Versailles", show_map: "false" })).toMatchObject({ show_map: false, hours: [], items: [] });
  });
});

describe("youtube block", () => {
  it("reads the video id from the usual YouTube links", () => {
    for (const url of ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "https://youtube.com/watch?feature=share&v=dQw4w9WgXcQ&t=42", "https://youtu.be/dQw4w9WgXcQ?si=abc", "https://m.youtube.com/shorts/dQw4w9WgXcQ", "https://www.youtube.com/embed/dQw4w9WgXcQ"]) expect(youtubeId(url), url).toBe("dQw4w9WgXcQ");
  });

  it("refuses other sites and broken ids", () => {
    for (const url of ["", "https://vimeo.com/123", "https://evil.example/watch?v=dQw4w9WgXcQ", "https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ", "https://youtu.be/short", "javascript:alert(1)"]) expect(youtubeId(url), url).toBeNull();
    expect(blockSchema.safeParse(emptyBlock("youtube")).success).toBe(false);
    expect(blockSchema.safeParse({ ...emptyBlock("youtube"), url: "https://youtu.be/dQw4w9WgXcQ" }).success).toBe(true);
    // Blocks saved before the layouts existed still parse, as the centred layout.
    expect(blockSchema.parse({ id: "v1", type: "youtube", url: "https://youtu.be/dQw4w9WgXcQ" })).toMatchObject({ variant: "classic", side: "left" });
  });

  it("accepts the three text-with-image presentations", () => {
    for (const variant of ["image-left", "image-right", "image-top"] as const) {
      expect(blockSchema.parse({ ...emptyBlock("text"), variant }), variant).toMatchObject({ type: "text", variant });
    }
  });

  it("keeps the original layout for blocks saved before layouts existed", () => {
    const original: [BlockType, string][] = [["text", "classic"], ["cta", "dark"], ["faq", "list"], ["products", "grid"], ["thematic", "grid"], ["testimonials", "cards"], ["process", "cards"], ["services", "cards"], ["advantages", "cards"], ["hero", "overlay"], ["delivery", "map"], ["packages", "cards"]];
    for (const [type, variant] of original) {
      const saved: Partial<Block & { variant: string }> = { ...emptyBlock(type) };
      delete saved.variant;
      expect(blockSchema.parse(saved), type).toMatchObject({ variant });
    }
  });
});

describe("editor links", () => {
  it("accepts site paths, anchors, http(s), mailto and tel", () => {
    for (const href of ["/catalogue", "#a-propos", "https://exemple.fr", "mailto:a@b.fr", "tel:+33600000000"]) expect(isSafeHref(href)).toBe(true);
  });

  it("refuses scripts and protocol-relative links", () => {
    for (const href of ["javascript:alert(1)", " JavaScript:alert(1)", "data:text/html,x", "//evil.example", "vbscript:x"]) expect(isSafeHref(href)).toBe(false);
  });

  it("keeps only the label of an unsafe link in rich text", () => {
    expect(parseInline("voir [ici](javascript:alert`1`)")).toEqual([{ kind: "text", text: "voir " }, { kind: "text", text: "ici" }]);
    expect(parseInline("**Gras** et [devis](/demande-de-devis)")).toEqual([
      { kind: "bold", text: "Gras" },
      { kind: "text", text: " et " },
      { kind: "link", text: "devis", href: "/demande-de-devis" },
    ]);
  });
});

describe("rich text", () => {
  it("keeps supported editor formatting and removes unsafe markup and attributes", () => {
    expect(sanitizeProductHtml('<p onclick="alert(1)">Texte <strong>gras</strong></p><script>alert(1)</script><a href="javascript:alert(1)">lien</a>')).toBe("<p>Texte <strong>gras</strong></p><a>lien</a>");
  });
  it("accepts rich HTML in block text and nested item descriptions", () => {
    const html = '<p>Texte <strong>enrichi</strong> avec <em>italique</em>.</p>';
    const cta = blockSchema.parse({ ...emptyBlock("cta"), text: html });
    if (cta.type !== "cta") throw new Error("cta expected");
    expect(cta.text).toBe(html);
    const features = blockSchema.parse({ ...emptyBlock("features"), items: [{ title: "Étape", text: html, icon: "check" }] });
    if (features.type !== "features") throw new Error("features expected");
    expect(features.items[0].text).toBe(html);
  });
  it("splits paragraphs, headings and lists", () => {
    const blocks = parseRichText("## Titre\n\nLigne 1\nLigne 2\n\n- un\n- deux");
    expect(blocks.map((b) => b.kind)).toEqual(["h", "p", "ul"]);
    expect(blocks[1]).toEqual({ kind: "p", inlines: [{ kind: "text", text: "Ligne 1 Ligne 2" }] });
    expect(blocks[2].kind === "ul" && blocks[2].items).toHaveLength(2);
  });
});

describe("page content schema", () => {
  it("only allows images that next/image can load", () => {
    expect(isAllowedImageUrl(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/catalog/media/a.webp`)).toBe(true);
    expect(isAllowedImageUrl("https://images.unsplash.com/photo-1")).toBe(true);
    expect(isAllowedImageUrl("https://evil.example/a.png")).toBe(false);
  });

  it("accepts only MP4 assets stored in the public catalog bucket", () => {
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
    expect(videoSchema.safeParse({ url: `${base}/storage/v1/object/public/catalog/media/demo.mp4`, alt: "Vidéo de démonstration" }).success).toBe(true);
    expect(videoSchema.safeParse({ url: "https://evil.example/demo.mp4", alt: "Vidéo" }).success).toBe(false);
  });

  it("keeps legacy hero images valid and supports the new media carousel", () => {
    const image = { url: "https://images.unsplash.com/photo-1", alt: "Salle de réception", focus: "50% 50%" };
    const video = { url: `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/catalog/media/demo.mp4`, alt: "Vidéo de présentation" };
    expect(blockSchema.safeParse({ id: "legacy", type: "hero", title: "Ancien hero", image }).success).toBe(true);
    expect(blockSchema.safeParse({ id: "background", type: "hero", title: "Image", media_mode: "image", image }).success).toBe(true);
    expect(blockSchema.safeParse({ id: "carousel", type: "hero", title: "Carrousel", media_mode: "carousel", images: [image], autoplay: true, interval: 5 }).success).toBe(true);
    expect(blockSchema.safeParse({ id: "video", type: "hero", title: "Vidéo", media_mode: "video", video }).success).toBe(true);
    expect(blockSchema.safeParse({ id: "bad-mode", type: "hero", title: "Mode invalide", media_mode: "audio" }).success).toBe(false);
    expect(blockSchema.safeParse({ id: "too-many", type: "hero", title: "Trop d’images", media_mode: "carousel", images: Array(11).fill(image) }).success).toBe(false);
  });
  it("requires alt text on images", () => {
    const image = { url: "https://images.unsplash.com/photo-1", alt: " ", focus: "50% 50%" };
    expect(blockSchema.safeParse({ id: "x", type: "image", image }).success).toBe(false);
  });

  it("gives every block type valid defaults, except pictures that still need an image", () => {
    const types: BlockType[] = ["hero", "text", "custom", "cta", "faq", "products", "categories", "features", "testimonials", "beforeAfter", "thematic", "process", "services"];
    for (const type of types) expect(blockSchema.safeParse(emptyBlock(type)).success, type).toBe(true);
    expect(blockSchema.safeParse(emptyBlock("image")).success).toBe(false);
  });

  it("accepts the home page seeded by the migration (a rejected seed would blank the home page)", () => {
    const sql = readFileSync("supabase/migrations/20261130000008_cms.sql", "utf8");
    const json = sql.split("$json$")[1];
    const parsed = contentSchema.safeParse(JSON.parse(json));
    expect(parsed.error?.issues).toBeUndefined();
    const anchors = parsed.data!.blocks.map((b) => b.anchor);
    expect(anchors).toEqual(expect.arrayContaining(["a-propos", "fonctionnement"])); // header links /#a-propos
  });
});

describe("reserved slugs", () => {
  it("cover every top-level route of the app", () => {
    const routes = (dir: string) => readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && !/^[([]/.test(d.name)).map((d) => d.name);
    for (const route of [...routes("src/app"), ...routes("src/app/(site)"), ...routes("src/app/(auth)")]) {
      if (route !== "actions") expect(RESERVED_SLUGS, route).toContain(route);
    }
  });
});
