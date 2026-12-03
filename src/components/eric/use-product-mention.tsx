"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import Image from "next/image";
import Link from "next/link";
import { Package } from "lucide-react";
import type { SearchSuggestion } from "@/app/api/recherche/route";
import { cn } from "@/lib/utils";

type Product = Pick<SearchSuggestion, "label" | "href" | "detail" | "imageUrl">;

/** Wire format sent to the model (see PRODUCT_MENTION_RULE in lib/eric/server.ts). */
const MENTION = /@\[([^\]]{1,160})\]\((\/produits\/[\w-]+)\)/g;

/** Product mentions in a sent message, rendered as links; the rest stays plain text. */
export function MentionText({ text }: { text: string }) {
  const parts = text.split(MENTION);
  // split() with two groups yields [text, label, href, text, label, href, …].
  return parts.map((part, index) => index % 3 === 1
    ? <Link key={index} href={parts[index + 1]} className="text-brass-deep font-medium underline-offset-2 hover:underline">@{part}</Link>
    : index % 3 === 2 ? null : part);
}

/** "@" in a chat textarea opens a catalogue picker; picked products are sent as @[Name](/produits/slug). */
export function useProductMention(draft: string, setDraft: (value: string) => void, inputRef: RefObject<HTMLTextAreaElement | null>) {
  const listId = useId();
  const [query, setQuery] = useState<string | null>(null);
  const [results, setResults] = useState<{ q: string; items: Product[] }>({ q: "", items: [] });
  const [active, setActive] = useState(0);
  // Visible name -> product path, for the products picked in the current draft.
  const picked = useRef(new Map<string, string>());
  const term = query?.trim() ?? "";

  useEffect(() => {
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/recherche?q=${encodeURIComponent(term)}`, { signal: controller.signal })
        .then((response) => response.json() as Promise<{ suggestions: SearchSuggestion[] }>)
        .then(({ suggestions }) => {
          setResults({ q: term, items: suggestions.filter((s) => s.kind === "product") });
          setActive(0);
        })
        .catch(() => undefined);
    }, 150);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [term]);

  const open = query !== null;
  const items = results.q === term ? results.items : [];

  const onChange = (value: string, caret: number) => {
    setDraft(value);
    const match = /(?:^|\s)@([^@\n]{0,40})$/.exec(value.slice(0, caret));
    // A product already picked ends the search, so typing after it does not reopen the menu.
    const already = match && [...picked.current.keys()].some((label) => match[1].startsWith(label));
    setQuery(match && !already ? match[1] : null);
  };

  const pick = (item: Product) => {
    const input = inputRef.current;
    const caret = input?.selectionStart ?? draft.length;
    const at = draft.slice(0, caret).lastIndexOf("@");
    if (at < 0) return;
    const label = item.label.replace(/[[\]]/g, "");
    picked.current.set(label, item.href);
    setDraft(`${draft.slice(0, at)}@${label} ${draft.slice(caret)}`);
    setQuery(null);
    const position = at + label.length + 2;
    requestAnimationFrame(() => { input?.focus(); input?.setSelectionRange(position, position); });
  };

  /** Returns true when the key was used by the picker (the caller must not send the message). */
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): boolean => {
    if (!open) return false;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      setQuery(null);
      return true;
    }
    if (!items.length) return false;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setActive((current) => (current + (event.key === "ArrowDown" ? 1 : items.length - 1)) % items.length);
      return true;
    }
    if (event.key === "Enter" || event.key === "Tab") {
      event.preventDefault();
      pick(items[active] ?? items[0]);
      return true;
    }
    return false;
  };

  /** Turns the visible "@Name" of picked products into the wire format, longest names first. */
  const expand = (text: string) => {
    let out = text;
    for (const [label, href] of [...picked.current].sort((a, b) => b[0].length - a[0].length)) out = out.split(`@${label}`).join(`@[${label}](${href})`);
    return out;
  };

  /** Back from the wire format to the visible one (editing a sent message). */
  const load = (text: string) => text.replace(MENTION, (_, label: string, href: string) => {
    picked.current.set(label, href);
    return `@${label}`;
  });

  const reset = () => { picked.current.clear(); setQuery(null); };

  const inputProps = {
    role: "combobox" as const,
    "aria-autocomplete": "list" as const,
    "aria-expanded": open,
    "aria-controls": open ? listId : undefined,
    "aria-activedescendant": open && items.length ? `${listId}-${active}` : undefined,
  };

  const menu = open ? (
    <div id={listId} role="listbox" aria-label="Produits du catalogue" className="absolute inset-x-0 bottom-full z-20 mb-2 max-h-72 overflow-y-auto rounded-xl border bg-white py-1 shadow-[0_12px_32px_rgba(27,24,18,0.14)]">
      {items.length ? items.map((item, index) => (
        <div
          key={item.href}
          id={`${listId}-${index}`}
          role="option"
          aria-selected={index === active}
          // mousedown, not click: keeps the focus (and the caret) in the textarea.
          onMouseDown={(event) => { event.preventDefault(); pick(item); }}
          onMouseEnter={() => setActive(index)}
          className={cn("flex cursor-pointer items-center gap-3 px-3 py-2 text-sm", index === active && "bg-muted")}
        >
          <span className="bg-muted relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-md">
            {item.imageUrl ? <Image src={item.imageUrl} alt="" fill sizes="36px" className="object-cover" /> : <Package className="text-brass size-4" aria-hidden />}
          </span>
          <span className="min-w-0 flex-1 truncate">{item.label}</span>
          {item.detail ? <span className="text-muted-foreground shrink-0 text-xs">{item.detail}</span> : null}
        </div>
      )) : (
        <p className="text-muted-foreground px-3 py-2 text-xs" role="status">
          {term.length < 2 ? "Tapez le nom d'un produit du catalogue…" : results.q !== term ? "Recherche…" : "Aucun produit trouvé."}
        </p>
      )}
    </div>
  ) : null;

  return { onChange, onKeyDown, expand, load, reset, inputProps, menu };
}
