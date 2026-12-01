"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Scale, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MAX_COMPARE } from "@/lib/compare";

/** Products picked for comparison, kept in localStorage (same pattern as the cart). */
type Item = { slug: string; name: string };
const KEY = "esil-compare-v1";
const EMPTY: Item[] = [];
let items: Item[] = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function read(): Item[] {
  if (!loaded && typeof window !== "undefined") {
    loaded = true;
    try {
      const raw = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
      items = Array.isArray(raw) ? raw.filter((i): i is Item => typeof i?.slug === "string" && typeof i?.name === "string").slice(0, MAX_COMPARE) : EMPTY;
    } catch {
      items = EMPTY;
    }
  }
  return items;
}

function write(next: Item[]) {
  items = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode: keep it in memory */
  }
  listeners.forEach((l) => l());
}

function useCompare() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => EMPTY, // server render and first hydration: nothing selected, avoids a mismatch
  );
}

export const compareHref = (list: Item[]) => `/comparer?produits=${list.map((i) => i.slug).join(",")}`;

export function CompareToggle({ slug, name }: { slug: string; name: string }) {
  const list = useCompare();
  const selected = list.some((i) => i.slug === slug);
  const full = !selected && list.length >= MAX_COMPARE;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
      <Button type="button" variant="outline" size="sm" aria-pressed={selected} disabled={full} onClick={() => write(selected ? list.filter((i) => i.slug !== slug) : [...list, { slug, name }])}>
        <Scale /> {selected ? "Retirer du comparateur" : "Comparer"}
      </Button>
      {full && <span className="text-muted-foreground">{MAX_COMPARE} produits maximum dans le comparateur.</span>}
      {list.length > 1 && selected && <Link href={compareHref(list)} className="text-brass-deep underline">Comparer {list.length} produits</Link>}
    </div>
  );
}

/** Floating reminder on every page once at least two products are picked. */
export function CompareBar() {
  const list = useCompare();
  if (list.length < 2) return null;
  return (
    <aside aria-label="Comparateur" className="bg-ink text-paper fixed bottom-4 left-4 z-30 flex items-center gap-2 rounded-full py-1.5 pr-1.5 pl-4 text-sm shadow-lg">
      <Scale className="text-brass size-4" aria-hidden /> {list.length} produits
      <Button asChild size="sm" className="rounded-full"><Link href={compareHref(list)}>Comparer</Link></Button>
      <Button type="button" size="icon-sm" variant="ghost" className="hover:bg-paper/10 hover:text-paper rounded-full" aria-label="Vider le comparateur" onClick={() => write([])}><X /></Button>
    </aside>
  );
}

export function CompareRemove({ slug }: { slug: string }) {
  const list = useCompare();
  return (
    <Button asChild variant="ghost" size="sm">
      <Link href={compareHref(list.filter((i) => i.slug !== slug))} onClick={() => write(list.filter((i) => i.slug !== slug))}>Retirer</Link>
    </Button>
  );
}
