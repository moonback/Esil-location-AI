import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { categoryTree, treeOptions } from "@/lib/categories";
import { floatingContactSchema, footerMenuSchema, isOpenNow, mainMenuSchema, whatsappDigits } from "@/lib/cms/menu";

const cat = (id: string, parent_id: string | null, sort_order = 0) => ({ id, slug: id, name: id.toUpperCase(), parent_id, sort_order });

describe("category tree", () => {
  const all = [cat("mobilier", null), cat("lounge", "mobilier"), cat("canapes", "lounge"), cat("sono", null)];

  it("lists a category with all its sub-categories", () => {
    const tree = categoryTree(all);
    expect(tree.top.map((c) => c.id)).toEqual(["mobilier", "sono"]);
    expect(tree.descendantIds("mobilier").sort()).toEqual(["canapes", "lounge", "mobilier"]);
    expect(tree.ancestors("canapes").map((c) => c.id)).toEqual(["mobilier", "lounge", "canapes"]);
    expect(treeOptions(all).map((o) => o.name)).toEqual(["MOBILIER", "MOBILIER › LOUNGE", "MOBILIER › LOUNGE › CANAPES", "SONO"]);
  });

  it("hides the subtree of a hidden (missing) parent", () => {
    const tree = categoryTree(all.filter((c) => c.id !== "mobilier"));
    expect(tree.list.map((c) => c.id)).toEqual(["sono"]);
  });

  it("never loops on a cycle (the header renders the tree on every page)", () => {
    const cyclic = [cat("a", "b"), cat("b", "a"), cat("c", null)];
    const tree = categoryTree(cyclic);
    expect(tree.list.map((c) => c.id)).toEqual(["c"]);
    expect(tree.ancestors("a").length).toBe(2);
    expect(tree.descendantIds("c")).toEqual(["c"]);
  });
});

describe("menus", () => {
  it("accept the navigation seeded by the migration", () => {
    const sql = readFileSync("supabase/migrations/20261130000009_navigation.sql", "utf8");
    const [, main, , footer] = sql.split("$json$");
    expect(mainMenuSchema.safeParse(JSON.parse(main)).error?.issues).toBeUndefined();
    expect(footerMenuSchema.safeParse(JSON.parse(footer)).error?.issues).toBeUndefined();
    expect(JSON.parse(main).map((i: { href: string }) => i.href)).toContain("/#a-propos");
  });

  it("refuse unsafe links", () => {
    const item = { id: "x", label: "X", href: "javascript:alert(1)" };
    expect(mainMenuSchema.safeParse([item]).success).toBe(false);
    expect(footerMenuSchema.safeParse([{ id: "f", title: "Liens", links: [{ label: "x", href: "//evil.example" }] }]).success).toBe(false);
  });
});

describe("floating contact", () => {
  it("normalises WhatsApp numbers to international digits", () => {
    expect(whatsappDigits("06 12 34 56 78")).toBe("33612345678");
    expect(whatsappDigits("+33 6 12 34 56 78")).toBe("33612345678");
    expect(whatsappDigits("0032 470 12 34 56")).toBe("32470123456");
    expect(whatsappDigits("12")).toBeNull();
    expect(whatsappDigits("hello")).toBeNull();
  });

  it("uses Paris time for opening hours, end excluded", () => {
    const hours = { days: [1, 2, 3, 4, 5], start: "09:00", end: "18:00" };
    // 2026-12-01 is a Tuesday; Paris is UTC+1 in winter.
    expect(isOpenNow(hours, new Date("2026-12-01T08:00:00Z"))).toBe(true); // 09:00 Paris
    expect(isOpenNow(hours, new Date("2026-12-01T07:59:00Z"))).toBe(false); // 08:59 Paris
    expect(isOpenNow(hours, new Date("2026-12-01T17:00:00Z"))).toBe(false); // 18:00 Paris
    expect(isOpenNow(hours, new Date("2026-12-05T10:00:00Z"))).toBe(false); // Saturday
  });

  it("needs at least one channel and coherent hours to be enabled", () => {
    expect(floatingContactSchema.safeParse({ enabled: true }).success).toBe(false);
    expect(floatingContactSchema.safeParse({ enabled: true, phone: "01 23 45 67 89", start: "18:00", end: "09:00" }).success).toBe(false);
    expect(floatingContactSchema.safeParse({ enabled: true, phone: "01 23 45 67 89" }).success).toBe(true);
  });
});
