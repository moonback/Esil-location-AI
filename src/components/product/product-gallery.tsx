"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

export function ProductGallery({ images, name }: { images: { id: string; url: string; alt: string | null }[]; name: string }) {
  const [index, setIndex] = useState(0);
  const track = useRef<HTMLDivElement>(null);

  // Native scroll-snap gives touch swipe for free; thumbnails just scroll the track.
  const show = (i: number) => {
    const el = track.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: i * el.clientWidth, behavior: reduce ? "auto" : "smooth" });
  };

  if (images.length === 0) {
    return (
      <div className="bg-linen relative aspect-[4/3] overflow-hidden rounded-md">
        <ImageOff className="text-sand absolute inset-0 m-auto size-10" aria-label="Pas de photo" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="relative">
        <div
          ref={track}
          onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
          className="bg-linen flex aspect-[4/3] snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-md [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          aria-label="Photos du produit, faire glisser pour changer"
          tabIndex={images.length > 1 ? 0 : undefined}
        >
          {images.map((img, i) => (
            <div key={img.id} className="relative h-full w-full shrink-0 snap-center">
              <Image src={img.url} alt={img.alt || name} fill priority={i === 0} sizes="(min-width: 1024px) 55vw, 100vw" className="object-cover" />
            </div>
          ))}
        </div>
        {images.length > 1 && (
          <span aria-hidden className="bg-ink/70 text-paper pointer-events-none absolute right-3 bottom-3 rounded-full px-2.5 py-1 text-xs font-medium tabular-nums backdrop-blur">
            {index + 1} / {images.length}
          </span>
        )}
      </div>
      {images.length > 1 && (
        <ul className="grid grid-cols-5 gap-2" aria-label="Miniatures">
          {images.map((img, i) => (
            <li key={img.id}>
              <button
                type="button"
                onClick={() => show(i)}
                aria-label={`Photo ${i + 1} sur ${images.length}`}
                aria-current={i === index}
                className={cn("relative block aspect-square w-full overflow-hidden rounded-md border-2 transition-colors", i === index ? "border-brass" : "border-transparent opacity-80 hover:opacity-100")}
              >
                <Image src={img.url} alt="" fill sizes="120px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
