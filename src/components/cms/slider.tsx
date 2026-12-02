"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { CmsImage } from "@/lib/cms/schema";

type Slide = { image: CmsImage; title: string; text: string; cta_label: string; cta_href: string };

export function CmsSlider({ slides, autoplay, interval, variant = "overlay" }: { slides: Slide[]; autoplay: boolean; interval: number; variant?: "overlay" | "split" | "centered" }) {
  const [active, setActive] = useState(0);
  useEffect(() => {
    if (!autoplay || slides.length < 2) return;
    const timer = window.setInterval(() => setActive((current) => (current + 1) % slides.length), interval * 1000);
    return () => window.clearInterval(timer);
  }, [autoplay, interval, slides.length]);
  if (!slides.length) return null;
  const slide = slides[active];
  const move = (delta: number) => setActive((current) => (current + delta + slides.length) % slides.length);
  // Light controls sit on the photo; dark ones on the linen text panel of the split layout.
  const controls = (light: boolean) => slides.length > 1 && (
    <div className={`flex items-center justify-between gap-3 ${light ? "absolute inset-x-4 bottom-4 sm:inset-x-6" : "mt-10 w-full"}`}>
      <button type="button" onClick={() => move(-1)} aria-label="Diapositive précédente" className={`grid size-10 place-items-center rounded-full border text-xl ${light ? "border-white/50 bg-black/30 text-white backdrop-blur hover:bg-black/60" : "border-ink/20 text-ink hover:bg-ink hover:text-paper"}`}>‹</button>
      <div className="flex items-center gap-2" role="group" aria-label="Choisir une diapositive">
        {slides.map((item, index) => <button key={index} type="button" onClick={() => setActive(index)} aria-label={`Afficher la diapositive ${index + 1}`} aria-current={index === active ? "true" : undefined} className={`h-2.5 rounded-full transition-all ${index === active ? `w-8 ${light ? "bg-white" : "bg-ink"}` : `w-2.5 ${light ? "bg-white/60 hover:bg-white" : "bg-ink/25 hover:bg-ink/60"}`}`} />)}
      </div>
      <button type="button" onClick={() => move(1)} aria-label="Diapositive suivante" className={`grid size-10 place-items-center rounded-full border text-xl ${light ? "border-white/50 bg-black/30 text-white backdrop-blur hover:bg-black/60" : "border-ink/20 text-ink hover:bg-ink hover:text-paper"}`}>›</button>
    </div>
  );
  if (variant === "split") {
    return (
      <div className="bg-linen grid overflow-hidden rounded-2xl lg:grid-cols-2" aria-roledescription="carrousel" aria-label="Diaporama">
        <div className="relative min-h-[16rem] sm:min-h-[24rem] lg:order-2 lg:min-h-[32rem]">
          <Image src={slide.image.url} alt={slide.image.alt} fill priority={active === 0} sizes="(min-width: 1024px) 40rem, 100vw" className="object-cover" style={{ objectPosition: slide.image.focus }} />
        </div>
        <div className="flex flex-col items-start justify-center p-8 sm:p-12">
          {slide.title && <h3 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{slide.title}</h3>}
          {slide.text && <p className="text-muted-foreground mt-5 text-base leading-7 sm:text-lg">{slide.text}</p>}
          {slide.cta_label && slide.cta_href && <Link href={slide.cta_href} className="bg-ink text-paper hover:bg-brass hover:text-ink mt-7 inline-flex min-h-11 items-center rounded-full px-6 py-3 text-sm font-semibold transition-colors">{slide.cta_label}</Link>}
          {controls(false)}
        </div>
      </div>
    );
  }
  const centered = variant === "centered";
  return (
    <div className="relative isolate min-h-[25rem] overflow-hidden rounded-2xl bg-ink text-white sm:min-h-[32rem]" aria-roledescription="carrousel" aria-label="Diaporama">
      <Image src={slide.image.url} alt={slide.image.alt} fill priority={active === 0} sizes="(min-width: 1280px) 80rem, 100vw" className="absolute inset-0 -z-20 object-cover" style={{ objectPosition: slide.image.focus }} />
      <div className={`absolute inset-0 -z-10 ${centered ? "bg-black/55" : "bg-gradient-to-r from-black/80 via-black/45 to-black/10"}`} aria-hidden />
      <div className={`flex min-h-[25rem] flex-col justify-center p-8 pb-20 sm:min-h-[32rem] sm:p-14 ${centered ? "mx-auto max-w-3xl items-center text-center" : "max-w-3xl items-start"}`}>
        {slide.title && <h3 className="text-3xl font-semibold tracking-tight text-balance sm:text-5xl">{slide.title}</h3>}
        {slide.text && <p className="mt-5 max-w-2xl text-base leading-7 text-white/90 sm:text-lg">{slide.text}</p>}
        {slide.cta_label && slide.cta_href && <Link href={slide.cta_href} className="mt-7 inline-flex min-h-11 items-center rounded-full bg-brass px-6 py-3 text-sm font-semibold text-ink transition-colors hover:bg-white">{slide.cta_label}</Link>}
      </div>
      {controls(true)}
    </div>
  );
}
