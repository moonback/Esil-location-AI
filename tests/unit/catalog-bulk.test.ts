import { describe, expect, it } from "vitest";
import { adjustPrice, bulkIdsSchema, fitsUnder, isInsideSelection, productBulkSchema } from "@/lib/products/bulk";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
// A › B › C, plus D at the top level.
const cats = [
  { id: id(1), slug: "a", name: "A", parent_id: null, sort_order: 10 },
  { id: id(2), slug: "b", name: "B", parent_id: id(1), sort_order: 10 },
  { id: id(3), slug: "c", name: "C", parent_id: id(2), sort_order: 10 },
  { id: id(4), slug: "d", name: "D", parent_id: null, sort_order: 20 },
];

describe("catalogue bulk edits", () => {
  it("adjusts prices by percent, amount or fixed value, rounded and clamped", () => {
    expect(adjustPrice(1000, { mode: "percent", value: 10 })).toBe(1100);
    expect(adjustPrice(999, { mode: "percent", value: -15 })).toBe(849);
    expect(adjustPrice(1000, { mode: "amount", value: -2.5 })).toBe(750);
    expect(adjustPrice(1000, { mode: "amount", value: -50 })).toBe(0);
    expect(adjustPrice(1000, { mode: "set", value: 19.99 })).toBe(1999);
    expect(adjustPrice(90_000_000, { mode: "percent", value: 50 })).toBe(100_000_000);
  });

  it("validates ids and changes", () => {
    expect(bulkIdsSchema.safeParse([]).success).toBe(false);
    expect(bulkIdsSchema.safeParse(["x"]).success).toBe(false);
    expect(bulkIdsSchema.parse([id(1), id(1)])).toEqual([id(1)]);
    expect(productBulkSchema.safeParse({ kind: "price", mode: "percent", value: Number.NaN }).success).toBe(false);
    expect(productBulkSchema.safeParse({ kind: "delete" }).success).toBe(false);
    expect(productBulkSchema.safeParse({ kind: "price", mode: "set", value: -1 }).success).toBe(false);
    expect(productBulkSchema.safeParse({ kind: "price", mode: "percent", value: -101 }).success).toBe(false);
    expect(productBulkSchema.safeParse({ kind: "price", mode: "amount", value: -5 }).success).toBe(true);
  });

  it("refuses a target inside the selection and moves that would exceed three levels", () => {
    expect(isInsideSelection(cats, [id(1)], id(3))).toBe(true);
    expect(isInsideSelection(cats, [id(2)], id(4))).toBe(false);
    expect(fitsUnder(cats, id(2), id(4))).toBe(true); // D › B › C
    expect(fitsUnder(cats, id(1), id(4))).toBe(false); // D › A › B › C
    expect(fitsUnder(cats, id(3), null)).toBe(true);
  });
});
