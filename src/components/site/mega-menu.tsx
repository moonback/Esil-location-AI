"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import type { NavItem } from "@/lib/data/navigation";
import { formatEuros, priceUnit } from "@/lib/pricing";
import { cn } from "@/lib/utils";

export const hasPanel = (item: NavItem) => item.columns.length > 0 || item.featured.length > 0 || !!item.promo;

/** Desktop navigation. Entries with columns open a full-width panel (disclosure pattern: button + aria-expanded). */
export function MegaMenu({ items }: { items: NavItem[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const nav = useRef<HTMLElement>(null);
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({});
  const hovered = useRef<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !nav.current?.contains(e.target as Node) && setOpen(null);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  return (
    <nav
      ref={nav}
      aria-label="Navigation principale"
      className="hidden xl:block"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          buttons.current[open]?.focus();
          setOpen(null);
        }
      }}
    >
      <ul className="flex gap-6 text-sm whitespace-nowrap">
        {items.map((item) =>
          hasPanel(item) ? (
            <li
              key={item.id}
              onPointerEnter={(e) => { if (e.pointerType === "mouse") { hovered.current = item.id; setOpen(item.id); } }}
              onPointerLeave={(e) => { if (e.pointerType === "mouse") { hovered.current = null; setOpen(null); } }}
            >
              <button
                ref={(el) => { buttons.current[item.id] = el; }}
                type="button"
                aria-expanded={open === item.id}
                aria-controls={`mega-${item.id}`}
                // A mouse click right after hovering keeps the panel open instead of toggling it shut.
                onClick={() => setOpen(open === item.id && hovered.current !== item.id ? null : item.id)}
                className="hover:text-brass flex h-18 items-center gap-1 transition-colors aria-expanded:text-brass"
              >
                {item.label} <ChevronDown className={cn("size-3.5 transition-transform", open === item.id && "rotate-180")} aria-hidden />
              </button>
              <div id={`mega-${item.id}`} hidden={open !== item.id} className="bg-paper text-foreground absolute inset-x-0 top-full border-b shadow-xl">
                <div className="mx-auto grid max-w-7xl gap-8 px-6 py-8 whitespace-normal" style={{ gridTemplateColumns: `repeat(${item.columns.length}, minmax(0, 1fr)) ${item.featured.length || item.promo ? "minmax(0, 1.6fr)" : ""}` }}>
                  {item.columns.map((col, i) => (
                    <div key={i}>
                      {col.title && <p className="text-brass-deep mb-3 text-xs font-semibold tracking-wide uppercase">{col.title}</p>}
                      <ul className="space-y-2">
                        {col.links.map((l) => (
                          <li key={l.href + l.label}><Link href={l.href} onClick={() => setOpen(null)} className="hover:text-brass-deep">{l.label}</Link></li>
                        ))}
                      </ul>
                    </div>
                  ))}
                  {(item.featured.length > 0 || item.promo) && (
                    <div className="grid grid-cols-2 content-start items-start gap-4">
                      {item.featured.map((p) => (
                        <Link key={p.id} href={p.href} onClick={() => setOpen(null)} className="group block overflow-hidden rounded-2xl border border-[#e9e4da] bg-[#fffefa] shadow-[0_3px_14px_rgba(27,24,18,0.035)] transition-[border-color,box-shadow] duration-200 hover:border-[#d8c69f] hover:shadow-[0_12px_30px_rgba(27,24,18,0.08)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#806126]">
                          <span className="relative block aspect-[5/4] overflow-hidden bg-[#f1eee8]">
                            {p.imageUrl && <Image src={p.imageUrl} alt="" fill sizes="220px" className="object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.23,1,0.32,1)] motion-safe:group-hover:scale-[1.04]" />}
                          </span>
                          <span className="block p-3.5">
                            <span className="line-clamp-2 text-sm leading-snug font-semibold tracking-[-0.01em] text-[#211f1a] transition-colors group-hover:text-[#806126]">{p.name}</span>
                            <span className="mt-1.5 flex items-baseline gap-1">
                              <span className="text-sm font-semibold text-[#806126]">{formatEuros(p.dailyPriceCents)}</span>
                              <span className="text-[0.7rem] text-[#8a847a]">{priceUnit(p.weekend)}</span>
                            </span>
                          </span>
                        </Link>
                      ))}
                      {item.promo && (
                        <Link href={item.promo.href || item.href || "/catalogue"} onClick={() => setOpen(null)} className="group bg-ink relative block min-h-40 overflow-hidden rounded-lg">
                          <Image src={item.promo.image.url} alt={item.promo.image.alt} fill sizes="250px" className="object-cover opacity-70 transition-transform duration-500 group-hover:scale-105" style={{ objectPosition: item.promo.image.focus }} />
                          {item.promo.label && <span className="text-paper absolute inset-x-0 bottom-0 p-3 font-heading text-lg">{item.promo.label}</span>}
                        </Link>
                      )}
                    </div>
                  )}
                </div>
                {item.href && (
                  <p className="mx-auto max-w-7xl px-6 pb-6 text-sm"><Link href={item.href} onClick={() => setOpen(null)} className="text-brass-deep underline underline-offset-2">Voir tout : {item.label.toLowerCase()}</Link></p>
                )}
              </div>
            </li>
          ) : (
            <li key={item.id} className="flex h-18 items-center"><Link href={item.href || "/"} className="hover:text-brass transition-colors">{item.label}</Link></li>
          ),
        )}
      </ul>
    </nav>
  );
}
