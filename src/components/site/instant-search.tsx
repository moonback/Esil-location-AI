"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { FileText, FolderTree, Search } from "lucide-react";
import type { SearchSuggestion } from "@/app/api/recherche/route";
import { cn } from "@/lib/utils";

/** Search box with live suggestions (ARIA combobox). Without JS, or on Enter with nothing highlighted, it submits to /catalogue. */
export function InstantSearch({ className, tone = "dark", onNavigate }: { className?: string; tone?: "dark" | "light"; onNavigate?: () => void }) {
  const router = useRouter();
  const id = useId();
  const listId = `${id}-list`;
  const [q, setQ] = useState("");
  const [items, setItems] = useState<SearchSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const controller = new AbortController(); // a slow earlier response never overwrites a newer one
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/recherche?q=${encodeURIComponent(term)}`, { signal: controller.signal });
        const json = (await res.json()) as { suggestions: SearchSuggestion[] };
        setItems(json.suggestions);
        setActive(-1);
        setOpen(true);
      } catch {
        /* aborted or offline: keep the previous list */
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q]);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const go = (href: string) => {
    setOpen(false);
    setQ("");
    onNavigate?.();
    router.push(href);
  };
  const shown = open && q.trim().length >= 2;
  const dark = tone === "dark";

  return (
    <div ref={box} className={cn("relative", className)}>
      <form action="/catalogue" role="search" onSubmit={(e) => { if (active >= 0 && items[active]) { e.preventDefault(); go(items[active].href); } else onNavigate?.(); }}>
        <label htmlFor={`${id}-input`} className="sr-only">Rechercher du matériel, une catégorie ou une page</label>
        <Search aria-hidden className={cn("absolute top-1/2 left-3 size-4 -translate-y-1/2", dark ? "text-paper/60" : "text-muted-foreground")} />
        <input
          id={`${id}-input`}
          name="q"
          type="search"
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={shown}
          aria-controls={listId}
          aria-activedescendant={shown && active >= 0 ? `${id}-opt-${active}` : undefined}
          placeholder="Rechercher du matériel…"
          value={q}
          onChange={(e) => { setQ(e.target.value); if (e.target.value.trim().length < 2) setOpen(false); }}
          onFocus={() => items.length && setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
            else if (e.key === "ArrowDown" && items.length) { e.preventDefault(); setOpen(true); setActive((a) => (a + 1) % items.length); }
            else if (e.key === "ArrowUp" && items.length) { e.preventDefault(); setActive((a) => (a <= 0 ? items.length - 1 : a - 1)); }
          }}
          className={cn(
            "h-9 w-full rounded-md border pr-3 pl-9 text-sm outline-none",
            dark ? "border-paper/20 bg-paper/5 text-paper placeholder:text-paper/50 focus:border-brass" : "border-input bg-white h-10",
          )}
        />
      </form>
      <div id={listId} role="listbox" aria-label="Suggestions" hidden={!shown} className="text-foreground absolute top-full right-0 z-50 mt-1 max-h-[70vh] w-[26rem] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-md border bg-white py-1 shadow-lg">
        {items.length === 0 ? (
          <p className="text-muted-foreground px-3 py-3 text-sm">{loading ? "Recherche…" : "Aucun résultat. Appuyez sur Entrée pour chercher dans le catalogue."}</p>
        ) : (
          items.map((s, i) => (
            <div
              key={s.href}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => go(s.href)}
              className={cn("flex cursor-pointer items-center gap-3 px-3 py-2 text-sm", i === active && "bg-linen")}
            >
              <span className="bg-linen relative grid size-9 shrink-0 place-items-center overflow-hidden rounded">
                {s.kind === "product" && s.imageUrl ? <Image src={s.imageUrl} alt="" fill sizes="36px" className="object-cover" /> : s.kind === "category" ? <FolderTree className="text-brass size-4" aria-hidden /> : <FileText className="text-brass size-4" aria-hidden />}
              </span>
              <span className="min-w-0 flex-1 truncate">{s.label}</span>
              {s.detail && <span className="text-muted-foreground shrink-0 text-xs">{s.detail}</span>}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
