import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { ArrowRight, CalendarDays, Check, Headset, MapPin, MessagesSquare, PackageCheck, Quote, ShieldCheck, Sparkles, Star, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CategoryIcon } from "@/components/product/category-icon";
import { ProductCard } from "@/components/product/product-card";
import type { Block, CmsImage } from "@/lib/cms/schema";
import { parseRichText, type Inline } from "@/lib/cms/rich-text";
import { getCategoryTree, getProductSelection, getProductsByIds } from "@/lib/data/catalog";
import { getFaq, getTestimonials } from "@/lib/data/cms";
import { cn } from "@/lib/utils";
import { CmsSlider } from "@/components/cms/slider";
import { HeroMedia } from "@/components/cms/hero-media";
import { InViewSection } from "@/components/cms/in-view-section";

const ICONS = { check: Check, shield: ShieldCheck, messages: MessagesSquare, truck: Truck, headset: Headset, star: Star, calendar: CalendarDays, sparkles: Sparkles };

function Inlines({ items }: { items: Inline[] }) {
  return items.map((i, k) =>
    i.kind === "bold" ? <strong key={k}>{i.text}</strong> : i.kind === "link" ? <Link key={k} href={i.href} className="text-brass-deep underline underline-offset-2">{i.text}</Link> : <span key={k}>{i.text}</span>,
  );
}

export function RichText({ source, className }: { source: string; className?: string }) {
  return (
    <div className={cn("space-y-4 leading-relaxed", className)}>
      {parseRichText(source).map((b, k) =>
        b.kind === "h" ? <h3 key={k} className="text-foreground pt-2 font-sans text-lg font-semibold"><Inlines items={b.inlines} /></h3>
        : b.kind === "ul" ? <ul key={k} className="list-disc space-y-1 pl-5">{b.items.map((it, j) => <li key={j}><Inlines items={it} /></li>)}</ul>
        : <p key={k}><Inlines items={b.inlines} /></p>,
      )}
    </div>
  );
}

function Picture({ image, sizes, priority, className }: { image: CmsImage; sizes: string; priority?: boolean; className?: string }) {
  return <Image src={image.url} alt={image.alt} fill sizes={sizes} priority={priority} className={cn("object-cover", className)} style={{ objectPosition: image.focus }} />;
}

/** "*mot*" in a hero title is shown in the brand gold. */
function Highlight({ text }: { text: string }) {
  return text.split(/\*([^*]+)\*/).map((part, i) => (i % 2 ? <span key={i} className="text-brass">{part}</span> : part));
}

/** Title split into words for a staggered entrance and a floating wave; "*mot*" words stay gold. */
function AnimatedTitle({ text }: { text: string }) {
  const tokens = text.split(/\*([^*]+)\*/).flatMap((part, p) => part.split(/(\s+)/).filter(Boolean).map((w) => ({ w, gold: p % 2 === 1 })));
  let n = 0;
  return tokens.map(({ w, gold }, k) =>
    /^\s+$/.test(w) ? " " : (
      <span key={k} className="cms-anim__word" style={{ "--i": n++ } as CSSProperties}>
        <span className={cn("cms-anim__float", gold && "text-brass")}>{w}</span>
      </span>
    ),
  );
}

/** Small gold label with a leading rule, shared by the hero and the section headings. */
function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-brass-deep mb-3 flex items-center gap-3 text-xs font-semibold tracking-[0.16em] uppercase", className)}><span className="cms-line bg-brass h-px w-8" aria-hidden />{children}</p>;
}

/** Title, optional intro and link: the intro sits close to its heading, then a larger gap before the content. */
function SectionHead({ id, title, text, link, eyebrow, center }: { id: string; title: string; text?: string; link?: { label: string; href: string }; eyebrow?: string; center?: boolean }) {
  if (!title && !text && !link?.label) return null;
  return (
    <div className={cn("cms-reveal mb-10", center && "text-center")}>
      {eyebrow && <Eyebrow className={cn(center && "justify-center")}>{eyebrow}</Eyebrow>}
      <div className={cn("flex flex-wrap items-end justify-between gap-4", center && "justify-center")}>
        {title && <h2 id={id} className="text-[1.8rem] tracking-[-0.03em] text-balance sm:text-4xl">{title}</h2>}
        {link?.label && link.href && <Link href={link.href} className="hover:text-brass-deep group/link inline-flex min-h-11 items-center gap-1 text-sm font-medium transition-colors">{link.label} <ArrowRight className="size-4 transition-transform duration-200 group-hover/link:translate-x-0.5" aria-hidden /></Link>}
      </div>
      {text && <p className={cn("text-muted-foreground mt-4 max-w-3xl leading-7 text-pretty", center && "mx-auto")}>{text}</p>}
    </div>
  );
}

/** Image with a thin gold frame offset behind it: an editorial accent for text + image layouts. */
function FramedPicture({ image, right }: { image: CmsImage; right: boolean }) {
  return (
    <div className={cn("cms-reveal relative", right && "lg:order-2")}>
      <span className={cn("border-brass/40 absolute inset-0 hidden translate-y-4 rounded-2xl border sm:block", right ? "translate-x-4" : "-translate-x-4")} aria-hidden />
      <div className="cms-unveil relative aspect-[4/3] overflow-hidden rounded-2xl shadow-[0_24px_60px_rgba(27,24,18,0.14)]">
        <Picture image={image} sizes="(min-width: 1024px) 50vw, 100vw" />
      </div>
    </div>
  );
}

async function BlockView({ block, first, home }: { block: Block; first: boolean; home: boolean }) {
  const anchor = block.anchor || undefined;
  const titleId = `b-${block.id}`;
  switch (block.type) {
    case "hero": {
      const mediaMode = block.media_mode ?? "image";
      const heroImages = mediaMode === "carousel" ? block.images : mediaMode === "image" && block.image ? [block.image] : [];
      const heroVideo = mediaMode === "video" ? block.video : null;
      return (
        <section id={anchor} className={cn("cms-hero bg-ink relative isolate scroll-mt-20 overflow-hidden", home ? "min-h-[29rem] sm:min-h-[34rem] lg:min-h-[37rem]" : "min-h-[34rem] sm:min-h-[40rem]")}>
          <HeroMedia images={heroImages} video={heroVideo} autoplay={block.autoplay} interval={block.interval} priority={first} />
          <div className="cms-hero__shade absolute inset-0 -z-10" style={{ opacity: (block.overlay_opacity ?? 100) / 100 }} aria-hidden />
          <div className="cms-hero__glow cms-hero__glow--one" aria-hidden />
          <div className="cms-hero__glow cms-hero__glow--two" aria-hidden />
          <div className={cn("cms-hero__content text-paper relative mx-auto flex max-w-7xl flex-col justify-center px-4 sm:px-6", home ? "min-h-[29rem] py-16 sm:min-h-[34rem] sm:py-20 lg:min-h-[37rem]" : "min-h-[34rem] py-20 sm:min-h-[40rem] sm:py-28")}>
            {block.eyebrow && <p className="cms-hero__eyebrow text-brass mb-4 flex items-center gap-3 text-sm"><span className="bg-brass h-px w-8" aria-hidden /> {block.eyebrow}</p>}
            {first ? <h1 className="cms-hero__title max-w-3xl text-[2.7rem] leading-[1.02] tracking-[-0.04em] sm:text-7xl"><Highlight text={block.title} /></h1> : <h2 className="cms-hero__title max-w-3xl text-[2.4rem] leading-[1.04] tracking-[-0.035em] sm:text-6xl"><Highlight text={block.title} /></h2>}
            {block.text && <p className="cms-hero__text text-paper/80 mt-6 max-w-2xl text-base leading-8 sm:text-lg">{block.text}</p>}
            {(block.primary_label || block.secondary_label) && (
              <div className="cms-hero__actions mt-10 flex flex-wrap gap-3">
                {block.primary_label && block.primary_href && <Button asChild size="lg"><Link className="cms-hero__button" href={block.primary_href}>{block.primary_label} <ArrowRight /></Link></Button>}
                {block.secondary_label && block.secondary_href && <Button asChild size="lg" variant="light"><Link className="cms-hero__button" href={block.secondary_href}>{block.secondary_label}</Link></Button>}
              </div>
            )}
          </div>
          <span className="cms-hero__signature" aria-hidden>ESIL-LOCATION</span>
        </section>
      );
    }

    case "text":
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className={cn("mx-auto max-w-7xl scroll-mt-20 px-4 sm:px-6", home ? "py-14 sm:py-16 lg:py-20" : "py-16 sm:py-20", block.image && "grid items-center gap-12 lg:grid-cols-2 lg:gap-16")}>
          {block.image && <FramedPicture image={block.image} right={block.image_side === "right"} />}
          <div className={cn("cms-reveal", !block.image && "mx-auto max-w-3xl")}>
            {block.eyebrow && <Eyebrow>{block.eyebrow}</Eyebrow>}
            {block.title && <h2 id={titleId} className="text-3xl tracking-[-0.03em] text-balance sm:text-4xl">{block.title}</h2>}
            {block.body && <RichText source={block.body} className="text-muted-foreground mt-6 max-w-prose" />}
            {block.cta_label && block.cta_href && <Button asChild size="lg" className="mt-8"><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button>}
          </div>
        </section>
      );

    case "custom": {
      const surface = block.variant === "dark" ? "bg-ink text-paper" : block.variant === "soft" ? "bg-linen" : "bg-white";
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className={cn(surface, block.variant === "dark" && "cms-cta", "scroll-mt-20 py-16 sm:py-20")}>
          <div className={cn("mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:gap-16", block.image && "lg:grid-cols-2")}>
            {block.image && <FramedPicture image={block.image} right={block.image_side === "right"} />}
            <div className={cn("cms-reveal", !block.image && "mx-auto max-w-3xl")}>
              {block.eyebrow && <Eyebrow className={cn(block.variant === "dark" && "text-brass")}>{block.eyebrow}</Eyebrow>}
              {block.title && <h2 id={titleId} className="text-3xl tracking-[-0.03em] text-balance sm:text-4xl">{block.title}</h2>}
              {block.body && <RichText source={block.body} className={cn("mt-6 max-w-prose", block.variant === "dark" ? "text-paper/75" : "text-muted-foreground")} />}
              {block.cta_label && block.cta_href && <Button asChild size="lg" className="mt-8"><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button>}
            </div>
          </div>
        </section>
      );
    }

    case "image":
      return (
        <figure id={anchor} className="cms-reveal mx-auto max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6">
          <div className="cms-unveil relative aspect-[16/9] overflow-hidden rounded-2xl shadow-[0_24px_60px_rgba(27,24,18,0.12)]"><Picture image={block.image} sizes="(min-width: 1024px) 72rem, 100vw" priority={first} /></div>
          {block.caption && <figcaption className="text-muted-foreground mt-4 flex items-center justify-center gap-3 text-sm"><span className="bg-brass h-px w-6" aria-hidden />{block.caption}<span className="bg-brass h-px w-6" aria-hidden /></figcaption>}
        </figure>
      );

    case "slider":
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHead id={titleId} title={block.title} />
            <CmsSlider slides={block.slides} autoplay={block.autoplay} interval={block.interval} />
          </div>
        </section>
      );

    case "gallery":
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6">
          <SectionHead id={titleId} title={block.title} />
          {/* Bento grid: from three photos on, the first one spans a 2×2 tile. */}
          <ul className="cms-stagger grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {block.images.map((img, i) => {
              const feature = i === 0 && block.images.length >= 3;
              return (
                <li key={i} className={cn("cms-reveal group bg-linen relative aspect-square overflow-hidden rounded-2xl", feature && "col-span-2 row-span-2")}>
                  <Picture image={img} sizes={feature ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 25vw, 50vw"} className="transition-transform duration-500 ease-out [@media(hover:hover)]:group-hover:scale-[1.04]" />
                </li>
              );
            })}
          </ul>
        </section>
      );

    case "cta":
      return (
        <section id={anchor} aria-labelledby={titleId} className={cn("cms-cta bg-ink text-paper relative isolate scroll-mt-20 overflow-hidden", home ? "py-14 sm:py-16" : "py-16 sm:py-20")}>
          <div className="cms-anim__aurora" aria-hidden><span /><span /><span /></div>
          <span className="via-brass/50 absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent to-transparent" aria-hidden />
          <div className="cms-reveal mx-auto max-w-3xl px-4 text-center sm:px-6">
            <h2 id={titleId} className="text-3xl tracking-[-0.03em] text-balance sm:text-5xl">{block.title}</h2>
            {block.text && <p className="text-paper/75 mx-auto mt-5 max-w-2xl text-lg leading-8 text-pretty">{block.text}</p>}
            {block.cta_label && block.cta_href && <Button asChild size="lg" className="mt-9"><Link className="cms-anim__cta" href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button>}
          </div>
        </section>
      );

    case "faq": {
      const items = await getFaq(block.theme || undefined);
      if (!items.length) return null;
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="mx-auto max-w-3xl scroll-mt-20 px-4 py-16 sm:px-6">
          <SectionHead id={titleId} title={block.title} />
          <FaqList items={items} />
        </section>
      );
    }

    case "products": {
      const products = await getProductSelection(block);
      if (!products.length) return null;
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6">
          <SectionHead id={titleId} title={block.title} link={{ label: block.link_label, href: block.link_href }} />
          <div className="cms-stagger grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{products.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        </section>
      );
    }

    case "featuredProducts": {
      const products = await getProductsByIds(block.product_ids);
      if (!products.length) return null;
      const gridColumns = block.columns === 2 ? "lg:grid-cols-2" : block.columns === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4";
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHead id={titleId} title={block.title} text={block.text} />
            {block.variant === "carousel" ? (
              <div className="cms-reveal flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4">
                {products.map((product) => <div key={product.id} className="w-[min(82vw,19rem)] shrink-0 snap-start sm:w-[min(46vw,20rem)]"><ProductCard product={product} /></div>)}
              </div>
            ) : block.variant === "spotlight" ? (
              <div className="cms-reveal grid items-start gap-6 lg:grid-cols-2">
                <div className="lg:row-span-2"><ProductCard product={products[0]} /></div>
                {products.length > 1 && <div className="grid gap-5 sm:grid-cols-2">{products.slice(1).map((product) => <ProductCard key={product.id} product={product} />)}</div>}
              </div>
            ) : (
              <div className={cn("cms-stagger grid grid-cols-2 gap-5 sm:grid-cols-2", gridColumns)}>{products.map((product) => <ProductCard key={product.id} product={product} />)}</div>
            )}
            {block.cta_label && block.cta_href && <div className="mt-9 text-center"><Button asChild size="lg" variant="outline"><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button></div>}
          </div>
        </section>
      );
    }

    case "categories": {
      const categories = (await getCategoryTree()).top.slice(0, block.limit);
      if (block.variant === "strip") {
        return (
          <nav id={anchor} aria-label={block.title || "Catégories principales"} className="bg-ink-soft text-paper border-t border-white/10">
            <ul className="mx-auto grid max-w-7xl grid-cols-2 px-4 sm:grid-cols-4 sm:px-6 lg:grid-cols-8">
              {categories.map((c) => (
                <li key={c.id}>
                  <Link href={`/catalogue?categorie=${c.slug}`} className="hover:text-brass flex flex-col items-center gap-2 px-2 py-6 text-center text-sm transition-colors">
                    <CategoryIcon slug={c.slug} className="text-brass size-7" />
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        );
      }
      const head = <SectionHead id={titleId} title={block.title} link={{ label: block.link_label, href: block.link_href }} />;
      // Photo tile with the name over a dark gradient: shared by the carousel and the mosaic.
      const tile = (c: (typeof categories)[number], sizes: string, big = false) => (
        <Link href={`/catalogue?categorie=${c.slug}`} className="group bg-ink relative block h-full overflow-hidden rounded-2xl transition-transform duration-150 ease-out active:scale-[0.98]">
          {c.image_url && <Image src={c.image_url} alt="" fill sizes={sizes} className="object-cover transition-transform duration-500 ease-out [@media(hover:hover)]:group-hover:scale-105" />}
          <span className="from-ink/85 via-ink/20 absolute inset-0 bg-gradient-to-t to-transparent" aria-hidden />
          <span className="text-paper absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 sm:p-5">
            <span className="min-w-0">
              <span className={cn("block font-semibold tracking-[-0.01em]", big ? "text-2xl sm:text-3xl" : "text-base sm:text-lg")}>{c.name}</span>
              {big && c.description && <span className="text-paper/75 mt-2 line-clamp-2 block max-w-md text-sm leading-6">{c.description}</span>}
            </span>
            <ArrowRight className="text-brass size-5 shrink-0 transition-transform duration-200 [@media(hover:hover)]:group-hover:translate-x-0.5" aria-hidden />
          </span>
        </Link>
      );
      if (block.variant === "carousel") {
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6">
            {head}
            <ul className="cms-reveal flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4">
              {categories.map((c) => <li key={c.id} className="aspect-[3/4] w-[min(72vw,16rem)] shrink-0 snap-start">{tile(c, "16rem")}</li>)}
            </ul>
          </section>
        );
      }
      if (block.variant === "mosaic") {
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6">
            {head}
            {/* The first category spans a 2×2 tile, the others fill the grid around it. */}
            <ul className="cms-stagger grid auto-rows-[11rem] grid-cols-2 gap-3 sm:auto-rows-[13rem] sm:gap-4 lg:grid-cols-4">
              {categories.map((c, i) => <li key={c.id} className={cn("cms-reveal", i === 0 && "col-span-2 row-span-2")}>{tile(c, i === 0 ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 25vw, 50vw", i === 0)}</li>)}
            </ul>
          </section>
        );
      }
      if (block.variant === "cards") {
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="bg-linen scroll-mt-20 py-16 sm:py-20">
            <div className="mx-auto max-w-7xl px-4 sm:px-6">
              {head}
              <ul className="cms-stagger grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {categories.map((c) => (
                  <li key={c.id} className="cms-reveal">
                    <Link href={`/catalogue?categorie=${c.slug}`} className="surface-panel cms-lift group flex h-full flex-col overflow-hidden">
                      <div className="bg-card relative aspect-[16/10] overflow-hidden">
                        {c.image_url ? <Image src={c.image_url} alt="" fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-500 ease-out [@media(hover:hover)]:group-hover:scale-105" /> : <div className="grid h-full place-items-center"><CategoryIcon slug={c.slug} className="text-brass-deep size-10" /></div>}
                      </div>
                      <div className="flex flex-1 flex-col p-6">
                        <h3 className="group-hover:text-brass-deep text-xl transition-colors">{c.name}</h3>
                        {c.description && <p className="text-muted-foreground mt-2 line-clamp-3 text-sm leading-6">{c.description}</p>}
                        <span className="text-brass-deep mt-auto inline-flex items-center gap-1 pt-5 text-sm font-medium">Voir le matériel <ArrowRight className="size-4 transition-transform duration-200 [@media(hover:hover)]:group-hover:translate-x-0.5" aria-hidden /></span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        );
      }
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className={cn("mx-auto max-w-7xl scroll-mt-20 px-4 sm:px-6", home ? "py-12 sm:py-14 lg:py-16" : "py-16")}>
          <SectionHead id={titleId} title={block.title} link={{ label: block.link_label, href: block.link_href }} />
          <ul className={cn("cms-stagger grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6", home && "gap-3 sm:gap-4")}>
            {categories.map((c) => (
              <li key={c.id}>
                <Link href={`/catalogue?categorie=${c.slug}`} className={cn("group block overflow-hidden rounded-xl border border-border/70 bg-white shadow-[0_8px_24px_rgba(27,24,18,0.035)] transition-[transform,border-color,box-shadow] duration-200 ease-out hover:-translate-y-1 hover:border-brass/60 hover:shadow-[0_18px_36px_rgba(27,24,18,0.09)] active:scale-[0.98]", home && "rounded-2xl")}>
                  <div className={cn("bg-linen relative aspect-[4/3] overflow-hidden", home && "aspect-[5/4] sm:aspect-[4/5]")}>
                    {c.image_url && <Image src={c.image_url} alt="" fill sizes="(min-width: 1024px) 16vw, 50vw" className="object-cover transition-transform duration-500 ease-out group-hover:scale-105" />}
                  </div>
                  <p className="group-hover:text-brass-deep px-3 py-3 text-center text-sm font-semibold tracking-[-0.01em] sm:py-4">{c.name}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      );
    }

    case "features":
      if (block.variant === "steps") {
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className={cn("bg-ink text-paper scroll-mt-20", home ? "py-12 sm:py-14" : "py-16")}>
            <div className="mx-auto max-w-7xl px-4 sm:px-6">
              {block.title && <h2 id={titleId} className={cn("text-center text-balance", home ? "mb-9 text-2xl sm:mb-10 sm:text-3xl" : "mb-12 text-3xl")}>{block.title}</h2>}
              <ol className={cn("cms-stagger relative grid gap-8 sm:grid-cols-2 lg:grid-cols-4", home && "lg:gap-10")}>
                {/* Dotted rail linking the step numbers on wide screens. */}
                <span className="cms-draw border-brass/30 absolute inset-x-[12.5%] top-5 hidden border-t border-dashed lg:block" aria-hidden />
                {block.items.map((step, i) => (
                  <li key={i} className={cn("relative text-center", home && "px-3")}>
                    <span className="bg-brass text-ink ring-ink relative mx-auto grid size-10 place-items-center rounded-full font-bold ring-8" aria-hidden>{i + 1}</span>
                    <h3 className="mt-4 font-sans text-base font-semibold">{step.title}</h3>
                    {step.text && <p className="text-paper/70 mt-1 text-sm">{step.text}</p>}
                  </li>
                ))}
              </ol>
            </div>
          </section>
        );
      }
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className={cn("scroll-mt-20 border-b bg-white", home && "border-t border-border/60")}>
          {/* Keeps the outline h1 > h2 > h3 without changing the compact visual band. */}
          {block.title && <h2 id={titleId} className="sr-only">{block.title}</h2>}
          <ul className={cn("cms-stagger mx-auto grid max-w-7xl gap-6 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4", home && "gap-5 py-8 lg:py-9")}>
            {block.items.map(({ icon, title, text }, i) => {
              const Icon = ICONS[icon];
              return (
                <li key={i} className="flex items-start gap-3">
                  <span className="bg-linen text-brass-deep grid size-10 shrink-0 place-items-center rounded-xl"><Icon className="size-5" aria-hidden /></span>
                  <div>
                    <h3 className="font-sans text-sm font-semibold">{title}</h3>
                    {text && <p className="text-muted-foreground text-sm">{text}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      );


    case "delivery":
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="bg-linen scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHead id={titleId} title={block.title} text={block.text} />
            <div className="cms-reveal grid items-stretch gap-5 lg:grid-cols-[1.05fr_0.95fr]">
              <div className="surface-panel relative min-h-72 overflow-hidden">
                {block.map ? <><Picture image={block.map} sizes="(min-width: 1024px) 50vw, 100vw" /><span className="absolute inset-0 bg-gradient-to-t from-ink/55 via-transparent to-transparent" aria-hidden /></> : (
                  <div className="flex h-full min-h-72 flex-col items-center justify-center gap-4 bg-[radial-gradient(ellipse_at_center,var(--color-sand)_0%,var(--color-card)_72%)] p-8 text-center">
                    <span className="grid size-14 place-items-center rounded-full bg-ink text-brass"><MapPin className="size-7" aria-hidden /></span>
                    <p className="eyebrow">Notre zone d’intervention</p>
                    <div className="flex max-w-lg flex-wrap justify-center gap-2">{block.areas.slice(0, 8).map((area, i) => <span key={i} className="rounded-full border border-border bg-card/90 px-3 py-1.5 text-sm font-medium text-foreground">{area.city}</span>)}</div>
                  </div>
                )}
                {block.map && block.map_caption && <p className="absolute inset-x-0 bottom-0 p-5 text-sm font-medium text-white">{block.map_caption}</p>}
              </div>
              <div className="surface-panel flex flex-col p-6 sm:p-8">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-linen text-brass-deep"><Truck className="size-5" aria-hidden /></span>
                  <h3 className="text-xl">Nos secteurs de livraison</h3>
                </div>
                <ul className="mt-6 grid gap-2 sm:grid-cols-2">
                  {block.areas.map((area, i) => <li key={i} className="flex min-w-0 items-start gap-3 rounded-xl bg-muted/70 p-3"><MapPin className="mt-0.5 size-4 shrink-0 text-brass-deep" aria-hidden /><span className="min-w-0 text-sm"><strong className="block">{area.city}</strong>{area.department && <span className="text-muted-foreground">{area.department}</span>}</span></li>)}
                </ul>
                {block.conditions && <p className="text-muted-foreground mt-5 border-t border-border pt-4 text-sm leading-6">{block.conditions}</p>}
                {block.cta_label && block.cta_href && <Button asChild size="lg" className="mt-6 w-fit"><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button>}
              </div>
            </div>
          </div>
        </section>
      );

    case "packages": {
      const prepared = await Promise.all(block.packages.map(async (item) => ({ ...item, products: await getProductsByIds(item.product_ids) })));
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHead id={titleId} title={block.title} text={block.text} />
            <div className="cms-stagger grid items-stretch gap-5 md:grid-cols-2 lg:grid-cols-3">
              {prepared.map((item, i) => (
                <article key={i} className="surface-panel cms-lift cms-reveal flex h-full flex-col overflow-hidden">
                  <div className="p-6 pb-5">
                    <div className="flex items-start gap-3">
                      <span className="cms-icon grid size-11 shrink-0 place-items-center rounded-xl bg-ink text-brass"><PackageCheck className="size-5" aria-hidden /></span>
                      <div className="min-w-0"><p className="eyebrow mb-1">Formule {String(i + 1).padStart(2, "0")}</p><h3 className="text-xl">{item.name}</h3></div>
                    </div>
                    {item.description && <p className="text-muted-foreground mt-4 text-sm leading-6">{item.description}</p>}
                    {item.indicative_price && <p className="mt-5 inline-flex rounded-full bg-linen px-3 py-1.5 text-sm font-semibold text-brass-deep">{item.indicative_price}</p>}
                  </div>
                  <div className="mx-6 border-t border-border" />
                  <div className="flex flex-1 flex-col p-6 pt-5">
                    <p className="eyebrow mb-3">Matériel inclus</p>
                    {item.products.length > 0 ? <ul className="space-y-3">{item.products.map((product) => <li key={product.id} className="flex items-start justify-between gap-3 text-sm"><Link href={"/produits/" + product.slug} className="font-medium transition-colors hover:text-brass-deep hover:underline hover:underline-offset-4">{product.name}</Link><span className="shrink-0 text-sm tabular-nums text-muted-foreground">{(product.daily_price_cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" })} / jour</span></li>)}</ul> : <p className="text-muted-foreground text-sm leading-6">La sélection de matériel sera précisée avec notre équipe.</p>}
                    {block.cta_label && block.cta_href && <Button asChild className="mt-7 w-full rounded-full"><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button>}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      );
    }

    case "advantages":
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="bg-linen scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            {block.title && <SectionHead id={titleId} title={block.title} />}
            <ul className="cms-stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {block.items.map(({ icon, title, text }, i) => { const Icon = ICONS[icon]; return <li key={i} className="surface-panel cms-lift cms-reveal h-full p-6"><span className="cms-icon grid size-11 place-items-center rounded-xl bg-ink text-brass shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--brass)_30%,transparent)]"><Icon className="size-5" aria-hidden /></span><h3 className="mt-4 font-sans font-semibold">{title}</h3>{text && <p className="text-muted-foreground mt-2 text-sm leading-6">{text}</p>}</li>; })}
            </ul>
          </div>
        </section>
      );

    case "beforeAfter":
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="bg-linen scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHead id={titleId} title={block.title} text={block.text} />
            <div className="cms-stagger grid gap-5 md:grid-cols-2">
              {([["Avant", block.before_image, block.before_caption], ["Après", block.after_image, block.after_caption]] as const).map(([label, image, caption]) => (
                <figure key={label} className="surface-panel cms-reveal overflow-hidden p-3">
                  <div className="bg-card relative aspect-[4/3] overflow-hidden rounded-xl">
                    {image ? <Picture image={image} sizes="(min-width: 768px) 50vw, 100vw" /> : <div className="text-muted-foreground grid h-full place-items-center text-sm">Photo {label.toLowerCase()} à ajouter</div>}
                    <span className={cn("absolute top-3 left-3 rounded-full px-3 py-1 text-xs font-semibold tracking-[0.12em] uppercase shadow-sm", label === "Après" ? "bg-brass text-ink" : "bg-ink/80 text-paper backdrop-blur")} aria-hidden>{label}</span>
                  </div>
                  <figcaption className="px-2 pt-3 text-sm font-medium">{caption || label}</figcaption>
                </figure>
              ))}
            </div>
            {block.cta_label && block.cta_href && <div className="mt-8 text-center"><Button asChild size="lg"><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button></div>}
          </div>
        </section>
      );

    case "thematic": {
      const products = await getProductsByIds(block.product_ids);
      if (!products.length) return null;
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHead id={titleId} title={block.title} text={block.text} />
            <div className="cms-stagger grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{products.map((product) => <ProductCard key={product.id} product={product} />)}</div>
            {block.cta_label && block.cta_href && <div className="mt-8 text-center"><Button asChild size="lg" variant="outline"><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button></div>}
          </div>
        </section>
      );
    }

    case "process":
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="cms-cta bg-ink text-paper scroll-mt-20 py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="cms-reveal">
              {block.title && <h2 id={titleId} className="text-center text-3xl tracking-[-0.03em] text-balance sm:text-4xl">{block.title}</h2>}
              {block.text && <p className="text-paper/70 mx-auto mt-4 max-w-2xl text-center leading-7 text-pretty">{block.text}</p>}
            </div>
            <ol className="cms-stagger mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {block.items.map((item, i) => {
                const Icon = ICONS[item.icon];
                return <li key={i} className="cms-icon-host cms-reveal relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-6 transition-colors duration-200 [@media(hover:hover)]:hover:border-brass/40 [@media(hover:hover)]:hover:bg-white/[0.06]">
                  <span className="text-brass/10 pointer-events-none absolute -right-2 -bottom-6 font-serif text-8xl leading-none font-bold tabular-nums select-none" aria-hidden>{i + 1}</span>
                  <div className="flex items-center justify-between"><span className="text-brass text-xs font-semibold tracking-[0.2em]">ÉTAPE {String(i + 1).padStart(2, "0")}</span><span className="cms-icon bg-brass/10 text-brass grid size-9 place-items-center rounded-lg"><Icon className="size-4" aria-hidden /></span></div>
                  <h3 className="relative mt-5 font-sans text-lg font-semibold">{item.title}</h3>
                  {item.text && <p className="text-paper/70 relative mt-2 text-sm leading-6">{item.text}</p>}
                </li>;
              })}
            </ol>
          </div>
        </section>
      );

    case "services":
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="bg-linen scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHead id={titleId} title={block.title} text={block.text} />
            <ul className="cms-stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {block.items.map((item, i) => {
                const Icon = ICONS[item.icon];
                return <li key={i} className="surface-panel cms-lift cms-reveal h-full p-6 sm:p-7">
                  <span className="cms-icon grid size-11 place-items-center rounded-xl bg-ink text-brass shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--brass)_30%,transparent)]"><Icon className="size-5" aria-hidden /></span>
                  <h3 className="mt-4 font-sans text-lg font-semibold">{item.title}</h3>
                  {item.text && <p className="text-muted-foreground mt-2 text-sm leading-6">{item.text}</p>}
                </li>;
              })}
            </ul>
            {block.cta_label && block.cta_href && <div className="mt-8"><Button asChild size="lg"><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button></div>}
          </div>
        </section>
      );

    case "animated": {
      const words = block.words.split("\n").map((w) => w.trim()).filter(Boolean);
      // Repeat short lists so one copy of the band is wider than the screen and the loop has no gap.
      const band = words.length ? Array.from({ length: Math.ceil(12 / words.length) }, () => words).flat() : [];
      const Heading = first ? "h1" : "h2";
      // Text, button and band enter once the title's words have landed (70 ms per word, capped).
      const after = Math.min(1400, 250 + block.title.replace(/\*/g, "").split(/\s+/).filter(Boolean).length * 70);
      const delay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;
      return (
        <InViewSection id={anchor} aria-labelledby={titleId} className={cn("cms-anim bg-ink text-paper relative isolate flex scroll-mt-20 flex-col overflow-hidden", block.height === "screen" ? "min-h-[100svh]" : "min-h-[34rem] sm:min-h-[40rem]")}>
          {block.image && <div className="cms-anim__media absolute inset-0 -z-20"><Picture image={block.image} sizes="100vw" priority={first} /></div>}
          <div className={cn("absolute inset-0 -z-10", block.image ? "cms-anim__shade" : "cms-cta")} aria-hidden />
          <div className="cms-anim__aurora" aria-hidden><span /><span /><span /></div>
          <div className="cms-anim__grid" aria-hidden />
          <div className="cms-anim__content mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 py-20 text-center sm:px-6 sm:py-28">
            {block.eyebrow && <p className="cms-anim__in cms-anim__eyebrow text-brass mb-5 flex items-center gap-3 text-xs font-semibold tracking-[0.2em] uppercase" style={delay(0)}><span className="bg-brass h-px w-8" aria-hidden />{block.eyebrow}<span className="bg-brass h-px w-8" aria-hidden /></p>}
            <Heading id={titleId} className="cms-anim__title text-[2.6rem] leading-[1.08] tracking-[-0.04em] text-balance sm:text-7xl lg:text-8xl"><AnimatedTitle text={block.title} /></Heading>
            {block.text && <p className="cms-anim__in text-paper/75 mt-6 max-w-2xl text-base leading-8 text-pretty sm:text-lg" style={delay(after)}><span className="cms-anim__float inline-block" style={{ "--i": 3 } as CSSProperties}>{block.text}</span></p>}
            {block.cta_label && block.cta_href && <div className="cms-anim__in mt-10" style={delay(after + 150)}><Button asChild size="lg"><Link className="cms-hero__button cms-anim__cta" href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button></div>}
          </div>
          {band.length > 0 && (
            <div className="cms-anim__in cms-anim__marquee border-t border-white/10 bg-black/20 py-4 backdrop-blur-sm" style={delay(after + 300)}>
              <p className="sr-only">{words.join(", ")}</p>
              {/* Seconds for one full loop: the admin picks slow, normal or fast. */}
              <div className="cms-anim__track" style={{ animationDuration: { slow: "70s", normal: "45s", fast: "22s" }[block.speed] }} aria-hidden>
                {[0, 1].map((copy) => (
                  <ul key={copy} className="flex shrink-0 items-center">
                    {band.map((w, i) => <li key={i} className="flex items-center gap-8 pr-8 font-serif text-2xl whitespace-nowrap sm:text-4xl">{w}<Sparkles className="text-brass size-4 shrink-0" /></li>)}
                  </ul>
                ))}
              </div>
            </div>
          )}
        </InViewSection>
      );
    }

    case "testimonials": {
      const items = await getTestimonials(block.limit);
      if (!items.length) return null;
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="bg-linen scroll-mt-20 py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHead id={titleId} title={block.title} />
            <ul className="cms-stagger grid gap-5 md:grid-cols-3">
              {items.map((t) => (
                <li key={t.id}>
                  <figure className="surface-panel cms-lift relative flex h-full flex-col p-6 sm:p-7">
                    <Quote className="text-brass/25 absolute top-5 right-5 size-10" aria-hidden />
                    {t.rating && <p className="text-brass-deep flex gap-0.5" role="img" aria-label={`Note : ${t.rating} sur 5`}>{Array.from({ length: 5 }, (_, k) => <Star key={k} className={cn("size-4", k < t.rating! && "fill-current")} aria-hidden />)}</p>}
                    <blockquote className="mt-4 flex-1 text-[1.05rem] leading-relaxed text-pretty">{t.quote}</blockquote>
                    <figcaption className="mt-6 flex items-center gap-3 border-t pt-4 text-sm">
                      <span className="bg-ink text-brass grid size-10 shrink-0 place-items-center rounded-full font-semibold" aria-hidden>{t.author_name.trim().charAt(0).toUpperCase()}</span>
                      <span className="min-w-0"><span className="block font-semibold">{t.author_name}</span>{t.author_context && <span className="text-muted-foreground block truncate">{t.author_context}</span>}</span>
                    </figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          </div>
        </section>
      );
    }
  }
}

export function FaqList({ items }: { items: { id: string; question: string; answer: string }[] }) {
  return (
    <div className="surface-panel divide-y">
      {items.map((q) => (
        <details key={q.id} className="cms-faq group px-5 py-4">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 font-medium">
            {q.question}
            <span className="text-brass-deep text-xl transition-transform duration-200 ease-out group-open:rotate-45" aria-hidden>+</span>
          </summary>
          <RichText source={q.answer} className="text-muted-foreground mt-3 text-sm" />
        </details>
      ))}
    </div>
  );
}

/** Renders a page's blocks, adding an h1 from `title` when the page does not open with a hero. */
export function Blocks({ blocks, title, home = false }: { blocks: Block[]; title?: string; home?: boolean }) {
  const visible = blocks.filter((b) => !b.hidden);
  // Hero and animated blocks render their own h1 when they open the page.
  const needsTitle = !!title && visible[0]?.type !== "hero" && visible[0]?.type !== "animated";
  return (
    <div className={home ? "cms-home" : undefined}>
      {needsTitle && <h1 className="mx-auto max-w-7xl px-4 pt-12 text-4xl sm:px-6 sm:text-5xl">{title}</h1>}
      {visible.map((block, i) => <BlockView key={block.id} block={block} first={i === 0 && !needsTitle} home={home} />)}
    </div>
  );
}
