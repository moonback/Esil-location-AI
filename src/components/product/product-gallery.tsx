"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ImageOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

// Follows the cursor, so the zoom shows the part of the photo being pointed at.
function moveZoom(e: React.MouseEvent<HTMLElement>) {
  const img = e.currentTarget.querySelector("img");
  if (!img) return;
  const rect = e.currentTarget.getBoundingClientRect();
  img.style.transformOrigin = `${((e.clientX - rect.left) / rect.width) * 100}% ${((e.clientY - rect.top) / rect.height) * 100}%`;
}

export function ProductGallery({ images, name }: { images: { id: string; url: string; alt: string | null }[]; name: string }) {
  const [index, setIndex] = useState(0);
  const [viewer, setViewer] = useState<number | null>(null);
  const track = useRef<HTMLDivElement>(null);

  // Native scroll-snap gives touch swipe for free; thumbnails just scroll the track.
  const show = (i: number) => {
    const el = track.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: i * el.clientWidth, behavior: reduce ? "auto" : "smooth" });
  };
  const step = (delta: number) => setViewer((v) => (v === null ? v : (v + delta + images.length) % images.length));

  if (images.length === 0) {
    return (
      <div className="bg-linen relative aspect-[4/3] overflow-hidden rounded-md">
        <ImageOff className="text-sand absolute inset-0 m-auto size-10" aria-label="Pas de photo" />
      </div>
    );
  }

  const current = viewer === null ? null : images[viewer];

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
            <button
              key={img.id}
              type="button"
              onClick={() => setViewer(i)}
              onMouseMove={moveZoom}
              aria-label={`Agrandir la photo ${i + 1}`}
              className="group relative h-full w-full shrink-0 cursor-zoom-in snap-center overflow-hidden"
            >
              <Image
                src={img.url}
                alt={img.alt || name}
                fill
                priority={i === 0}
                sizes="(min-width: 1024px) 55vw, 100vw"
                className="object-contain transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover:scale-[2]"
              />
            </button>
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

      <Dialog open={current !== null} onOpenChange={(open) => { if (!open) setViewer(null); }}>
        <DialogContent
          className="gap-3 p-3 sm:max-w-5xl"
          aria-describedby={undefined}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") step(1);
            if (e.key === "ArrowLeft") step(-1);
          }}
        >
          <DialogTitle className="pr-10 text-sm font-medium">
            {name}
            {images.length > 1 && viewer !== null ? <span className="text-muted-foreground tabular-nums"> — {viewer + 1} / {images.length}</span> : null}
          </DialogTitle>
          {current && (
            <div className="bg-linen relative h-[min(78dvh,52rem)] overflow-hidden rounded-md">
              <Image key={current.id} src={current.url} alt={current.alt || name} fill sizes="(min-width: 1024px) 64rem, 100vw" className="object-contain" />
              {images.length > 1 && (
                <>
                  <Button type="button" variant="outline" size="icon" onClick={() => step(-1)} aria-label="Photo précédente" className="absolute top-1/2 left-2 -translate-y-1/2 rounded-full bg-white/90">
                    <ChevronLeft />
                  </Button>
                  <Button type="button" variant="outline" size="icon" onClick={() => step(1)} aria-label="Photo suivante" className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full bg-white/90">
                    <ChevronRight />
                  </Button>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
