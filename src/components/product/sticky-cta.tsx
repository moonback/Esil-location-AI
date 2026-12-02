"use client";

import { useEffect, useState } from "react";
import { CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";

/** Mobile-only bar that brings back the booking CTA once the real one has scrolled out above. */
export function StickyCta({ targetId, price, unit }: { targetId: string; price: string | null; unit: string }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const target = document.getElementById(targetId);
    if (!target) return;
    // Only when the CTA is above the viewport: no bar before the user has reached it.
    const observer = new IntersectionObserver(([entry]) => setVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    observer.observe(target);
    return () => observer.disconnect();
  }, [targetId]);

  const goToCta = () => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(targetId)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  };

  return (
    <div
      aria-hidden={!visible}
      inert={!visible}
      className={cn(
        // z-20 keeps the floating contact button (z-30, bottom-right) on top; pr-20 leaves it room.
        "fixed inset-x-0 bottom-0 z-20 border-t border-[#e9e4da] bg-[#fffefa]/95 py-3 pr-20 pl-4 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] shadow-[0_-8px_28px_rgba(27,24,18,0.08)] backdrop-blur lg:hidden",
        "transition-transform duration-300 ease-[cubic-bezier(0.2,0.7,0.2,1)] motion-reduce:transition-none",
        visible ? "translate-y-0" : "translate-y-full",
      )}
    >
      <div className="flex items-center gap-3">
        <p className="min-w-0 leading-tight">
          <span className="text-brass-deep block text-lg font-bold">{price ?? "Sur devis"}</span>
          {price && <span className="text-muted-foreground text-xs">{unit}</span>}
        </p>
        <button
          type="button"
          onClick={goToCta}
          className="bg-ink text-paper ml-auto inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-5 text-sm font-semibold active:scale-[0.97]"
        >
          <CalendarDays className="size-4" aria-hidden />
          Choisir mes dates
        </button>
      </div>
    </div>
  );
}
