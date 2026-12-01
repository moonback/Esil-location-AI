import { beforeAll, describe, expect, it } from "vitest";
import { anonClient, createUser, service, uid, type Client } from "./helpers";

let admin: Client;

beforeAll(async () => {
  admin = (await createUser("admin")).client;
});

const content = (title: string) => ({ title, description: "", image: null, excerpt: "", blocks: [] });

async function page(opts: { versions: { title: string; inHours: number }[]; active?: boolean }) {
  const slug = `test-${uid()}`;
  const { data, error } = await admin.from("pages").insert({ kind: "page", slug, draft: content("Brouillon secret"), is_active: opts.active ?? true }).select("id").single();
  if (error) throw error;
  for (const v of opts.versions) {
    const { error: e } = await admin.from("page_versions").insert({ page_id: data.id, content: content(v.title), publish_at: new Date(Date.now() + v.inHours * 3_600_000).toISOString() });
    if (e) throw e;
  }
  return slug;
}

const live = (slug: string) => anonClient().from("published_pages").select("content").eq("slug", slug).maybeSingle();

describe("pages and publishing", () => {
  it("never exposes drafts or versions to visitors and customers", async () => {
    await page({ versions: [{ title: "Publiée", inHours: -1 }] });
    const { client: customer } = await createUser();
    for (const db of [anonClient(), customer]) {
      expect((await db.from("pages").select("id")).data ?? []).toEqual([]);
      expect((await db.from("page_versions").select("id")).data ?? []).toEqual([]);
    }
    expect((await anonClient().from("pages").insert({ kind: "page", slug: `x-${uid()}`, draft: {} })).error).not.toBeNull();
    expect((await customer.from("pages").insert({ kind: "page", slug: `x-${uid()}`, draft: {} })).error).not.toBeNull();
  });

  it("shows the latest version whose date has passed, never the draft", async () => {
    const slug = await page({ versions: [{ title: "Ancienne", inHours: -48 }, { title: "Actuelle", inHours: -1 }, { title: "Future", inHours: 24 }] });
    const { data } = await live(slug);
    expect((data?.content as { title: string }).title).toBe("Actuelle");
    expect(JSON.stringify(data)).not.toContain("Brouillon secret");
  });

  it("hides pages that are only scheduled or taken offline", async () => {
    expect((await live(await page({ versions: [{ title: "Bientôt", inHours: 2 }] }))).data).toBeNull();
    expect((await live(await page({ versions: [{ title: "Retirée", inHours: -1 }], active: false }))).data).toBeNull();
  });

  it("ships a published home page", async () => {
    const { data } = await anonClient().from("published_pages").select("content").eq("kind", "page").eq("slug", "accueil").single();
    expect((data?.content as { blocks: unknown[] }).blocks.length).toBeGreaterThan(3);
  });
});

describe("testimonials", () => {
  it("cannot be published without the customer's consent date", async () => {
    const { error } = await admin.from("testimonials").insert({ author_name: "Claire", quote: "Parfait !", is_published: true });
    expect(error?.message).toContain("testimonials_consent_check");
  });

  it("are visible to visitors only once published", async () => {
    const name = `Client ${uid()}`;
    await service.from("testimonials").insert([
      { author_name: name, quote: "Brouillon", is_published: false },
      { author_name: name, quote: "Publié", is_published: true, consent_on: "2026-11-01" },
    ]);
    const { data } = await anonClient().from("testimonials").select("quote").eq("author_name", name);
    expect(data).toEqual([{ quote: "Publié" }]);
  });
});

describe("media library", () => {
  it("is admin-only and requires alt text", async () => {
    expect((await anonClient().from("media").select("id")).data ?? []).toEqual([]);
    const row = { url: "https://images.unsplash.com/x", storage_path: `media/${uid()}.jpg` };
    expect((await admin.from("media").insert({ ...row, alt: "  " })).error).not.toBeNull();
    expect((await admin.from("media").insert({ ...row, alt: "Chapiteau blanc" })).error).toBeNull();
  });
});
