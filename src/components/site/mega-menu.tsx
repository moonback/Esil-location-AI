"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import type { NavItem } from "@/lib/data/navigation";
import { formatEuros } from "@/lib/pricing";
import { cn } from "@/lib/utils";

export const hasPanel = (item: NavItem) => item.columns.length > 0 || item.featured.length > 0 || !!item.promo;

type Close = () => void;

function Columns({ item, close, className }: { item: NavItem; close: Close; className?: string }) {
  return (
    <div className={cn("grid gap-8", className)}>
      {item.columns.map((col, i) => (
        <div key={i}>
          {col.title && <p className="text-brass-deep mb-3 text-xs font-semibold tracking-wide uppercase">{col.title}</p>}
          <ul className="space-y-2">
            {col.links.map((l) => (
              <li key={l.href + l.label}><Link href={l.href} onClick={close} className="hover:text-brass-deep transition-colors">{l.label}</Link></li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function ProductCard({ p, close, large }: { p: NavItem["featured"][number]; close: Close; large?: boolean }) {
  return (
    <Link href={p.href} onClick={close} className="group block overflow-hidden rounded-2xl border border-[#e9e4da] bg-[#fffefa] shadow-[0_3px_14px_rgba(27,24,18,0.035)] transition-[border-color,box-shadow] duration-200 hover:border-[#d8c69f] hover:shadow-[0_12px_30px_rgba(27,24,18,0.08)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#806126]">
      <span className={cn("relative block overflow-hidden bg-[#f1eee8]", large ? "aspect-[4/5]" : "aspect-[5/4]")}>
        {p.imageUrl && <Image src={p.imageUrl} alt="" fill sizes={large ? "300px" : "220px"} className="object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.23,1,0.32,1)] motion-safe:group-hover:scale-[1.04]" />}
      </span>
      <span className="block p-3.5">
        <span className="line-clamp-2 text-sm leading-snug font-semibold tracking-[-0.01em] text-[#211f1a] transition-colors group-hover:text-[#806126]">{p.name}</span>
        <span className="mt-1.5 flex items-baseline gap-1">
          <span className="text-sm font-semibold text-[#806126]">{formatEuros(p.dailyPriceCents)}</span>
          <span className="text-[0.7rem] text-[#8a847a]">TTC / jour</span>
        </span>
      </span>
    </Link>
  );
}

function Promo({ item, close, className }: { item: NavItem; close: Close; className?: string }) {
  if (!item.promo) return null;
  return (
    <Link href={item.promo.href || item.href || "/catalogue"} onClick={close} className={cn("group bg-ink relative block min-h-40 overflow-hidden rounded-lg", className)}>
      <Image src={item.promo.image.url} alt={item.promo.image.alt} fill sizes="(min-width: 1280px) 480px, 250px" className="object-cover opacity-70 motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105" style={{ objectPosition: item.promo.image.focus }} />
      {item.promo.label && <span className="text-paper absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-4 font-heading text-lg">{item.promo.label}</span>}
    </Link>
  );
}

function Intro({ item }: { item: NavItem }) {
  return item.intro ? <p className="text-muted-foreground max-w-prose text-sm leading-relaxed">{item.intro}</p> : null;
}

function SeeAll({ item, close, className }: { item: NavItem; close: Close; className?: string }) {
  if (!item.href) return null;
  return (
    <Link href={item.href} onClick={close} className={cn("text-brass-deep group inline-flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline", className)}>
      Voir tout : {item.label.toLowerCase()} <ArrowRight className="size-3.5 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

/** One panel per layout chosen in the admin (Navigation › menu principal). `--cols` is set on the panel wrapper. */
function Panel({ item, close }: { item: NavItem; close: Close }) {
  const columns = "[grid-template-columns:var(--cols)]";
  switch (item.layout) {
    case "compact":
      return (
        <div className="space-y-4 p-6">
          <Intro item={item} />
          <Columns item={item} close={close} className={cn(columns, "w-max max-w-[min(42rem,80vw)]")} />
          <SeeAll item={item} close={close} />
        </div>
      );
    case "editorial":
      return (
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-8" style={{ gridTemplateColumns: item.promo ? "minmax(0, 1fr) minmax(0, 1.5fr)" : "minmax(0, 1fr)" }}>
          <Promo item={item} close={close} className="min-h-72" />
          <div className="space-y-6">
            <div className="space-y-2">
              <p className="font-heading text-3xl">{item.label}</p>
              <Intro item={item} />
            </div>
            <Columns item={item} close={close} className={columns} />
            {item.featured.length > 0 && <div className="grid grid-cols-4 gap-3">{item.featured.map((p) => <ProductCard key={p.id} p={p} close={close} />)}</div>}
            <SeeAll item={item} close={close} />
          </div>
        </div>
      );
    case "showcase":
      return (
        <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,15rem)_minmax(0,1fr)] gap-10 px-6 py-8">
          <div className="space-y-6 border-r pr-8">
            <Intro item={item} />
            <Columns item={item} close={close} />
            <SeeAll item={item} close={close} />
          </div>
          <div className="grid grid-cols-4 content-start gap-4">
            {item.featured.map((p) => <ProductCard key={p.id} p={p} close={close} large />)}
            <Promo item={item} close={close} className={cn("h-full", item.featured.length === 0 && "col-span-2")} />
          </div>
        </div>
      );
    default:
      return (
        <>
          <div className="mx-auto grid max-w-7xl gap-8 px-6 py-8" style={{ gridTemplateColumns: `minmax(0, ${item.columns.length || 1}fr) ${item.featured.length || item.promo ? "minmax(0, 1.6fr)" : ""}` }}>
            <div className="space-y-5">
              <Intro item={item} />
              <Columns item={item} close={close} className={columns} />
            </div>
            {(item.featured.length > 0 || item.promo) && (
              <div className="grid grid-cols-2 content-start items-start gap-4">
                {item.featured.map((p) => <ProductCard key={p.id} p={p} close={close} />)}
                <Promo item={item} close={close} />
              </div>
            )}
          </div>
          <SeeAll item={item} close={close} className="mx-auto flex max-w-7xl px-6 pb-6" />
        </>
      );
  }
}

/** Desktop navigation. Entries with columns open a panel (disclosure pattern: button + aria-expanded). */
export function MegaMenu({ items }: { items: NavItem[] }) {
  const [open, setOpen] = useState<string | null>(null);
  // Moving from one open panel to the next swaps it instantly; only the first opening animates.
  const [instant, setInstant] = useState(false);
  const nav = useRef<HTMLElement>(null);
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({});
  const hovered = useRef<string | null>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = (id: string | null) => {
    clearTimeout(leaveTimer.current);
    setInstant(open !== null && id !== null);
    setOpen(id);
  };
  const close = () => show(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !nav.current?.contains(e.target as Node) && setOpen(null);
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);
  useEffect(() => () => clearTimeout(leaveTimer.current), []);

  return (
    <nav
      ref={nav}
      aria-label="Navigation principale"
      className="hidden xl:block"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          buttons.current[open]?.focus();
          close();
        }
      }}
    >
      <ul className="flex gap-6 text-sm whitespace-nowrap">
        {items.map((item) =>
          hasPanel(item) ? (
            <li
              key={item.id}
              className={cn(item.layout === "compact" && "relative")}
              onPointerEnter={(e) => { if (e.pointerType === "mouse") { hovered.current = item.id; show(item.id); } }}
              onPointerLeave={(e) => {
                if (e.pointerType !== "mouse") return;
                hovered.current = null;
                // Short grace period so a diagonal mouse path toward the panel doesn't close it.
                leaveTimer.current = setTimeout(() => setOpen((cur) => (cur === item.id ? null : cur)), 120);
              }}
            >
              <button
                ref={(el) => { buttons.current[item.id] = el; }}
                type="button"
                aria-expanded={open === item.id}
                aria-controls={`mega-${item.id}`}
                // A mouse click right after hovering keeps the panel open instead of toggling it shut.
                onClick={() => show(open === item.id && hovered.current !== item.id ? null : item.id)}
                className="hover:text-brass flex h-18 items-center gap-1 transition-colors aria-expanded:text-brass"
              >
                {item.label} <ChevronDown className={cn("size-3.5 motion-safe:transition-transform", open === item.id && "rotate-180")} aria-hidden />
              </button>
              <div
                id={`mega-${item.id}`}
                hidden={open !== item.id}
                style={{ "--cols": `repeat(${Math.max(item.columns.length, 1)}, minmax(0, 1fr))` } as CSSProperties}
                className={cn(
                  "bg-paper text-foreground absolute top-full whitespace-normal shadow-xl",
                  item.layout === "compact" ? "left-0 rounded-b-xl border" : "inset-x-0 border-b",
                  !instant && "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-150 motion-safe:ease-out",
                )}
              >
                <Panel item={item} close={close} />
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
