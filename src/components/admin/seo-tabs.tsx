"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Tabs } from "radix-ui";
import { cn } from "@/lib/utils";

export type SeoTab = { id: string; label: string; icon: ReactNode; count?: number | null; alert?: boolean; content: ReactNode };

/** SEO dashboard sections as tabs; the URL hash keeps the active tab shareable and reload-safe. */
export function SeoTabs({ tabs }: { tabs: SeoTab[] }) {
  const [value, setValue] = useState(tabs[0]?.id);

  useEffect(() => {
    const fromHash = () => {
      const hash = window.location.hash.slice(1);
      if (tabs.some((tab) => tab.id === hash)) setValue(hash);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [tabs]);

  return (
    <Tabs.Root
      value={value}
      onValueChange={(next) => {
        setValue(next);
        history.replaceState(null, "", `#${next}`);
      }}
      className="mt-6"
    >
      <div className="sticky top-[calc(4.25rem+0.5rem)] z-10 -mx-1 overflow-x-auto overscroll-x-contain px-1 pb-1 [scrollbar-width:none]">
        <Tabs.List aria-label="Sections SEO" className="flex w-max min-w-full gap-1 rounded-2xl border border-[#e9e4da] bg-[#f6f3ec]/90 p-1 shadow-[0_4px_16px_rgba(27,24,18,0.05)] backdrop-blur">
          {tabs.map((tab) => (
            <Tabs.Trigger
              key={tab.id}
              value={tab.id}
              className={cn(
                "group inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap text-[#6b6458] outline-none",
                "transition-[color,background-color,box-shadow,transform] duration-150 ease-out active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100",
                "focus-visible:ring-2 focus-visible:ring-brass/50 [@media(hover:hover)]:hover:text-[#25221d]",
                "data-[state=active]:bg-[#fffefa] data-[state=active]:text-[#25221d] data-[state=active]:shadow-[0_1px_2px_rgba(27,24,18,0.08),0_2px_8px_rgba(27,24,18,0.05)]",
              )}
            >
              <span className="text-[#9a9284] transition-colors group-data-[state=active]:text-brass [&_svg]:size-4" aria-hidden>{tab.icon}</span>
              {tab.label}
              {tab.count ? (
                <span className={cn("min-w-5 rounded-full px-1.5 text-center text-xs font-semibold tabular-nums", tab.alert ? "bg-brass text-white" : "bg-[#ebe6db] text-[#5b554c] group-data-[state=active]:bg-brass/15 group-data-[state=active]:text-brass-deep")}>
                  {tab.count}
                </span>
              ) : null}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
      </div>
      {tabs.map((tab) => (
        <Tabs.Content
          key={tab.id}
          value={tab.id}
          className="mt-4 space-y-6 outline-none [&>:first-child]:mt-0 data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:duration-150 motion-reduce:animate-none"
        >
          {tab.content}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}
