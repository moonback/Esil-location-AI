"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { CmsImage, CmsVideo } from "@/lib/cms/schema";

export function HeroMedia({ images, video, autoplay, interval, priority = false, dim = true }: { images: CmsImage[]; video: CmsVideo | null; autoplay: boolean; interval: number; priority?: boolean; dim?: boolean }) {
  const videoIndex = images.length;
  const count = images.length + (video ? 1 : 0);
  const [active, setActive] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const shouldAutoplay = autoplay && !reducedMotion;

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!shouldAutoplay || count < 2 || active === videoIndex && video) return;
    const timer = window.setTimeout(() => setActive((current) => (current + 1) % count), Math.max(3, interval) * 1000);
    return () => window.clearTimeout(timer);
  }, [active, count, interval, shouldAutoplay, video, videoIndex]);

  if (count === 0) return null;
  const previous = () => setActive((current) => (current - 1 + count) % count);
  const next = () => setActive((current) => (current + 1) % count);

  return (
    <>
      <div className="absolute inset-0 -z-20 overflow-hidden bg-ink" role="group" aria-label="Médias du bandeau principal">
      {images.map((image, index) => <div key={image.url + index} className={"absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none " + (active === index ? (dim ? "opacity-60" : "opacity-100") : "opacity-0")}>
        <Image src={image.url} alt={image.alt} fill sizes="100vw" priority={priority && index === 0} className="object-cover" style={{ objectPosition: image.focus }} />
      </div>)}
      {video && <div className={"absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none " + (active === videoIndex ? (dim ? "opacity-60" : "opacity-100") : "pointer-events-none opacity-0")}>
        {active === videoIndex && <video src={video.url} aria-label={video.alt} autoPlay={shouldAutoplay} controls={!shouldAutoplay} loop={images.length === 0} muted playsInline preload="metadata" onEnded={next} className="h-full w-full object-cover" /> }
      </div>}
    </div>
    {count > 1 && <div className="absolute inset-x-0 bottom-5 z-20 flex items-center justify-center gap-3">
      <button type="button" onClick={previous} aria-label="Média précédent" className="grid size-10place-items-center rounded-full border border-white/50 bg-black/25 text-white backdrop-blur transition-colors hover:bg-black/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><ChevronLeft className="size-5" /></button>
      <div className="flex items-center" aria-label={`Média ${active + 1} sur ${count}`}>
        {/* 32px hit area around a 10px dot keeps the look while staying tappable. */}
        {Array.from({ length: count }, (_, index) => <button key={index} type="button" onClick={() => setActive(index)} aria-label={`Afficher le média ${index + 1}`} aria-current={active === index ? "true" : undefined} className="group/dot grid size-8 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-white"><span className={"size-2.5 rounded-full border border-white/80 transition-colors " + (active === index ? "bg-white" : "bg-white/25 group-hover/dot:bg-white/70")} /></button>)}
      </div>
      <button type="button" onClick={next} aria-label="Média suivant" className="grid size-10place-items-center rounded-full border border-white/50 bg-black/25 text-white backdrop-blur transition-colors hover:bg-black/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><ChevronRight className="size-5" /></button>
    </div>}
    </>
  );
}