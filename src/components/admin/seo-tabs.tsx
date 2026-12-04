"use client";

import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type SeoTab = { id: string; label: string; icon: ReactNode; count?: number | null; alert?: boolean; content: ReactNode };

/**
 * SEO dashboard sections as WAI-ARIA tabs. Ids derive from tab.id (no useId) so SSR and
 * client markup always match; the URL hash keeps the active tab shareable and reload-safe.
 */
export function SeoTabs({ tabs }: { tabs: SeoTab[] }) {
  const [active, setActive] = useState(tabs[0]?.id);

  useEffect(() => {
    const fromHash = () => {
      const hash = window.location.hash.slice(1);
      if (tabs.some((tab) => tab.id === hash)) setActive(hash);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [tabs]);

  const select = (id: string) => {
    setActive(id);
    history.replaceState(null, "", `#${id}`);
  };

  return (
    <div className="mt-6">
      <div className="sticky top-[calc(4.25rem+0.5rem)] z-10 -mx-1 overflow-x-auto overscroll-x-contain px-1 pb-1 [scrollbar-width:none]">
        <div role="tablist" aria-label="Sections SEO" className="flex w-max min-w-full gap-1 rounded-2xl border border-[#e9e4da] bg-[#f6f3ec]/90 p-1 shadow-[0_4px_16px_rgba(27,24,18,0.05)] backdrop-blur">
          {tabs.map((tab, i) => {
            const selected = tab.id === active;
            return (
              <button
                key={tab.id}
                id={`seo-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`seo-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => select(tab.id)}
                onKeyDown={(e) => {
                  const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                  if (!step) return;
                  const next = tabs[(i + step + tabs.length) % tabs.length].id;
                  select(next);
                  document.getElementById(`seo-tab-${next}`)?.focus();
                }}
                className={cn(
                  "group inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap outline-none",
                  "transition-[color,background-color,box-shadow,transform] duration-150 ease-out active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100",
                  "focus-visible:ring-2 focus-visible:ring-brass/50",
                  selected
                    ? "bg-[#fffefa] text-[#25221d] shadow-[0_1px_2px_rgba(27,24,18,0.08),0_2px_8px_rgba(27,24,18,0.05)]"
                    : "text-[#6b6458] [@media(hover:hover)]:hover:text-[#25221d]",
                )}
              >
                <span className={cn("transition-colors [&_svg]:size-4", selected ? "text-brass" : "text-[#9a9284]")} aria-hidden>{tab.icon}</span>
                {tab.label}
                {tab.count ? (
                  <span className={cn("min-w-5 rounded-full px-1.5 text-center text-xs font-semibold tabular-nums", tab.alert ? "bg-brass text-white" : selected ? "bg-brass/15 text-brass-deep" : "bg-[#ebe6db] text-[#5b554c]")}>
                    {tab.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          id={`seo-panel-${tab.id}`}
          role="tabpanel"
          aria-labelledby={`seo-tab-${tab.id}`}
          hidden={tab.id !== active}
          className="mt-4 space-y-6 animate-in fade-in-0 duration-150 motion-reduce:animate-none [&>:first-child]:mt-0"
        >
          {tab.content}
        </div>
      ))}
    </div>
  );
}
