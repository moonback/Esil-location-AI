"use client";

import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Accessible tabs (WAI-ARIA tabs pattern, arrow keys move between tabs). */
export function ProductTabs({ tabs }: { tabs: { label: string; content: ReactNode }[] }) {
  const [active, setActive] = useState(0);
  const id = useId();
  if (tabs.length === 0) return null;
  // A lone tab is just a section: a heading reads better than tab chrome.
  if (tabs.length === 1) {
    return (
      <section className="py-6">
        <h2 className="mb-1 font-sans text-sm font-semibold">{tabs[0].label}</h2>
        {tabs[0].content}
      </section>
    );
  }

  return (
    <div>
      <div role="tablist" aria-label="Informations produit" className="flex gap-6 border-b">
        {tabs.map((tab, i) => (
          <button
            key={tab.label}
            id={`${id}-tab-${i}`}
            role="tab"
            type="button"
            aria-selected={i === active}
            aria-controls={`${id}-panel-${i}`}
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
              const next = (active + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
              setActive(next);
              document.getElementById(`${id}-tab-${next}`)?.focus();
            }}
            className={cn("-mb-px border-b-2 py-3 text-sm font-medium", i === active ? "border-brass text-foreground" : "text-muted-foreground border-transparent hover:text-foreground")}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab, i) => (
        <div key={tab.label} id={`${id}-panel-${i}`} role="tabpanel" aria-labelledby={`${id}-tab-${i}`} hidden={i !== active} className="py-6">
          {tab.content}
        </div>
      ))}
    </div>
  );
}
