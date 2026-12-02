"use client";

import Image from "next/image";
import { useState } from "react";
import type { CmsImage } from "@/lib/cms/schema";

/** "After" photo with the "before" photo clipped over it; a native range input drives the split (mouse, touch and keyboard). */
export function BeforeAfterCompare({ before, after }: { before: CmsImage; after: CmsImage }) {
  const [pos, setPos] = useState(50);
  const sizes = "(min-width: 1024px) 64rem, 100vw";
  return (
    <div className="bg-card relative aspect-[4/3] overflow-hidden rounded-2xl select-none has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brass sm:aspect-[16/9]">
      <Image src={after.url} alt={after.alt} fill sizes={sizes} className="object-cover" style={{ objectPosition: after.focus }} />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        <Image src={before.url} alt={before.alt} fill sizes={sizes} className="object-cover" style={{ objectPosition: before.focus }} />
      </div>
      <span className="bg-ink/80 text-paper pointer-events-none absolute top-3 left-3 rounded-full px-3 py-1 text-xs font-semibold tracking-[0.12em] uppercase backdrop-blur" aria-hidden>Avant</span>
      <span className="bg-brass text-ink pointer-events-none absolute top-3 right-3 rounded-full px-3 py-1 text-xs font-semibold tracking-[0.12em] uppercase" aria-hidden>Après</span>
      <span className="bg-paper pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 shadow-[0_0_12px_rgba(0,0,0,0.35)]" style={{ left: `${pos}%` }} aria-hidden>
        <span className="bg-paper text-ink absolute top-1/2 left-1/2 grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-lg font-semibold shadow-lg">‹›</span>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-label="Faire glisser pour comparer avant et après"
        aria-valuetext={`${pos} % de la photo avant visible`}
        className="absolute inset-0 size-full cursor-ew-resize opacity-0"
      />
    </div>
  );
}
