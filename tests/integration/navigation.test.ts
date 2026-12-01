import { beforeAll, describe, expect, it } from "vitest";
import { anonClient, createProduct, createUser, service, uid, type Client } from "./helpers";

let admin: Client;

beforeAll(async () => {
  admin = (await createUser("admin")).client;
});

async function category(parent_id: string | null = null) {
  const slug = `cat-${uid()}`;
  const { data, error } = await admin.from("categories").insert({ name: slug, slug, parent_id }).select("id").single();
  if (error) throw error;
  return data.id;
}

describe("menus", () => {
  it("are readable by visitors but only writable by admins", async () => {
    const anon = anonClient();
    const { data } = await anon.from("menus").select("key").order("key");
    expect(data?.map((m) => m.key)).toEqual(["footer", "main"]);
    expect((await anon.from("menus").update({ items: [] }).eq("key", "main").select()).data ?? []).toEqual([]);
    const { client: customer } = await createUser();
    expect((await customer.from("menus").update({ items: [] }).eq("key", "main").select()).data ?? []).toEqual([]);
    const { data: still } = await service.from("menus").select("items").eq("key", "main").single();
    expect((still!.items as unknown[]).length).toBeGreaterThan(0);
  });
});

describe("sub-categories", () => {
  it("refuse cycles", async () => {
    const a = await category();
    const b = await category(a);
    const { error } = await admin.from("categories").update({ parent_id: b }).eq("id", a);
    expect(error?.message).toContain("CATEGORY_CYCLE");
    expect((await admin.from("categories").update({ parent_id: a }).eq("id", a)).error?.message).toContain("CATEGORY_CYCLE");
  });

  it("stop at three levels", async () => {
    const l1 = await category();
    const l2 = await category(l1);
    const l3 = await category(l2);
    const { error } = await admin.from("categories").insert({ name: "trop", slug: `cat-${uid()}`, parent_id: l3 });
    expect(error?.message).toContain("CATEGORY_TOO_DEEP");
  });
});

describe("feature filters", () => {
  it("match products on an exact feature label and value", async () => {
    const white = await createProduct(5);
    const black = await createProduct(5);
    await service.from("products").update({ features: [{ label: "Couleur", value: "Blanc" }] }).eq("id", white.id);
    await service.from("products").update({ features: [{ label: "Couleur", value: "Noir" }] }).eq("id", black.id);
    const { data } = await anonClient().from("products").select("id").in("id", [white.id, black.id]).filter("features", "cs", JSON.stringify([{ label: "Couleur", value: "Blanc" }]));
    expect(data).toEqual([{ id: white.id }]);
  });
});
