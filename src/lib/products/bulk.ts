/** Admin bulk edits of products and categories: input schemas and pure helpers (shared by the server actions and tests). */
import { z } from "zod";
import { categoryTree, type TreeCategory } from "@/lib/categories";

export const MAX_BULK = 200;
export const MAX_PRICE_CENTS = 100_000_000;

export const bulkIdsSchema = z.array(z.uuid()).min(1, "Sélectionnez au moins un élément.").max(MAX_BULK, `${MAX_BULK} éléments maximum à la fois.`).transform((ids) => [...new Set(ids)]);

export const productBulkSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("category"), categoryId: z.uuid("Catégorie requise.") }),
  z.object({ kind: z.literal("active"), value: z.boolean() }),
  z.object({ kind: z.literal("featured"), value: z.boolean() }),
  // set: new price in euros; amount: euros to add (negative to lower); percent: change in % (negative to lower).
  z
    .object({ kind: z.literal("price"), mode: z.enum(["set", "amount", "percent"]), value: z.number().finite().min(-1_000_000).max(1_000_000) })
    .refine((p) => !(p.mode === "set" && p.value < 0) && !(p.mode === "percent" && p.value < -100), "Valeur hors limites."),
]);
export type ProductBulkChange = z.infer<typeof productBulkSchema>;
export type PriceChange = Extract<ProductBulkChange, { kind: "price" }>;

export const categoryBulkSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("parent"), parentId: z.uuid().nullable() }),
  z.object({ kind: z.literal("active"), value: z.boolean() }),
]);
export type CategoryBulkChange = z.infer<typeof categoryBulkSchema>;

/** New daily price in cents, rounded to the cent and kept within what the database accepts. */
export function adjustPrice(cents: number, { mode, value }: Pick<PriceChange, "mode" | "value">): number {
  const next = mode === "set" ? value * 100 : mode === "amount" ? cents + value * 100 : cents * (1 + value / 100);
  return Math.min(MAX_PRICE_CENTS, Math.max(0, Math.round(next)));
}

/** True when `targetId` is one of the selected categories or sits below one of them (moving there would create a cycle). */
export function isInsideSelection(all: TreeCategory[], selected: string[], targetId: string): boolean {
  const tree = categoryTree(all);
  return selected.some((id) => tree.descendantIds(id).includes(targetId));
}

/** True when `id` and its whole subtree still fit within three levels once placed under `parentId` (null = top level). */
export function fitsUnder(all: TreeCategory[], id: string, parentId: string | null): boolean {
  const tree = categoryTree(all);
  const level = (c: string) => tree.ancestors(c).length;
  const height = Math.max(...tree.descendantIds(id).map((d) => level(d) - level(id) + 1));
  return (parentId ? level(parentId) : 0) + height <= 3;
}
