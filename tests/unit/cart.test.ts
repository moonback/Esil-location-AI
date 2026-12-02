import { beforeEach, describe, expect, it, vi } from "vitest";

// Minimal browser globals for the cart store (it persists to localStorage).
const storage = new Map<string, string>();
vi.stubGlobal("window", {
  localStorage: {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => void storage.set(k, v),
  },
  addEventListener: () => {},
  removeEventListener: () => {},
});

const item = (id: string, stock = 5, price = 1000) => ({ productId: id, slug: id, name: `Produit ${id}`, imageUrl: null, dailyPriceCents: price, stock });

async function freshStore(initial?: string) {
  storage.clear();
  if (initial !== undefined) storage.set("esil-cart-v1", initial);
  vi.resetModules();
  return import("@/components/cart/use-cart");
}

const saved = () => JSON.parse(storage.get("esil-cart-v1") ?? "{}");

describe("cart store", () => {
  beforeEach(() => storage.clear());

  it("adds, merges duplicates and caps quantities at the stock", async () => {
    const { cartActions } = await freshStore();
    cartActions.add(item("a", 5), 2);
    cartActions.add(item("a", 5), 10);
    cartActions.add(item("b", 3), 1);
    expect(saved().items.map((i: { productId: string; quantity: number }) => [i.productId, i.quantity])).toEqual([["a", 5], ["b", 1]]);
  });

  it("updates, removes and clears", async () => {
    const { cartActions } = await freshStore();
    cartActions.add(item("a", 5), 1);
    cartActions.add(item("b", 5), 1);
    cartActions.setQuantity("a", 0);
    expect(saved().items[0].quantity).toBe(1);
    cartActions.setQuantity("a", 4);
    expect(saved().items[0].quantity).toBe(4);
    cartActions.remove("b");
    expect(saved().items).toHaveLength(1);
    cartActions.setPeriod("2026-12-18", "2026-12-20");
    cartActions.clear();
    expect(saved()).toEqual({ items: [], startDate: null, endDate: null, deliveryMode: "delivery" });
  });

  it("applies fresh server prices and drops products that disappeared", async () => {
    const { cartActions } = await freshStore();
    cartActions.add(item("a", 5, 1000), 4);
    cartActions.add(item("gone", 5), 1);
    cartActions.refresh(new Map([["a", { dailyPriceCents: 1500, stock: 2, name: "Produit A", degressive: false, weekend: true }]]));
    expect(saved().items).toEqual([expect.objectContaining({ productId: "a", dailyPriceCents: 1500, quantity: 2, stock: 2, degressive: false, weekend: true })]);
  });

  it("remembers delivery or pickup, and defaults to delivery", async () => {
    const { cartActions } = await freshStore();
    cartActions.add(item("a", 5), 1);
    expect(saved().deliveryMode).toBe("delivery");
    cartActions.setDeliveryMode("pickup");
    expect(saved().deliveryMode).toBe("pickup");
  });

  it("survives a reload and ignores corrupted storage", async () => {
    const { cartActions } = await freshStore();
    cartActions.add(item("a"), 2);
    cartActions.setPeriod("2026-12-18", "2026-12-20");
    const persisted = storage.get("esil-cart-v1")!;

    const reloaded = await freshStore(persisted);
    reloaded.cartActions.add(item("b"), 1);
    expect(saved().items.map((i: { productId: string }) => i.productId)).toEqual(["a", "b"]);
    expect(saved().startDate).toBe("2026-12-18");

    const corrupted = await freshStore('{"items":[{"productId":1,"quantity":"x"}],"startDate":"demain"}');
    corrupted.cartActions.add(item("c"), 1);
    expect(saved()).toEqual({ items: [expect.objectContaining({ productId: "c" })], startDate: null, endDate: null, deliveryMode: "delivery" });
  });
});
