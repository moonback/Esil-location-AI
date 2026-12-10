"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Block, CmsImage } from "@/lib/cms/schema";
import { RichText } from "@/components/cms/rich-text";

type Slide = { image: CmsImage; title: string; text: string; cta_label: string; cta_href: string };
type Variant = Extract<Block, { type: "slider" }>["variant"];

export function CmsSlider({ slides, autoplay, interval, variant = "overlay" }: { slides: Slide[]; autoplay: boolean; interval: number; variant?: Variant }) {
  const [active, setActive] = useState(0);
  useEffect(() => {
    if (!autoplay || slides.length < 2) return;
    const timer = window.setInterval(() => setActive((current) => (current + 1) % slides.length), interval * 1000);
    return () => window.clearInterval(timer);
    // `active` restarts the timer after a manual pick, so the progress bar and the next slide stay in step.
  }, [autoplay, interval, slides.length, active]);
  if (!slides.length) return null;
  const slide = slides[active];
  const move = (delta: number) => setActive((current) => (current + delta + slides.length) % slides.length);
  const arrow = (delta: number, light: boolean) => (
    <button type="button" onClick={() => move(delta)} aria-label={delta < 0 ? "Diapositive précédente" : "Diapositive suivante"} className={`grid size-10 place-items-center rounded-full border text-xl transition-colors active:scale-95 ${light ? "border-white/50 bg-black/30 text-white backdrop-blur hover:bg-black/60" : "border-ink/20 text-ink hover:bg-ink hover:text-paper"}`}>{delta < 0 ? "‹" : "›"}</button>
  );
  // Light controls sit on the photo (or a dark panel); dark ones on the linen text panel.
  const controls = (light: boolean, onPhoto = light) => slides.length > 1 && (
    <div className={`flex items-center justify-between gap-3 ${onPhoto ? "absolute inset-x-4 bottom-4 sm:inset-x-6" : "mt-10 w-full"}`}>
      {arrow(-1, light)}
      <div className="flex items-center gap-2" role="group" aria-label="Choisir une diapositive">
        {slides.map((_, index) =>
          variant === "progress" ? (
            // Segment bars: the active one fills over the autoplay interval.
            <button key={index} type="button" onClick={() => setActive(index)} aria-label={`Afficher la diapositive ${index + 1}`} aria-current={index === active ? "true" : undefined} className="relative h-1 w-10 overflow-hidden rounded-full bg-white/35 sm:w-14">
              {index < active && <span className="absolute inset-0 bg-white" />}
              {index === active && <span key={active} className={`absolute inset-0 origin-left bg-white ${autoplay ? "cms-progress" : ""}`} style={{ animationDuration: `${interval}s` }} />}
            </button>
          ) : (
            <button key={index} type="button" onClick={() => setActive(index)} aria-label={`Afficher la diapositive ${index + 1}`} aria-current={index === active ? "true" : undefined} className={`h-2.5 rounded-full transition-all ${index === active ? `w-8 ${light ? "bg-white" : "bg-ink"}` : `w-2.5 ${light ? "bg-white/60 hover:bg-white" : "bg-ink/25 hover:bg-ink/60"}`}`} />
          ),
        )}
      </div>
      {arrow(1, light)}
    </div>
  );

  if (variant === "split" || variant === "reverse" || variant === "dark") {
    const dark = variant === "dark";
    return (
      <div className={`grid overflow-hidden rounded-2xl lg:grid-cols-2 ${dark ? "bg-ink text-paper" : "bg-linen"}`} aria-roledescription="carrousel" aria-label="Diaporama">
        <div className={`relative min-h-[16rem] overflow-hidden sm:min-h-[24rem] lg:min-h-[32rem] ${variant === "reverse" ? "" : "lg:order-2"}`}>
          <Image key={active} src={slide.image.url} alt={slide.image.alt} fill priority={active === 0} sizes="(min-width: 1024px) 40rem, 100vw" className="cms-slide-zoom object-cover" style={{ objectPosition: slide.image.focus }} />
        </div>
        <div className="flex flex-col items-start justify-center p-8 sm:p-12">
          <div key={active} className="cms-slide-in">
            {slide.title && <h3 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{slide.title}</h3>}
            {slide.text && <RichText source={slide.text} className={`mt-5 text-base leading-7 sm:text-lg ${dark ? "text-paper/75" : "text-muted-foreground"}`} />}
            {slide.cta_label && slide.cta_href && <Link href={slide.cta_href} className={`mt-7 inline-flex min-h-11 items-center rounded-full px-6 py-3 text-sm font-semibold transition-colors ${dark ? "bg-brass text-ink hover:bg-white" : "bg-ink text-paper hover:bg-brass hover:text-ink"}`}>{slide.cta_label}</Link>}
          </div>
          {controls(dark, false)}
        </div>
      </div>
    );
  }

  const centered = variant === "centered";
  // The new overlay modes cross-fade between stacked photos instead of swapping them.
  const fading = variant === "fade" || variant === "progress" || variant === "thumbs";
  const stage = (
    <div className="relative isolate min-h-[25rem] overflow-hidden rounded-2xl bg-ink text-white sm:min-h-[32rem]" aria-roledescription="carrousel" aria-label="Diaporama">
      {fading
        ? slides.map((item, index) => <Image key={index} src={item.image.url} alt={index === active ? item.image.alt : ""} fill priority={index === 0} sizes="(min-width: 1280px) 80rem, 100vw" className={`absolute inset-0 -z-20 object-cover transition-[opacity,scale] duration-1000 ease-out ${index === active ? "scale-100 opacity-100" : "scale-105 opacity-0"}`} style={{ objectPosition: item.image.focus }} />)
        : <Image src={slide.image.url} alt={slide.image.alt} fill priority={active === 0} sizes="(min-width: 1280px) 80rem, 100vw" className="absolute inset-0 -z-20 object-cover" style={{ objectPosition: slide.image.focus }} />}
      <div className={`absolute inset-0 -z-10 ${centered ? "bg-black/55" : "bg-gradient-to-r from-black/80 via-black/45 to-black/10"}`} aria-hidden />
      <div key={fading ? active : undefined} className={`flex min-h-[25rem] flex-col justify-center p-8 pb-20 sm:min-h-[32rem] sm:p-14 ${fading ? "cms-slide-in" : ""} ${centered ? "mx-auto max-w-3xl items-center text-center" : "max-w-3xl items-start"}`}>
        {slide.title && <h3 className="text-3xl font-semibold tracking-tight text-balance sm:text-5xl">{slide.title}</h3>}
        {slide.text && <RichText source={slide.text} className="mt-5 max-w-2xl text-base leading-7 text-white/90 sm:text-lg" />}
        {slide.cta_label && slide.cta_href && <Link href={slide.cta_href} className="mt-7 inline-flex min-h-11 items-center rounded-full bg-brass px-6 py-3 text-sm font-semibold text-ink transition-colors hover:bg-white">{slide.cta_label}</Link>}
      </div>
      {variant !== "thumbs" && controls(true)}
    </div>
  );
  if (variant !== "thumbs" || slides.length < 2) return stage;
  return (
    <div>
      {stage}
      <div className="mt-3 flex gap-3 overflow-x-auto pb-1" role="group" aria-label="Choisir une diapositive">
        {slides.map((item, index) => (
          <button key={index} type="button" onClick={() => setActive(index)} aria-label={`Afficher la diapositive ${index + 1}${item.title ? ` : ${item.title}` : ""}`} aria-current={index === active ? "true" : undefined} className={`relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-lg ring-offset-2 transition-[opacity,box-shadow] duration-200 sm:w-32 ${index === active ? "ring-2 ring-[var(--brass)]" : "opacity-60 hover:opacity-100"}`}>
            <Image src={item.image.url} alt="" fill sizes="8rem" className="object-cover" style={{ objectPosition: item.image.focus }} />
          </button>
        ))}
      </div>
    </div>
  );
}
