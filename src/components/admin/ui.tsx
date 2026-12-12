import Link from "next/link";
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function AdminHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#e9e4da] pb-5">
      <div className="min-w-0">
        <p className="mb-2 text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-[#9a8968]">ESIL-LOCATION <span className="px-1 text-[#c7a45b]">/</span> Gestion</p>
        <h1 className="text-[1.8rem] leading-tight tracking-[-0.035em] text-[#201e19] sm:text-[2.1rem]">{title}</h1>
        {description && <p className="mt-2 max-w-3xl text-sm leading-6 text-[#777166]">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ id, title, description, children, className, actions, collapsible = false }: { id?: string; title?: string; description?: string; children: ReactNode; className?: string; actions?: ReactNode; collapsible?: boolean }) {
  // collapsible: native <details>, closed by default; keyboard and screen readers get the toggle for free, no client JS.
  if (collapsible) {
    return (
      <details id={id} className={cn("group/panel rounded-2xl border border-[#e9e4da] bg-[#fffefa] shadow-[0_5px_22px_rgba(27,24,18,0.035)]", className)}>
        <summary className="flex cursor-pointer list-none items-start justify-between gap-3 rounded-2xl p-5 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#806126] sm:p-6 [&::-webkit-details-marker]:hidden">
          <div className="min-w-0">
            {title && <h2 className="font-sans text-[0.96rem] font-semibold tracking-[-0.01em] text-[#25221d]">{title}</h2>}
            {description && <p className="mt-1.5 max-w-2xl text-xs leading-5 text-[#817a6e]">{description}</p>}
          </div>
          <span className="mt-0.5 flex shrink-0 items-center gap-1.5 text-xs font-medium text-[#806126]">
            <span className="group-open/panel:hidden">Afficher</span>
            <span className="hidden group-open/panel:inline">Réduire</span>
            <ChevronDown aria-hidden className="size-4 transition-transform duration-200 ease-out group-open/panel:rotate-180 motion-reduce:transition-none" />
          </span>
        </summary>
        <div className="border-t border-[#efebe3] p-5 sm:p-6">
          {actions && <div className="mb-4 flex flex-wrap gap-2">{actions}</div>}
          {children}
        </div>
      </details>
    );
  }
  return (
    <section id={id} className={cn("rounded-2xl border border-[#e9e4da] bg-[#fffefa] p-5 shadow-[0_5px_22px_rgba(27,24,18,0.035)] sm:p-6", className)}>
      {(title || description || actions) && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-[#efebe3] pb-4">
          <div className="min-w-0">
            {title && <h2 className="font-sans text-[0.96rem] font-semibold tracking-[-0.01em] text-[#25221d]">{title}</h2>}
            {description && <p className="mt-1.5 max-w-2xl text-xs leading-5 text-[#817a6e]">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

/** Admin data table with consistent header/cell styling. */
export function DataTable({ head, children, empty }: { head: ReactNode[]; children: ReactNode; empty?: string }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-[#eee9df]">
      <table className="w-full text-sm">
        <thead className="bg-[#f7f5ef]">
          <tr className="text-[#756f64] text-left">
            {head.map((h, i) => <th key={i} className="whitespace-nowrap px-3 py-3.5 text-[0.65rem] font-semibold uppercase tracking-[0.1em]">{h}</th>)}
          </tr>
        </thead>
        <tbody className="[&_td]:px-3 [&_td]:py-3.5 [&_tr]:border-t [&_tr]:border-[#f0ece4] [&_tr]:transition-colors [&_tr:hover]:bg-[#faf8f3] [&_tr:last-child]:border-0">{children}</tbody>
      </table>
      {empty && <p className="py-10 text-center text-sm text-[#817a6e]">{empty}</p>}
    </div>
  );
}

export function Pagination({ page, pageCount, href }: { page: number; pageCount: number; href: (p: number) => string }) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-6 flex flex-wrap justify-center gap-2">
      {Array.from({ length: pageCount }, (_, i) => i + 1).map((p) => (
        <Link
          key={p}
          href={href(p)}
          aria-current={p === page ? "page" : undefined}
          className={cn("grid size-9 place-items-center rounded-xl border text-sm transition-all", p === page ? "border-[#c7a45b] bg-[#c7a45b] font-semibold text-[#17140e] shadow-sm" : "border-[#e6e0d5] bg-[#fffefa] text-[#625d53] hover:border-[#c7a45b] hover:bg-[#f7f3e9]")}
        >
          {p}
        </Link>
      ))}
    </nav>
  );
}

/** Builds `?a=1&b=2` links keeping current filters. */
export function queryHref(base: string, params: Record<string, string | number | undefined>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "" && !(k === "page" && v === 1)) sp.set(k, String(v));
  const s = sp.toString();
  return s ? `${base}?${s}` : base;
}

export const ADMIN_PAGE_SIZE = 20;

export function pageRange(page: number) {
  return [(page - 1) * ADMIN_PAGE_SIZE, page * ADMIN_PAGE_SIZE - 1] as const;
}

export function readPage(value: string | string[] | undefined) {
  const n = Number.parseInt(Array.isArray(value) ? value[0] : (value ?? "1"), 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

export function readString(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value)?.trim() || undefined;
}

/** Escapes characters PostgREST treats specially inside `or()` / `ilike` filters. */
export function searchTerm(value: string) {
  return value.replace(/[%_\\,()."']/g, " ").trim().slice(0, 80);
}