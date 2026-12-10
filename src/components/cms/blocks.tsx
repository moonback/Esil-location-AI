import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { ArrowRight, Bot, CalendarDays, Check, Clock, Headset, MapPin, MessagesSquare, Navigation, PackageCheck, Quote, ShieldCheck, Sparkles, Star, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CategoryIcon } from "@/components/product/category-icon";
import { ProductCard } from "@/components/product/product-card";
import { ProductShowcase } from "@/components/cms/product-showcase";
import { youtubeId, type Block, type CmsImage } from "@/lib/cms/schema";
import { formatEuros } from "@/lib/pricing";
import { getCategoryTree, getProductSelection, getProductsByIds, type CatalogProduct } from "@/lib/data/catalog";
import { getFaq, getTestimonials } from "@/lib/data/cms";
import { cn } from "@/lib/utils";
import { CmsSlider } from "@/components/cms/slider";
import { HeroMedia } from "@/components/cms/hero-media";
import { InViewSection } from "@/components/cms/in-view-section";
import { RichText } from "@/components/cms/rich-text";
import { BeforeAfterCompare } from "@/components/cms/before-after-compare";
import { DeliveryMap } from "@/components/cms/delivery-map";
import { kmToUnits, project } from "@/lib/cms/france-map";
import { geocodeAddress, geocodeTown } from "@/lib/data/geo";
import { OpenAssistantButton } from "@/components/cms/open-assistant-button";
import { getEricSettings } from "@/lib/eric/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const ICONS = { check: Check, shield: ShieldCheck, messages: MessagesSquare, truck: Truck, headset: Headset, star: Star, calendar: CalendarDays, sparkles: Sparkles };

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
      {text && <RichText source={text} className={cn("text-muted-foreground mt-4 max-w-3xl leading-7 text-pretty", center && "mx-auto")} />}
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

/** Map positions of the delivery areas; towns the communes API cannot place are left off the map (still listed beside it). */
async function deliveryPoints(areas: { city: string; department: string }[]) {
  const found = await Promise.all(areas.map(async (a, i) => ({ label: a.city, hub: i === 0, at: await geocodeTown(a.city, a.department) })));
  return found.flatMap(({ label, hub, at }) => (at ? [{ label, hub, ...project(at.lon, at.lat) }] : []));
}

/** Grid classes for the product layouts shared by the products, featured products and thematic blocks. */
const PRODUCT_GRIDS: Record<string, string> = {
  duo: "gap-6 sm:grid-cols-2 lg:gap-8",
  compact: "grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5",
  bento: "gap-5 sm:grid-cols-2 lg:grid-cols-4 [&>:first-child]:sm:col-span-2 [&>:first-child]:sm:row-span-2",
  // Every other card sits lower on wide screens: a staircase rhythm.
  staggered: "gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:pb-12 [&>:nth-child(even)]:lg:mt-12",
};

/** Product cards: grid, carousel, or one of the shared layouts ("dark" puts the grid on a dark panel). */
function ProductList({ products, variant }: { products: CatalogProduct[]; variant: string }) {
  if (variant !== "carousel") {
    const grid = <div className={cn("cms-stagger grid", PRODUCT_GRIDS[variant] ?? "gap-5 sm:grid-cols-2 lg:grid-cols-4")}>{products.map((p) => <ProductCard key={p.id} product={p} />)}</div>;
    if (variant !== "dark") return grid;
    return <div className="cms-cta relative overflow-hidden rounded-3xl p-4 ring-1 ring-[color-mix(in_srgb,var(--brass)_25%,transparent)] sm:p-8"><span className="via-brass/50 absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent to-transparent" aria-hidden />{grid}</div>;
  }
  return (
    <div className="cms-reveal flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4">
      {products.map((p) => <div key={p.id} className="w-[min(82vw,19rem)] shrink-0 snap-start sm:w-[min(46vw,20rem)]"><ProductCard product={p} /></div>)}
    </div>
  );
}

/** Layouts shared by the item blocks (features, advantages, services, process). */
const ITEM_LAYOUTS: readonly string[] = ["bento", "numbered", "split", "glow", "minimal"];
type Item = { title: string; text: string; icon: keyof typeof ICONS };

function ItemsSection({ variant, anchor, titleId, title, text, items, cta }: { variant: string; anchor?: string; titleId: string; title: string; text?: string; items: Item[]; cta?: { label: string; href: string } }) {
  const labelledBy = title ? titleId : undefined;
  const button = cta?.label && cta.href ? <Button asChild size="lg" className="mt-8"><Link href={cta.href}>{cta.label} <ArrowRight /></Link></Button> : null;
  const glyph = (item: Item, className: string) => { const Icon = ICONS[item.icon]; return <Icon className={className} aria-hidden />; };
  const num = (i: number) => String(i + 1).padStart(2, "0");

  if (variant === "split") {
    // Title stays in view while the visitor reads the list.
    return (
      <section id={anchor} aria-labelledby={labelledBy} className="mx-auto grid max-w-7xl scroll-mt-20 gap-6 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
        <div className="lg:sticky lg:top-24 lg:self-start"><SectionHead id={titleId} title={title} text={text} />{button}</div>
        <ul className="cms-stagger divide-border/70 border-border/70 divide-y border-y">
          {items.map((item, i) => (
            <li key={i} className="cms-icon-host flex gap-5 py-6">
              <span className="cms-icon bg-linen text-brass-deep grid size-11 shrink-0 place-items-center rounded-xl">{glyph(item, "size-5")}</span>
              <div><h3 className="font-sans text-lg font-semibold">{item.title}</h3>{item.text && <RichText source={item.text} className="text-muted-foreground mt-1 text-sm leading-6" />}</div>
            </li>
          ))}
        </ul>
      </section>
    );
  }
  if (variant === "glow") {
    return (
      <section id={anchor} aria-labelledby={labelledBy} className="cms-cta bg-ink text-paper scroll-mt-20 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          {(title || text) && <div className="cms-reveal mx-auto mb-12 max-w-2xl text-center">{title && <h2 id={titleId} className="text-3xl tracking-[-0.03em] text-balance sm:text-4xl">{title}</h2>}{text && <p className="text-paper/70 mt-4 leading-7 text-pretty">{text}</p>}</div>}
          <ul className="cms-stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item, i) => (
              // A gold light rises from the top edge of the hovered card.
              <li key={i} className="cms-icon-host hover:border-brass/40 relative h-full overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition-colors duration-300 before:pointer-events-none before:absolute before:inset-0 before:bg-[radial-gradient(circle_at_50%_0%,color-mix(in_srgb,var(--brass)_24%,transparent),transparent_70%)] before:opacity-0 before:transition-opacity before:duration-500 [@media(hover:hover)]:hover:before:opacity-100">
                <span className="cms-icon bg-brass/10 text-brass relative grid size-11 place-items-center rounded-xl">{glyph(item, "size-5")}</span>
                <h3 className="relative mt-5 font-sans text-lg font-semibold">{item.title}</h3>
                {item.text && <RichText source={item.text} className="text-paper/70 relative mt-2 text-sm leading-6" />}
              </li>
            ))}
          </ul>
          {button && <div className="text-center">{button}</div>}
        </div>
      </section>
    );
  }
  const head = <SectionHead id={titleId} title={title} text={text} center={variant === "minimal"} />;
  if (variant === "bento") {
    // First item is a wide dark tile, the others fill the grid around it.
    return (
      <section id={anchor} aria-labelledby={labelledBy} className="bg-linen scroll-mt-20 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          {head}
          <ul className="cms-stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item, i) => (
              <li key={i} className={cn("h-full p-6 sm:p-7", i === 0 ? "cms-cta bg-ink text-paper cms-icon-host rounded-2xl sm:col-span-2 lg:row-span-2 lg:flex lg:flex-col lg:justify-end lg:p-10" : "surface-panel cms-lift")}>
                <span className={cn("cms-icon grid place-items-center rounded-xl", i === 0 ? "bg-brass/15 text-brass size-14" : "bg-ink text-brass size-11")}>{glyph(item, i === 0 ? "size-6" : "size-5")}</span>
                <h3 className={cn("mt-5 font-sans font-semibold", i === 0 ? "text-2xl sm:text-3xl" : "text-lg")}>{item.title}</h3>
                {item.text && <RichText source={item.text} className={cn("mt-2 leading-6", i === 0 ? "text-paper/75 max-w-xl text-base" : "text-muted-foreground text-sm")} />}
              </li>
            ))}
          </ul>
          {button}
        </div>
      </section>
    );
  }
  if (variant === "numbered") {
    return (
      <section id={anchor} aria-labelledby={labelledBy} className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6 sm:py-20">
        {head}
        <ol className="cms-stagger grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, i) => (
            <li key={i} className="group border-border relative border-t pt-6">
              <span className="bg-brass absolute -top-px left-0 h-0.5 w-10 transition-[width] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] [@media(hover:hover)]:group-hover:w-full" aria-hidden />
              <span className="text-brass/60 group-hover:text-brass-deep font-serif text-5xl leading-none tabular-nums transition-colors duration-300" aria-hidden>{num(i)}</span>
              <h3 className="mt-4 font-sans text-lg font-semibold">{item.title}</h3>
              {item.text && <RichText source={item.text} className="text-muted-foreground mt-2 text-sm leading-6" />}
            </li>
          ))}
        </ol>
        {button}
      </section>
    );
  }
  // minimal: centred icons in rings, columns split by thin rules.
  return (
    <section id={anchor} aria-labelledby={labelledBy} className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 text-center sm:px-6 sm:py-20">
      {head}
      <ul className="cms-stagger divide-border/70 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0 lg:divide-x">
        {items.map((item, i) => (
          <li key={i} className="cms-icon-host px-6">
            <span className="cms-icon border-brass/40 text-brass-deep mx-auto grid size-14 place-items-center rounded-full border">{glyph(item, "size-6")}</span>
            <h3 className="mt-5 font-sans text-base font-semibold">{item.title}</h3>
            {item.text && <RichText source={item.text} className="text-muted-foreground mx-auto mt-2 max-w-xs text-sm leading-6" />}
          </li>
        ))}
      </ul>
      {button}
    </section>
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
      const centered = block.variant === "centered" || block.variant === "minimal";
      const Heading = first ? "h1" : "h2";
      const actions = (block.primary_label || block.secondary_label) && (
        <div className={cn("cms-hero__actions mt-10 flex flex-wrap gap-3", centered && "justify-center")}>
          {block.primary_label && block.primary_href && <Button asChild size="lg"><Link className="cms-hero__button" href={block.primary_href}>{block.primary_label} <ArrowRight /></Link></Button>}
          {block.secondary_label && block.secondary_href && <Button asChild size="lg" variant={block.variant === "minimal" ? "outline" : "light"}><Link className="cms-hero__button" href={block.secondary_href}>{block.secondary_label}</Link></Button>}
        </div>
      );
      if (block.variant === "minimal") {
        // Typographic opening on a light background; the media, if any, sits below as a wide band.
        return (
          <section id={anchor} className="cms-hero bg-linen relative isolate scroll-mt-20 overflow-hidden">
            <div className={cn("cms-hero__content mx-auto flex max-w-5xl flex-col items-center px-4 text-center sm:px-6", home ? "py-16 sm:py-20" : "py-20 sm:py-28")}>
              {block.eyebrow && <Eyebrow className="cms-hero__eyebrow justify-center">{block.eyebrow}</Eyebrow>}
              <Heading className="cms-hero__title text-[2.6rem] leading-[1.02] tracking-[-0.045em] text-balance sm:text-7xl"><Highlight text={block.title} /></Heading>
              {block.text && <RichText source={block.text} className="cms-hero__text text-muted-foreground mt-6 max-w-2xl text-base leading-8 sm:text-lg" />}
              {actions}
            </div>
            {(heroImages.length > 0 || heroVideo) && (
              <div className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 sm:pb-16">
                <div className="cms-unveil relative isolate aspect-[16/9] overflow-hidden rounded-2xl sm:aspect-[21/9]">
                  <HeroMedia images={heroImages} video={heroVideo} autoplay={block.autoplay} interval={block.interval} priority={first} dim={false} />
                </div>
              </div>
            )}
          </section>
        );
      }
      if (block.variant === "split" || block.variant === "reverse") {
        return (
          <section id={anchor} className="cms-hero bg-ink text-paper relative isolate scroll-mt-20 overflow-hidden">
            <div className="cms-hero__glow cms-hero__glow--one" aria-hidden />
            <div className={cn("relative mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:gap-14", home ? "py-14 sm:py-16" : "py-16 sm:py-20")}>
              <div className="cms-hero__content">
                {block.eyebrow && <p className="cms-hero__eyebrow text-brass mb-4 flex items-center gap-3 text-sm"><span className="bg-brass h-px w-8" aria-hidden /> {block.eyebrow}</p>}
                <Heading className="cms-hero__title text-[2.4rem] leading-[1.04] tracking-[-0.035em] text-balance sm:text-6xl"><Highlight text={block.title} /></Heading>
                {block.text && <RichText source={block.text} className="cms-hero__text text-paper/80 mt-6 max-w-xl text-base leading-8 sm:text-lg" />}
                {actions}
              </div>
              {(heroImages.length > 0 || heroVideo) && (
                <div className={cn("relative isolate aspect-[4/3] overflow-hidden rounded-2xl ring-1 ring-white/10 shadow-[0_30px_80px_rgba(0,0,0,0.45)]", block.variant === "reverse" && "lg:order-first")}>
                  <HeroMedia images={heroImages} video={heroVideo} autoplay={block.autoplay} interval={block.interval} priority={first} dim={false} />
                </div>
              )}
            </div>
          </section>
        );
      }
      // overlay / centered / bottom (text anchored low) / boxed (inset rounded panel) / glass (text on a frosted card).
      const glass = block.variant === "glass";
      const inner = (
        <>
          {block.eyebrow && <p className="cms-hero__eyebrow text-brass mb-4 flex items-center gap-3 text-sm"><span className="bg-brass h-px w-8" aria-hidden /> {block.eyebrow}{centered && <span className="bg-brass h-px w-8" aria-hidden />}</p>}
          {first ? <h1 className="cms-hero__title max-w-3xl text-[2.7rem] leading-[1.02] tracking-[-0.04em] sm:text-7xl"><Highlight text={block.title} /></h1> : <h2 className="cms-hero__title max-w-3xl text-[2.4rem] leading-[1.04] tracking-[-0.035em] sm:text-6xl"><Highlight text={block.title} /></h2>}
          {block.text && <RichText source={block.text} className="cms-hero__text text-paper/80 mt-6 max-w-2xl text-base leading-8 sm:text-lg" />}
          {actions}
        </>
      );
      if (block.variant === "bottom" || block.variant === "boxed" || glass) {
        const boxed = block.variant === "boxed";
        return (
          <div className={cn(boxed && "px-3 pt-3 sm:px-6 sm:pt-6")}>
            <section id={anchor} className={cn("cms-hero bg-ink relative isolate scroll-mt-20 overflow-hidden", boxed && "mx-auto max-w-[88rem] rounded-3xl", home ? "min-h-[29rem] sm:min-h-[34rem] lg:min-h-[37rem]" : "min-h-[34rem] sm:min-h-[40rem]")}>
              <HeroMedia images={heroImages} video={heroVideo} autoplay={block.autoplay} interval={block.interval} priority={first} />
              <div className="cms-hero__shade absolute inset-0 -z-10" style={{ opacity: (block.overlay_opacity ?? 100) / 100 }} aria-hidden />
              <div className="cms-hero__glow cms-hero__glow--one" aria-hidden />
              <div className={cn("cms-hero__content text-paper relative mx-auto flex max-w-7xl flex-col px-4 sm:px-6", block.variant === "bottom" ? "justify-end pb-14 sm:pb-20" : "justify-center py-16 sm:py-20", home ? "min-h-[29rem] sm:min-h-[34rem] lg:min-h-[37rem]" : "min-h-[34rem] sm:min-h-[40rem]")}>
                {glass ? <div className="max-w-3xl rounded-3xl border border-white/15 bg-black/35 p-7 shadow-[0_30px_80px_rgba(0,0,0,0.35)] backdrop-blur-md sm:p-10">{inner}</div> : inner}
              </div>
              {block.variant === "bottom" && <span className="via-brass/60 absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent to-transparent" aria-hidden />}
            </section>
          </div>
        );
      }
      return (
        <section id={anchor} className={cn("cms-hero bg-ink relative isolate scroll-mt-20 overflow-hidden", home ? "min-h-[29rem] sm:min-h-[34rem] lg:min-h-[37rem]" : "min-h-[34rem] sm:min-h-[40rem]")}>
          <HeroMedia images={heroImages} video={heroVideo} autoplay={block.autoplay} interval={block.interval} priority={first} />
          <div className="cms-hero__shade absolute inset-0 -z-10" style={{ opacity: (block.overlay_opacity ?? 100) / 100 }} aria-hidden />
          <div className="cms-hero__glow cms-hero__glow--one" aria-hidden />
          <div className="cms-hero__glow cms-hero__glow--two" aria-hidden />
          <div className={cn("cms-hero__content text-paper relative mx-auto flex max-w-7xl flex-col justify-center px-4 sm:px-6", centered && "items-center text-center", home ? "min-h-[29rem] py-16 sm:min-h-[34rem] sm:py-20 lg:min-h-[37rem]" : "min-h-[34rem] py-20 sm:min-h-[40rem] sm:py-28")}>
            {inner}
          </div>
          <span className="cms-hero__signature" aria-hidden>ESIL-LOCATION</span>
        </section>
      );
    }

    case "text": {
      const pad = home ? "py-14 sm:py-16 lg:py-20" : "py-16 sm:py-20";
      const content = (center = false) => (
        <>
          {block.eyebrow && <Eyebrow className={cn(center && "justify-center")}>{block.eyebrow}</Eyebrow>}
          {block.title && <h2 id={titleId} className="text-3xl tracking-[-0.03em] text-balance sm:text-4xl">{block.title}</h2>}
          {block.body && <RichText source={block.body} className={cn("text-muted-foreground mt-6 max-w-prose", center && "mx-auto")} />}
          {block.cta_label && block.cta_href && <Button asChild size="lg" className="mt-8"><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button>}
        </>
      );
      if (block.variant === "centered" || block.variant === "image-top") {
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className={cn("mx-auto max-w-4xl scroll-mt-20 px-4 text-center sm:px-6", pad)}>
            {block.image && <div className="cms-reveal cms-unveil relative mb-10 aspect-[16/9] overflow-hidden rounded-2xl shadow-[0_24px_60px_rgba(27,24,18,0.14)]"><Picture image={block.image} sizes="(min-width: 1024px) 56rem, 100vw" /></div>}
            <div className="cms-reveal">{content(true)}</div>
          </section>
        );
      }
      if (block.variant === "highlight") {
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className={cn("mx-auto max-w-7xl scroll-mt-20 px-4 sm:px-6", pad)}>
            <div className={cn("bg-linen border-brass rounded-2xl border-l-4 p-7 sm:p-12", block.image && "grid items-center gap-10 lg:grid-cols-2 lg:gap-14")}>
              {block.image && <div className={cn("cms-reveal relative aspect-[4/3] overflow-hidden rounded-xl", block.image_side === "right" && "lg:order-2")}><Picture image={block.image} sizes="(min-width: 1024px) 40vw, 100vw" /></div>}
              <div className="cms-reveal">{content()}</div>
            </div>
          </section>
        );
      }
      const imageRight = block.variant === "image-right" || (block.variant === "classic" && block.image_side === "right");
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className={cn("mx-auto max-w-7xl scroll-mt-20 px-4 sm:px-6", pad, block.image && "grid items-center gap-12 lg:grid-cols-2 lg:gap-16")}>
          {block.image && <FramedPicture image={block.image} right={imageRight} />}
          <div className={cn("cms-reveal", !block.image && "mx-auto max-w-3xl")}>{content()}</div>
        </section>
      );
    }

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

    case "image": {
      const caption = block.caption && <figcaption className="text-muted-foreground mt-4 flex items-center justify-center gap-3 px-4 text-sm"><span className="bg-brass h-px w-6" aria-hidden />{block.caption}<span className="bg-brass h-px w-6" aria-hidden /></figcaption>;
      if (block.variant === "polaroid") {
        return (
          <figure id={anchor} className="cms-reveal mx-auto max-w-3xl scroll-mt-20 px-4 py-14 sm:px-6">
            <div className="-rotate-1 bg-white p-3 pb-5 shadow-[0_24px_60px_rgba(27,24,18,0.16)] transition-[rotate] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] sm:p-4 sm:pb-6 [@media(hover:hover)]:hover:rotate-0">
              <div className="relative aspect-[4/3] overflow-hidden"><Picture image={block.image} sizes="(min-width: 768px) 48rem, 100vw" priority={first} /></div>
              {block.caption && <figcaption className="text-muted-foreground mt-4 text-center font-serif">{block.caption}</figcaption>}
            </div>
          </figure>
        );
      }
      if (block.variant === "dark") {
        return (
          <figure id={anchor} className="bg-ink text-paper scroll-mt-20 py-14 sm:py-20">
            <div className="cms-reveal mx-auto max-w-6xl px-4 sm:px-6">
              <div className="cms-unveil relative aspect-[16/9] overflow-hidden rounded-2xl ring-1 ring-white/10 shadow-[0_30px_80px_rgba(0,0,0,0.45)]"><Picture image={block.image} sizes="(min-width: 1024px) 72rem, 100vw" priority={first} /></div>
              {block.caption && <figcaption className="text-paper/70 mt-5 flex items-center justify-center gap-3 text-sm"><span className="bg-brass h-px w-6" aria-hidden />{block.caption}<span className="bg-brass h-px w-6" aria-hidden /></figcaption>}
            </div>
          </figure>
        );
      }
      if (block.variant === "wide") {
        return (
          <figure id={anchor} className="cms-reveal mx-auto max-w-7xl scroll-mt-20 px-4 py-12 sm:px-6">
            <div className="cms-unveil relative aspect-[16/9] overflow-hidden rounded-2xl sm:aspect-[21/9]"><Picture image={block.image} sizes="(min-width: 1280px) 80rem, 100vw" priority={first} /></div>
            {caption}
          </figure>
        );
      }
      if (block.variant === "overlay") {
        return (
          <figure id={anchor} className="cms-reveal group mx-auto max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6">
            <div className="cms-unveil relative aspect-[16/9] overflow-hidden rounded-2xl">
              <Picture image={block.image} sizes="(min-width: 1024px) 72rem, 100vw" priority={first} className="transition-transform duration-700 ease-out [@media(hover:hover)]:group-hover:scale-[1.03]" />
              {block.caption && <><span className="from-ink/80 absolute inset-0 bg-gradient-to-t via-transparent to-transparent" aria-hidden /><figcaption className="text-paper absolute inset-x-0 bottom-0 flex items-center gap-3 p-5 text-base font-medium sm:p-8 sm:text-lg"><span className="bg-brass h-px w-8 shrink-0" aria-hidden />{block.caption}</figcaption></>}
            </div>
          </figure>
        );
      }
      if (block.variant === "portrait") {
        // Narrow upright frame with a gold block offset behind it.
        return (
          <figure id={anchor} className="cms-reveal mx-auto max-w-md scroll-mt-20 px-4 py-14 sm:px-6">
            <div className="relative">
              <span className="bg-brass/25 absolute inset-0 translate-x-5 translate-y-5 rounded-2xl" aria-hidden />
              <div className="cms-unveil relative aspect-[4/5] overflow-hidden rounded-2xl shadow-[0_24px_60px_rgba(27,24,18,0.14)]"><Picture image={block.image} sizes="28rem" priority={first} /></div>
            </div>
            <div className="mt-6">{caption}</div>
          </figure>
        );
      }
      if (block.variant === "full") {
        return (
          <figure id={anchor} className="cms-reveal scroll-mt-20 py-12">
            <div className="relative aspect-[16/9] w-full overflow-hidden sm:aspect-[21/9]"><Picture image={block.image} sizes="100vw" priority={first} /></div>
            {caption}
          </figure>
        );
      }
      if (block.variant === "framed") {
        return (
          <figure id={anchor} className="cms-reveal mx-auto max-w-5xl scroll-mt-20 px-4 py-14 sm:px-6">
            <div className="relative">
              <span className="border-brass/40 absolute inset-0 hidden translate-x-4 translate-y-4 rounded-2xl border sm:block" aria-hidden />
              <div className="cms-unveil relative aspect-[16/9] overflow-hidden rounded-2xl shadow-[0_24px_60px_rgba(27,24,18,0.14)]"><Picture image={block.image} sizes="(min-width: 1024px) 64rem, 100vw" priority={first} /></div>
            </div>
            <div className="mt-4">{caption}</div>
          </figure>
        );
      }
      return (
        <figure id={anchor} className="cms-reveal mx-auto max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6">
          <div className="cms-unveil relative aspect-[16/9] overflow-hidden rounded-2xl shadow-[0_24px_60px_rgba(27,24,18,0.12)]"><Picture image={block.image} sizes="(min-width: 1024px) 72rem, 100vw" priority={first} /></div>
          {caption}
        </figure>
      );
    }

    case "slider":
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHead id={titleId} title={block.title} />
            <CmsSlider slides={block.slides} autoplay={block.autoplay} interval={block.interval} variant={block.variant} />
          </div>
        </section>
      );

    case "gallery": {
      const labelledBy = block.title ? titleId : undefined;
      const zoom = "transition-transform duration-500 ease-out [@media(hover:hover)]:group-hover:scale-[1.04]";
      if (block.variant === "masonry") {
        // Columns of mixed portrait / landscape / square frames.
        const ratios = ["aspect-[3/4]", "aspect-[4/3]", "aspect-square"];
        return (
          <section id={anchor} aria-labelledby={labelledBy} className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6">
            <SectionHead id={titleId} title={block.title} />
            <ul className="columns-2 gap-3 sm:gap-4 lg:columns-3">
              {block.images.map((img, i) => <li key={i} className={cn("cms-reveal group bg-linen relative mb-3 break-inside-avoid overflow-hidden rounded-2xl sm:mb-4", ratios[i % 3])}><Picture image={img} sizes="(min-width: 1024px) 33vw, 50vw" className={zoom} /></li>)}
            </ul>
          </section>
        );
      }
      if (block.variant === "polaroid") {
        // Prints laid on a table at slight angles; the hovered one straightens and lifts.
        const tilts = ["-rotate-2", "rotate-1", "-rotate-1", "rotate-2"];
        return (
          <section id={anchor} aria-labelledby={labelledBy} className="bg-linen scroll-mt-20 py-16 sm:py-20">
            <div className="mx-auto max-w-7xl px-4 sm:px-6">
              <SectionHead id={titleId} title={block.title} center />
              <ul className="cms-stagger grid grid-cols-2 gap-5 sm:gap-8 lg:grid-cols-4">
                {block.images.map((img, i) => (
                  <li key={i}>
                    <figure className={cn("bg-white p-3 pb-4 shadow-[0_14px_34px_rgba(27,24,18,0.12)] transition-[rotate,translate,box-shadow] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] [@media(hover:hover)]:hover:-translate-y-1.5 [@media(hover:hover)]:hover:rotate-0 [@media(hover:hover)]:hover:shadow-[0_24px_50px_rgba(27,24,18,0.18)]", tilts[i % 4])}>
                      <div className="bg-linen relative aspect-square overflow-hidden"><Picture image={img} sizes="(min-width: 1024px) 25vw, 50vw" /></div>
                      {img.alt && <figcaption className="text-muted-foreground mt-3 line-clamp-1 text-center font-serif text-sm">{img.alt}</figcaption>}
                    </figure>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        );
      }
      if (block.variant === "duo") {
        return (
          <section id={anchor} aria-labelledby={labelledBy} className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6">
            <SectionHead id={titleId} title={block.title} />
            <ul className="cms-stagger grid gap-4 sm:grid-cols-2 sm:gap-6">
              {block.images.map((img, i) => <li key={i} className="cms-unveil group bg-linen relative aspect-[4/3] overflow-hidden rounded-2xl"><Picture image={img} sizes="(min-width: 640px) 50vw, 100vw" className={zoom} /></li>)}
            </ul>
          </section>
        );
      }
      if (block.variant === "spotlight") {
        const [lead, ...rest] = block.images;
        return (
          <section id={anchor} aria-labelledby={labelledBy} className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6">
            <SectionHead id={titleId} title={block.title} />
            <div className="cms-reveal cms-unveil bg-linen relative aspect-[16/9] overflow-hidden rounded-2xl sm:aspect-[21/9]"><Picture image={lead} sizes="(min-width: 1280px) 80rem, 100vw" /></div>
            {rest.length > 0 && (
              <ul className="cms-stagger mt-3 grid grid-cols-2 gap-3 sm:mt-4 sm:grid-cols-4 sm:gap-4">
                {rest.map((img, i) => <li key={i} className="group bg-linen relative aspect-[4/3] overflow-hidden rounded-xl"><Picture image={img} sizes="(min-width: 640px) 25vw, 50vw" className={zoom} /></li>)}
              </ul>
            )}
          </section>
        );
      }
      if (block.variant === "film") {
        // Dark film strip: photos stay muted until hovered or focused.
        return (
          <section id={anchor} aria-labelledby={labelledBy} className="bg-ink text-paper scroll-mt-20 py-16">
            <div className="mx-auto max-w-7xl px-4 sm:px-6">
              {block.title && <h2 id={titleId} className="cms-reveal mb-10 text-3xl tracking-[-0.03em] text-balance sm:text-4xl">{block.title}</h2>}
            </div>
            <ul className="cms-reveal flex snap-x snap-mandatory gap-3 overflow-x-auto border-y-8 border-dashed border-white/10 px-4 py-3 sm:px-6">
              {block.images.map((img, i) => <li key={i} className="group relative aspect-[3/2] w-[min(75vw,22rem)] shrink-0 snap-start overflow-hidden rounded-md"><Picture image={img} sizes="22rem" className="opacity-70 saturate-[0.4] transition-[opacity,filter,scale] duration-500 [@media(hover:hover)]:group-hover:scale-[1.04] [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-hover:saturate-100 [@media(hover:none)]:opacity-100 [@media(hover:none)]:saturate-100" /></li>)}
            </ul>
          </section>
        );
      }
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6">
          <SectionHead id={titleId} title={block.title} />
          {/* Bento: from three photos on, the first one spans a 2×2 tile. Grid: even squares. Strip: horizontal scroll. */}
          <ul className={cn(block.variant === "strip" ? "cms-reveal flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4" : "cms-stagger grid grid-cols-2 gap-3 sm:gap-4", block.variant === "grid" ? "sm:grid-cols-3 lg:grid-cols-4" : block.variant !== "strip" && "lg:grid-cols-4")}>
            {block.images.map((img, i) => {
              const feature = (block.variant ?? "bento") === "bento" && i === 0 && block.images.length >= 3;
              const strip = block.variant === "strip";
              return (
                <li key={i} className={cn("group bg-linen relative overflow-hidden rounded-2xl", strip ? "aspect-[4/3] w-[min(80vw,24rem)] shrink-0 snap-start" : "cms-reveal aspect-square", feature && "col-span-2 row-span-2")}>
                  <Picture image={img} sizes={strip ? "24rem" : feature ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 25vw, 50vw"} className="transition-transform duration-500 ease-out [@media(hover:hover)]:group-hover:scale-[1.04]" />
                </li>
              );
            })}
          </ul>
        </section>
      );
    }

    case "cta": {
      const ctaLink = block.cta_label && block.cta_href;
      if (block.variant === "card") {
        // Floating dark card inside the page width, with the animated aurora behind the text.
        return (
          <section id={anchor} aria-labelledby={titleId} className="mx-auto max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6 sm:py-16">
            <div className="cms-reveal cms-cta bg-ink text-paper relative isolate overflow-hidden rounded-3xl px-6 py-14 text-center shadow-[0_30px_80px_rgba(27,24,18,0.25)] sm:px-14 sm:py-20">
              <div className="cms-anim__aurora" aria-hidden><span /><span /><span /></div>
              <h2 id={titleId} className="mx-auto max-w-3xl text-3xl tracking-[-0.03em] text-balance sm:text-5xl">{block.title}</h2>
              {block.text && <RichText source={block.text} className="text-paper/75 mx-auto mt-5 max-w-2xl text-lg leading-8 text-pretty" />}
              {ctaLink && <Button asChild size="lg" className="mt-9"><Link className="cms-anim__cta" href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button>}
            </div>
          </section>
        );
      }
      if (block.variant === "gold") {
        return (
          <section id={anchor} aria-labelledby={titleId} className="bg-brass text-ink relative scroll-mt-20 overflow-hidden py-14 sm:py-16">
            <span className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-white/20 blur-3xl" aria-hidden />
            <div className="cms-reveal relative mx-auto max-w-3xl px-4 text-center sm:px-6">
              <h2 id={titleId} className="text-3xl tracking-[-0.03em] text-balance sm:text-5xl">{block.title}</h2>
              {block.text && <RichText source={block.text} className="text-ink/75 mx-auto mt-5 max-w-2xl text-lg leading-8 text-pretty" />}
              {ctaLink && <Button asChild size="lg" className="bg-ink text-paper hover:bg-ink/90 mt-9"><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button>}
            </div>
          </section>
        );
      }
      if (block.variant === "split") {
        return (
          <section id={anchor} aria-labelledby={titleId} className="bg-linen scroll-mt-20 py-16 sm:py-20">
            <div className="cms-reveal mx-auto grid max-w-7xl items-end gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16">
              <h2 id={titleId} className="text-4xl leading-[1.05] tracking-[-0.04em] text-balance sm:text-6xl">{block.title}</h2>
              <div className="border-brass lg:border-l lg:pl-10">
                {block.text && <RichText source={block.text} className="text-muted-foreground text-lg leading-8 text-pretty" />}
                {ctaLink && <Button asChild size="lg" className="mt-7"><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button>}
              </div>
            </div>
          </section>
        );
      }
      if (block.variant === "outline") {
        // Gold corner brackets frame the call to action.
        const corner = "border-brass absolute size-6";
        return (
          <section id={anchor} aria-labelledby={titleId} className="mx-auto max-w-4xl scroll-mt-20 px-4 py-14 sm:px-6 sm:py-16">
            <div className="cms-reveal relative px-6 py-12 text-center sm:px-12">
              <span className={cn(corner, "top-0 left-0 border-t-2 border-l-2")} aria-hidden />
              <span className={cn(corner, "top-0 right-0 border-t-2 border-r-2")} aria-hidden />
              <span className={cn(corner, "bottom-0 left-0 border-b-2 border-l-2")} aria-hidden />
              <span className={cn(corner, "right-0 bottom-0 border-r-2 border-b-2")} aria-hidden />
              <h2 id={titleId} className="text-3xl tracking-[-0.03em] text-balance sm:text-4xl">{block.title}</h2>
              {block.text && <RichText source={block.text} className="text-muted-foreground mx-auto mt-4 max-w-2xl leading-7 text-pretty" />}
              {ctaLink && <Button asChild size="lg" variant="outline" className="mt-8"><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button>}
            </div>
          </section>
        );
      }
      if (block.variant === "minimal") {
        return (
          <section id={anchor} aria-labelledby={titleId} className="cms-reveal mx-auto max-w-3xl scroll-mt-20 px-4 py-14 text-center sm:px-6">
            <h2 id={titleId} className="text-2xl tracking-[-0.03em] text-balance sm:text-3xl">{block.title}</h2>
            {block.text && <RichText source={block.text} className="text-muted-foreground mt-3 leading-7 text-pretty" />}
            {/* Text link whose gold underline grows from the left on hover. */}
            {ctaLink && <Link href={block.cta_href} className="group text-brass-deep relative mt-6 inline-flex min-h-11 items-center gap-1.5 font-semibold">{block.cta_label}<ArrowRight className="size-4 transition-transform duration-200 [@media(hover:hover)]:group-hover:translate-x-1" aria-hidden /><span className="bg-brass absolute inset-x-0 bottom-1.5 h-px origin-left scale-x-30 transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] group-focus-visible:scale-x-100 [@media(hover:hover)]:group-hover:scale-x-100" aria-hidden /></Link>}
          </section>
        );
      }
      if (block.variant === "band") {
        return (
          <section id={anchor} aria-labelledby={titleId} className="bg-ink text-paper relative scroll-mt-20 py-10 sm:py-12">
            <span className="via-brass/50 absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent to-transparent" aria-hidden />
            <div className="cms-reveal mx-auto flex max-w-7xl flex-col gap-6 px-4 sm:px-6 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                <h2 id={titleId} className="text-2xl tracking-[-0.03em] text-balance sm:text-3xl">{block.title}</h2>
                {block.text && <RichText source={block.text} className="text-paper/70 mt-2 max-w-2xl leading-7 text-pretty" />}
              </div>
              {block.cta_label && block.cta_href && <Button asChild size="lg" className="w-fit shrink-0"><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button>}
            </div>
          </section>
        );
      }
      if (block.variant === "light") {
        return (
          <section id={anchor} aria-labelledby={titleId} className={cn("bg-linen border-brass/20 scroll-mt-20 border-y", home ? "py-14 sm:py-16" : "py-16 sm:py-20")}>
            <div className="cms-reveal mx-auto max-w-3xl px-4 text-center sm:px-6">
              <span className="bg-brass mx-auto mb-6 block h-px w-12" aria-hidden />
              <h2 id={titleId} className="text-3xl tracking-[-0.03em] text-balance sm:text-5xl">{block.title}</h2>
              {block.text && <RichText source={block.text} className="text-muted-foreground mx-auto mt-5 max-w-2xl text-lg leading-8 text-pretty" />}
              {block.cta_label && block.cta_href && <Button asChild size="lg" className="mt-9"><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button>}
            </div>
          </section>
        );
      }
      return (
        <section id={anchor} aria-labelledby={titleId} className={cn("cms-cta bg-ink text-paper relative isolate scroll-mt-20 overflow-hidden", home ? "py-14 sm:py-16" : "py-16 sm:py-20")}>
          <div className="cms-anim__aurora" aria-hidden><span /><span /><span /></div>
          <span className="via-brass/50 absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent to-transparent" aria-hidden />
          <div className="cms-reveal mx-auto max-w-3xl px-4 text-center sm:px-6">
            <h2 id={titleId} className="text-3xl tracking-[-0.03em] text-balance sm:text-5xl">{block.title}</h2>
            {block.text && <RichText source={block.text} className="text-paper/75 mx-auto mt-5 max-w-2xl text-lg leading-8 text-pretty" />}
            {block.cta_label && block.cta_href && <Button asChild size="lg" className="mt-9"><Link className="cms-anim__cta" href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button>}
          </div>
        </section>
      );
    }

    case "faq": {
      const items = await getFaq(block.theme || undefined);
      if (!items.length) return null;
      if (block.variant === "cards") {
        // Every answer visible at once: suits short FAQs.
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="bg-linen scroll-mt-20 py-16 sm:py-20">
            <div className="mx-auto max-w-7xl px-4 sm:px-6">
              <SectionHead id={titleId} title={block.title} />
              <ul className="cms-stagger grid gap-5 md:grid-cols-2">
                {items.map((q) => (
                  <li key={q.id} className="surface-panel cms-lift h-full p-6">
                    <h3 className="flex items-start gap-3 font-sans text-base font-semibold"><span className="bg-ink text-brass grid size-7 shrink-0 place-items-center rounded-full text-sm" aria-hidden>?</span>{q.question}</h3>
                    <RichText source={q.answer} className="text-muted-foreground mt-3 pl-10 text-sm" />
                  </li>
                ))}
              </ul>
            </div>
          </section>
        );
      }
      if (block.variant === "columns") {
        const half = Math.ceil(items.length / 2);
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6">
            <SectionHead id={titleId} title={block.title} center />
            <div className="cms-reveal grid items-start gap-5 lg:grid-cols-2">
              <FaqList items={items.slice(0, half)} />
              {items.length > half && <FaqList items={items.slice(half)} />}
            </div>
          </section>
        );
      }
      if (block.variant === "dark") {
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="cms-cta bg-ink text-paper scroll-mt-20 py-16 sm:py-20">
            <div className="mx-auto max-w-3xl px-4 sm:px-6">
              {block.title && <h2 id={titleId} className="cms-reveal mb-10 text-center text-3xl tracking-[-0.03em] text-balance sm:text-4xl">{block.title}</h2>}
              <div className="cms-reveal"><FaqList items={items} variant="dark" /></div>
            </div>
          </section>
        );
      }
      if (block.variant === "boxed" || block.variant === "numbered") {
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="mx-auto max-w-3xl scroll-mt-20 px-4 py-16 sm:px-6">
            <SectionHead id={titleId} title={block.title} center />
            <div className="cms-reveal"><FaqList items={items} variant={block.variant} /></div>
          </section>
        );
      }
      if (block.variant === "split") {
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="mx-auto grid max-w-7xl scroll-mt-20 gap-6 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_2fr] lg:gap-16">
            {/* The title stays in view while the visitor reads the questions. */}
            <div className="lg:sticky lg:top-24 lg:self-start"><SectionHead id={titleId} title={block.title} /></div>
            <FaqList items={items} />
          </section>
        );
      }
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
          <ProductList products={products} variant={block.variant} />
        </section>
      );
    }

    case "productShowcase": {
      const product = block.product_id ? (await getProductsByIds([block.product_id]))[0] : undefined;
      if (!product) return null;
      return <ProductShowcase block={block} product={product} anchor={anchor} titleId={titleId} />;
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
            ) : block.variant in PRODUCT_GRIDS || block.variant === "dark" ? (
              <ProductList products={products} variant={block.variant} />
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
      const href = (c: (typeof categories)[number]) => `/catalogue?categorie=${c.slug}`;
      if (block.variant === "list") {
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="mx-auto max-w-5xl scroll-mt-20 px-4 py-16 sm:px-6">
            {head}
            <ol className="cms-stagger border-border/70 border-t">
              {categories.map((c, i) => (
                <li key={c.id} className="border-border/70 border-b">
                  <Link href={href(c)} className="group hover:bg-linen/70 flex items-center gap-4 px-2 py-5 transition-colors duration-200 sm:gap-6 sm:px-4">
                    <span className="text-brass-deep w-8 shrink-0 text-sm font-semibold tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                    <span className="min-w-0 flex-1 transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] [@media(hover:hover)]:group-hover:translate-x-1.5">
                      <span className="group-hover:text-brass-deep block text-xl font-semibold tracking-[-0.01em] transition-colors sm:text-2xl">{c.name}</span>
                      {c.description && <span className="text-muted-foreground mt-1 line-clamp-1 block text-sm">{c.description}</span>}
                    </span>
                    <span className="bg-linen relative hidden aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-lg sm:block">
                      {c.image_url ? <Image src={c.image_url} alt="" fill sizes="6rem" className="object-cover transition-transform duration-500 ease-out [@media(hover:hover)]:group-hover:scale-110" /> : <CategoryIcon slug={c.slug} className="text-brass-deep absolute inset-0 m-auto size-7" />}
                    </span>
                    <ArrowRight className="text-brass-deep size-5 shrink-0 transition-transform duration-200 [@media(hover:hover)]:group-hover:translate-x-1" aria-hidden />
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        );
      }
      if (block.variant === "circles") {
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6">
            {head}
            <ul className="cms-stagger flex flex-wrap justify-center gap-x-6 gap-y-8 sm:gap-x-10">
              {categories.map((c) => (
                <li key={c.id} className="w-28 sm:w-36">
                  <Link href={href(c)} className="group flex flex-col items-center gap-3 text-center transition-transform duration-150 ease-out active:scale-[0.97]">
                    <span className="bg-linen ring-border relative block aspect-square w-full overflow-hidden rounded-full ring-1 ring-offset-4 transition-[box-shadow] duration-300 group-focus-visible:ring-2 group-focus-visible:ring-[var(--brass)] [@media(hover:hover)]:group-hover:ring-2 [@media(hover:hover)]:group-hover:ring-[var(--brass)]">
                      {c.image_url ? <Image src={c.image_url} alt="" fill sizes="9rem" className="object-cover transition-transform duration-500 ease-out [@media(hover:hover)]:group-hover:scale-110" /> : <CategoryIcon slug={c.slug} className="text-brass-deep absolute inset-0 m-auto size-10" />}
                    </span>
                    <span className="group-hover:text-brass-deep text-sm font-semibold tracking-[-0.01em] transition-colors sm:text-base">{c.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      }
      if (block.variant === "accordion") {
        // Panels widen on hover/focus; capped at 6 so collapsed panels keep a readable width.
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6">
            {head}
            <ul className="cms-reveal flex flex-col gap-3 lg:h-[28rem] lg:flex-row">
              {categories.slice(0, 6).map((c) => (
                <li key={c.id} className="h-44 transition-[flex-grow] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] sm:h-56 lg:h-auto lg:min-w-0 lg:flex-1 lg:focus-within:grow-[3] [@media(hover:hover)]:lg:hover:grow-[3]">
                  <Link href={href(c)} className="group bg-ink relative block h-full overflow-hidden rounded-2xl">
                    {c.image_url && <Image src={c.image_url} alt="" fill sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover transition-transform duration-700 ease-out [@media(hover:hover)]:group-hover:scale-105" />}
                    <span className="from-ink/90 via-ink/30 absolute inset-0 bg-gradient-to-t to-transparent" aria-hidden />
                    <span className="text-paper absolute inset-x-0 bottom-0 p-4 sm:p-5">
                      <span className="block truncate text-lg font-semibold tracking-[-0.01em] sm:text-xl">{c.name}</span>
                      {c.description && <span className="text-paper/75 mt-1.5 line-clamp-2 block max-w-sm text-sm leading-6 transition-opacity duration-300 lg:group-focus-visible:opacity-100 [@media(hover:hover)]:lg:opacity-0 [@media(hover:hover)]:lg:group-hover:opacity-100">{c.description}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      }
      if (block.variant === "banners") {
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6">
            {head}
            <ul className="space-y-10 sm:space-y-14">
              {categories.map((c, i) => (
                <li key={c.id} className="cms-reveal">
                  <Link href={href(c)} className="group grid items-center gap-6 md:grid-cols-2 md:gap-12">
                    <span className={cn("cms-unveil bg-linen relative block aspect-[16/10] overflow-hidden rounded-2xl", i % 2 === 1 && "md:order-2")}>
                      {c.image_url ? <Image src={c.image_url} alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover transition-transform duration-700 ease-out [@media(hover:hover)]:group-hover:scale-105" /> : <CategoryIcon slug={c.slug} className="text-brass-deep absolute inset-0 m-auto size-14" />}
                    </span>
                    <span className="block">
                      <span className="text-brass-deep text-sm font-semibold tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                      <span className="group-hover:text-brass-deep mt-2 block text-2xl font-semibold tracking-[-0.02em] transition-colors sm:text-3xl">{c.name}</span>
                      {c.description && <span className="text-muted-foreground mt-3 line-clamp-3 block leading-7">{c.description}</span>}
                      <span className="text-brass-deep mt-5 inline-flex items-center gap-1 text-sm font-medium">Voir le matériel <ArrowRight className="size-4 transition-transform duration-200 [@media(hover:hover)]:group-hover:translate-x-1" aria-hidden /></span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      }
      if (block.variant === "pills") {
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="mx-auto max-w-5xl scroll-mt-20 px-4 py-14 sm:px-6">
            {head}
            <ul className="cms-stagger flex flex-wrap justify-center gap-3">
              {categories.map((c) => (
                <li key={c.id}>
                  <Link href={href(c)} className="cms-lift border-border/70 hover:text-brass-deep inline-flex items-center gap-2.5 rounded-full border bg-white py-2.5 pr-5 pl-3 text-sm font-semibold transition-colors">
                    <span className="bg-linen grid size-8 place-items-center rounded-full"><CategoryIcon slug={c.slug} className="cms-icon text-brass-deep size-4" /></span>
                    {c.name}
                  </Link>
                </li>
              ))}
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
      if (ITEM_LAYOUTS.includes(block.variant)) return <ItemsSection variant={block.variant} anchor={anchor} titleId={titleId} title={block.title} items={block.items} />;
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
                    {step.text && <RichText source={step.text} className="text-paper/70 mt-1 text-sm" />}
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
      if (block.variant === "compact") {
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="bg-linen scroll-mt-20 py-16">
            <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
              <SectionHead id={titleId} title={block.title} text={block.text} center />
              <ul className="cms-reveal flex flex-wrap justify-center gap-2">
                {block.areas.map((area, i) => <li key={i} className="border-border bg-card inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm"><MapPin className="text-brass-deep size-4 shrink-0" aria-hidden /><span className="font-medium">{area.city}</span>{area.department && <span className="text-muted-foreground">· {area.department}</span>}</li>)}
              </ul>
              {block.conditions && <RichText source={block.conditions} className="text-muted-foreground mx-auto mt-8 max-w-2xl text-sm leading-6" />}
              {block.cta_label && block.cta_href && <Button asChild size="lg" className="mt-8"><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button>}
            </div>
          </section>
        );
      }
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="bg-linen scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHead id={titleId} title={block.title} text={block.text} />
            <div className="cms-reveal grid items-stretch gap-5 lg:grid-cols-[1.05fr_0.95fr]">
              <div className={cn("surface-panel relative min-h-72 overflow-hidden", !block.map && "aspect-[4/3] lg:aspect-auto lg:min-h-96")}>
                {block.map ? <><Picture image={block.map} sizes="(min-width: 1024px) 50vw, 100vw" /><span className="absolute inset-0 bg-gradient-to-t from-ink/55 via-transparent to-transparent" aria-hidden /></> : (
                  <DeliveryMap points={await deliveryPoints(block.areas)} radius={kmToUnits(block.radius_km ?? 0)} zoom={block.map_zoom ?? "auto"} />
                )}
                {block.map_caption && <p className={cn("absolute inset-x-0 bottom-0 p-5 text-sm font-medium", block.map ? "text-white" : "from-linen bg-gradient-to-t to-transparent pt-10")}>{block.map_caption}</p>}
                {!block.map && block.radius_km > 0 && <p className="bg-ink/85 text-paper absolute top-4 left-4 rounded-full px-3 py-1.5 text-xs font-semibold backdrop-blur">Livraison dans un rayon de {block.radius_km} km</p>}
              </div>
              <div className="surface-panel flex flex-col p-6 sm:p-8">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-linen text-brass-deep"><Truck className="size-5" aria-hidden /></span>
                  <h3 className="text-xl">Nos secteurs de livraison</h3>
                </div>
                <ul className="mt-6 grid gap-2 sm:grid-cols-2">
                  {block.areas.map((area, i) => <li key={i} className="flex min-w-0 items-start gap-3 rounded-xl bg-muted/70 p-3"><MapPin className="mt-0.5 size-4 shrink-0 text-brass-deep" aria-hidden /><span className="min-w-0 text-sm"><strong className="block">{area.city}</strong>{area.department && <span className="text-muted-foreground">{area.department}</span>}</span></li>)}
                </ul>
                {block.conditions && <RichText source={block.conditions} className="text-muted-foreground mt-5 border-t border-border pt-4 text-sm leading-6" />}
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
            <div className={cn(
              "items-stretch gap-5",
              block.variant === "carousel" ? "cms-reveal flex snap-x snap-mandatory overflow-x-auto pb-4" : "cms-stagger grid",
              block.variant === "rows" || block.variant === "carousel" ? "" : block.variant === "duo" ? "md:grid-cols-2" : "md:grid-cols-2 lg:grid-cols-3",
              (block.variant === "featured" || block.variant === "first") && "lg:items-center",
            )}>
              {prepared.map((item, i) => {
                const rows = block.variant === "rows";
                const dark = block.variant === "dark";
                // "featured": the middle formula (or the first of two) is dark, taller and labelled; "first": the first one is.
                const recommended = (block.variant === "featured" && i === Math.floor((prepared.length - 1) / 2)) || (block.variant === "first" && i === 0);
                const hl = recommended || dark;
                const muted = hl ? "text-paper/70" : "text-muted-foreground";
                return (
                  <article key={i} className={cn(
                    "flex h-full flex-col overflow-hidden",
                    block.variant !== "carousel" && "cms-reveal",
                    recommended ? "bg-ink text-paper relative rounded-2xl shadow-[0_30px_70px_rgba(27,24,18,0.25)] ring-1 ring-brass/40 lg:py-4"
                      : dark ? "cms-cta bg-ink text-paper cms-lift rounded-2xl ring-1 ring-white/10 hover:ring-brass/40"
                      : block.variant === "outline" ? "cms-lift border-brass/40 rounded-2xl border bg-transparent"
                      : "surface-panel cms-lift",
                    rows && "lg:grid lg:grid-cols-[1fr_1.3fr]",
                    block.variant === "carousel" && "w-[min(85vw,24rem)] shrink-0 snap-start",
                  )}>
                    <div className={cn("p-6 pb-5", rows && "lg:pb-6")}>
                      {recommended && <p className="bg-brass text-ink mb-4 inline-flex rounded-full px-3 py-1 text-xs font-semibold tracking-[0.12em] uppercase">Recommandée</p>}
                      <div className="flex items-start gap-3">
                        <span className={cn("cms-icon grid size-11 shrink-0 place-items-center rounded-xl text-brass", hl ? "bg-brass/10" : "bg-ink")}><PackageCheck className="size-5" aria-hidden /></span>
                        <div className="min-w-0"><p className={cn("eyebrow mb-1", hl && "text-brass")}>Formule {String(i + 1).padStart(2, "0")}</p><h3 className="text-xl">{item.name}</h3></div>
                      </div>
                      {item.description && <RichText source={item.description} className={cn("mt-4 text-sm leading-6", muted)} />}
                      {item.indicative_price && <p className={cn("mt-5 inline-flex rounded-full px-3 py-1.5 text-sm font-semibold", hl ? "bg-brass/15 text-brass" : "bg-linen text-brass-deep")}>{item.indicative_price}</p>}
                    </div>
                    <div className={cn("mx-6 border-t", hl ? "border-white/10" : "border-border", rows && "lg:hidden")} />
                    <div className={cn("flex flex-1 flex-col p-6 pt-5", rows && "lg:border-l lg:border-border lg:pt-6")}>
                      <p className={cn("eyebrow mb-3", hl && "text-brass")}>Matériel inclus</p>
                      {item.products.length > 0 ? <ul className="space-y-3">{item.products.map((product) => <li key={product.id} className="flex items-start justify-between gap-3 text-sm"><Link href={"/produits/" + product.slug} className={cn("font-medium transition-colors hover:underline hover:underline-offset-4", hl ? "hover:text-brass" : "hover:text-brass-deep")}>{product.name}</Link><span className={cn("shrink-0 text-sm tabular-nums", muted)}>{(product.daily_price_cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" })} / jour</span></li>)}</ul> : <p className={cn("text-sm leading-6", muted)}>La sélection de matériel sera précisée avec notre équipe.</p>}
                      {block.cta_label && block.cta_href && <Button asChild className={cn("mt-7 w-full rounded-full", rows && "lg:w-fit")}><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button>}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      );
    }

    case "advantages":
      if (ITEM_LAYOUTS.includes(block.variant)) return <ItemsSection variant={block.variant} anchor={anchor} titleId={titleId} title={block.title} items={block.items} />;
      if (block.variant === "dark") {
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="cms-cta bg-ink text-paper scroll-mt-20 py-16 sm:py-20">
            <div className="mx-auto max-w-7xl px-4 sm:px-6">
              {block.title && <SectionHead id={titleId} title={block.title} center />}
              <ul className="cms-stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {block.items.map(({ icon, title, text }, i) => { const Icon = ICONS[icon]; return <li key={i} className="cms-reveal h-full rounded-2xl border border-white/10 bg-white/[0.04] p-6 transition-colors duration-200 [@media(hover:hover)]:hover:border-brass/40"><span className="bg-brass/10 text-brass grid size-11 place-items-center rounded-xl"><Icon className="size-5" aria-hidden /></span><h3 className="mt-4 font-sans font-semibold">{title}</h3>{text && <p className="text-paper/70 mt-2 text-sm leading-6">{text}</p>}</li>; })}
              </ul>
            </div>
          </section>
        );
      }
      if (block.variant === "inline") {
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="scroll-mt-20 border-y border-border/60 bg-white py-10">
            <div className="mx-auto max-w-7xl px-4 sm:px-6">
              {block.title && <h2 id={titleId} className="mb-8 text-center text-2xl tracking-[-0.03em] text-balance">{block.title}</h2>}
              <ul className="cms-stagger grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {block.items.map(({ icon, title, text }, i) => { const Icon = ICONS[icon]; return <li key={i} className="cms-reveal flex items-start gap-3"><span className="bg-linen text-brass-deep grid size-10 shrink-0 place-items-center rounded-xl"><Icon className="size-5" aria-hidden /></span><div><h3 className="font-sans text-sm font-semibold">{title}</h3>{text && <p className="text-muted-foreground text-sm">{text}</p>}</div></li>; })}
              </ul>
            </div>
          </section>
        );
      }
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
      // The comparator needs both photos; with one missing it falls back to the side-by-side layout.
      if (block.variant === "compare" && block.before_image && block.after_image) {
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="bg-linen scroll-mt-20 py-16 sm:py-20">
            <div className="mx-auto max-w-5xl px-4 sm:px-6">
              <SectionHead id={titleId} title={block.title} text={block.text} center />
              <figure className="cms-reveal">
                <BeforeAfterCompare before={block.before_image} after={block.after_image} />
                {(block.before_caption || block.after_caption) && <figcaption className="text-muted-foreground mt-4 flex justify-between gap-4 text-sm"><span>{block.before_caption}</span><span className="text-right">{block.after_caption}</span></figcaption>}
              </figure>
              {block.cta_label && block.cta_href && <div className="mt-8 text-center"><Button asChild size="lg"><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button></div>}
            </div>
          </section>
        );
      }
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
            <ProductList products={products} variant={block.variant} />
            {block.cta_label && block.cta_href && <div className="mt-8 text-center"><Button asChild size="lg" variant="outline"><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button></div>}
          </div>
        </section>
      );
    }

    case "process":
      if (ITEM_LAYOUTS.includes(block.variant)) return <ItemsSection variant={block.variant} anchor={anchor} titleId={titleId} title={block.title} items={block.items} text={block.text} />;
      if (block.variant === "timeline") {
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="scroll-mt-20 py-16 sm:py-20">
            <div className="mx-auto max-w-3xl px-4 sm:px-6">
              <SectionHead id={titleId} title={block.title} text={block.text} center />
              <ol className="cms-stagger relative space-y-8">
                {/* Gold rail behind the step icons. */}
                <span className="cms-draw bg-brass/40 absolute top-5 bottom-5 left-5 w-px" aria-hidden />
                {block.items.map((item, i) => {
                  const Icon = ICONS[item.icon];
                  return (
                    <li key={i} className="cms-reveal relative flex gap-5">
                      <span className="bg-ink text-brass ring-background relative grid size-10 shrink-0 place-items-center rounded-full ring-4"><Icon className="size-4" aria-hidden /></span>
                      <div className="pt-0.5">
                        <p className="text-brass-deep text-xs font-semibold tracking-[0.2em]">ÉTAPE {String(i + 1).padStart(2, "0")}</p>
                        <h3 className="mt-1 font-sans text-lg font-semibold">{item.title}</h3>
                        {item.text && <RichText source={item.text} className="text-muted-foreground mt-1 text-sm leading-6" />}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </section>
        );
      }
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="cms-cta bg-ink text-paper scroll-mt-20 py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="cms-reveal">
              {block.title && <h2 id={titleId} className="text-center text-3xl tracking-[-0.03em] text-balance sm:text-4xl">{block.title}</h2>}
              {block.text && <RichText source={block.text} className="text-paper/70 mx-auto mt-4 max-w-2xl text-center leading-7 text-pretty" />}
            </div>
            <ol className="cms-stagger mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {block.items.map((item, i) => {
                const Icon = ICONS[item.icon];
                return <li key={i} className="cms-icon-host cms-reveal relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-6 transition-colors duration-200 [@media(hover:hover)]:hover:border-brass/40 [@media(hover:hover)]:hover:bg-white/[0.06]">
                  <span className="text-brass/10 pointer-events-none absolute -right-2 -bottom-6 font-serif text-8xl leading-none font-bold tabular-nums select-none" aria-hidden>{i + 1}</span>
                  <div className="flex items-center justify-between"><span className="text-brass text-xs font-semibold tracking-[0.2em]">ÉTAPE {String(i + 1).padStart(2, "0")}</span><span className="cms-icon bg-brass/10 text-brass grid size-9 place-items-center rounded-lg"><Icon className="size-4" aria-hidden /></span></div>
                  <h3 className="relative mt-5 font-sans text-lg font-semibold">{item.title}</h3>
                  {item.text && <RichText source={item.text} className="text-paper/70 relative mt-2 text-sm leading-6" />}
                </li>;
              })}
            </ol>
          </div>
        </section>
      );

    case "services":
      if (ITEM_LAYOUTS.includes(block.variant)) return <ItemsSection variant={block.variant} anchor={anchor} titleId={titleId} title={block.title} items={block.items} text={block.text} cta={{ label: block.cta_label, href: block.cta_href }} />;
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="bg-linen scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHead id={titleId} title={block.title} text={block.text} />
            <ul className={cn("cms-stagger grid sm:grid-cols-2", block.variant === "list" ? "gap-x-12 gap-y-8" : "gap-4 lg:grid-cols-3")}>
              {block.items.map((item, i) => {
                const Icon = ICONS[item.icon];
                if (block.variant === "list") {
                  return <li key={i} className="cms-reveal flex items-start gap-4">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-ink text-brass"><Icon className="size-5" aria-hidden /></span>
                    <div><h3 className="font-sans text-lg font-semibold">{item.title}</h3>{item.text && <RichText source={item.text} className="text-muted-foreground mt-1 text-sm leading-6" />}</div>
                  </li>;
                }
                return <li key={i} className="surface-panel cms-lift cms-reveal h-full p-6 sm:p-7">
                  <span className="cms-icon grid size-11 place-items-center rounded-xl bg-ink text-brass shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--brass)_30%,transparent)]"><Icon className="size-5" aria-hidden /></span>
                  <h3 className="mt-4 font-sans text-lg font-semibold">{item.title}</h3>
                  {item.text && <RichText source={item.text} className="text-muted-foreground mt-2 text-sm leading-6" />}
                </li>;
              })}
            </ul>
            {block.cta_label && block.cta_href && <div className="mt-8"><Button asChild size="lg"><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button></div>}
          </div>
        </section>
      );

    case "animated": {
      const floatingProducts = block.floating_product_ids.length ? await getProductsByIds(block.floating_product_ids) : [];
      const words = block.words.split("\n").map((w) => w.trim()).filter(Boolean);
      // Repeat short lists so one copy of the band is wider than the screen and the loop has no gap.
      const band = words.length ? Array.from({ length: Math.ceil(12 / words.length) }, () => words).flat() : [];
      const Heading = first ? "h1" : "h2";
      // Text, button and band enter once the title's words have landed (70 ms per word, capped).
      const after = Math.min(1400, 250 + block.title.replace(/\*/g, "").split(/\s+/).filter(Boolean).length * 70);
      const delay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;
      const v = block.variant;
      const centered = v === "centered" || v === "card";
      // "Texte + image" frames the photo beside the text; without a photo it falls back to the left layout.
      const framed = v === "split" && !!block.image;
      return (
        <InViewSection id={anchor} aria-labelledby={titleId} data-variant={v} data-overlay={block.overlay_style} className={cn("cms-anim bg-ink text-paper relative isolate flex scroll-mt-20 flex-col overflow-hidden", block.height === "screen" ? "min-h-[100svh]" : "min-h-[34rem] sm:min-h-[40rem]")}>
          {block.video ? <HeroMedia images={[]} video={block.video} autoplay interval={5} dim={false} /> : block.image && !framed && <div className="cms-anim__media absolute inset-0 -z-20"><Picture image={block.image} sizes="100vw" priority={first} /></div>}
          {/* Over a photo or video the veil's style and strength come from the admin; 0 % shows the media untouched. */}
          {block.video || (block.image && !framed)
            ? <div className="cms-anim__shade absolute inset-0 -z-10" style={{ opacity: block.overlay_opacity / 100 }} aria-hidden />
            : <div className="cms-cta absolute inset-0 -z-10" aria-hidden />}
          <div className="cms-anim__aurora" aria-hidden><span /><span /><span /></div>
          <div className="cms-anim__grid" aria-hidden />
          {floatingProducts.length > 0 && (
            <div className="cms-anim__products" aria-label="Produits disponibles à la location">
              {floatingProducts.map((product, index) => {
                const photo = product.product_images[0];
                return (
                  <Link key={product.id} href={`/produits/${product.slug}`} className={`cms-anim__product cms-anim__product--${index + 1}`}>
                    <span className="cms-anim__product-image">
                      {photo ? <Image src={photo.url} alt={photo.alt ?? product.name} fill sizes="(min-width: 1024px) 18vw, 34vw" className="object-contain" /> : <PackageCheck aria-hidden />}
                    </span>
                    <span className="cms-anim__product-info">
                      <span className="cms-anim__product-name">{product.name}</span>
                      <span className="cms-anim__product-price">{product.daily_price_cents > 0 ? <>{formatEuros(product.daily_price_cents).replace(/,00(?=\s*€)/, "")} <small>/ jour</small></> : "Sur devis"}</span>
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
          <div className={cn("cms-anim__content mx-auto flex w-full flex-1 flex-col gap-12 px-4 py-20 sm:px-6 sm:py-28", centered ? "max-w-5xl items-center justify-center text-center" : "max-w-6xl text-left", v === "bottom" ? "justify-end" : "justify-center", framed && "lg:flex-row lg:items-center lg:gap-16")}>
            <div className={cn("flex flex-col", centered ? "items-center" : "items-start", framed && "lg:flex-1", v === "card" && "w-full rounded-[2rem] border border-white/10 bg-black/30 px-6 py-12 shadow-[0_30px_80px_rgba(0,0,0,0.45)] backdrop-blur-md sm:px-14 sm:py-16")}>
              {block.eyebrow && <p className="cms-anim__in cms-anim__eyebrow text-brass mb-5 flex items-center gap-3 text-xs font-semibold tracking-[0.2em] uppercase" style={delay(0)}><span className="bg-brass h-px w-8" aria-hidden />{block.eyebrow}{centered && <span className="bg-brass h-px w-8" aria-hidden />}</p>}
              <Heading id={titleId} className={cn("cms-anim__title leading-[1.08] tracking-[-0.04em] text-balance", {
                s: "text-3xl sm:text-5xl lg:text-6xl",
                m: "text-[2.3rem] sm:text-6xl lg:text-7xl",
                l: "text-[2.6rem] sm:text-7xl lg:text-8xl",
                xl: "text-5xl sm:text-8xl lg:text-9xl",
              }[block.title_size === "auto" ? (v === "bottom" ? "xl" : framed || v === "card" ? "m" : "l") : block.title_size])}><AnimatedTitle text={block.title} /></Heading>
              {block.text && <RichText source={block.text} className={cn("cms-anim__in text-paper/75 mt-6 max-w-2xl text-pretty", { s: "text-sm leading-7 sm:text-base", m: "text-base leading-8 sm:text-lg", l: "text-lg leading-8 sm:text-xl sm:leading-9" }[block.text_size])} style={delay(after)} />}
              {block.cta_label && block.cta_href && <div className="cms-anim__in mt-10" style={delay(after + 150)}><Button asChild size="lg"><Link className="cms-hero__button cms-anim__cta" href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button></div>}
            </div>
            {framed && block.image && (
              <div className="cms-anim__in cms-anim__media relative aspect-[4/5] w-full max-w-md self-center overflow-hidden rounded-[2rem] border border-white/10 shadow-[0_30px_80px_rgba(0,0,0,0.45)] lg:max-w-none lg:flex-1" style={delay(200)}>
                <Picture image={block.image} sizes="(min-width: 1024px) 50vw, 100vw" priority={first} />
              </div>
            )}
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

    case "assistant": {
      // Same read as /assistant: without an enabled, public assistant the block has nothing to offer.
      const eric = await getEricSettings(createAdminClient() ?? await createClient());
      if (!eric?.enabled || !eric.show_on_site) return null;
      const fill = (s: string) => s.replaceAll("{nom}", eric.assistant_name);
      const title = fill(block.title);
      const Heading = first ? "h1" : "h2";
      const after = Math.min(1200, 250 + title.replace(/\*/g, "").split(/\s+/).filter(Boolean).length * 70);
      const delay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;
      const variant = block.variant;
      const light = variant === "light";
      const centered = variant === "centered";
      const chat = variant === "chat";
      const right = !centered && block.image_side === "right";
      // Chat messages arrive one by one, slower than the list items.
      const step = chat ? 450 : 90;
      const ctaDelay = delay(after + 200 + block.items.length * step);
      const dots = <><span className="cms-assist__dot" /><span className="cms-assist__dot" /><span className="cms-assist__dot" /></>;
      const avatar = (className: string, sizes: string) => (
        <div className={cn("border-brass/40 relative aspect-square overflow-hidden rounded-full border bg-white/5", className)}>
          {block.image ? <Picture image={block.image} sizes={sizes} priority={first} /> : <div className="grid h-full place-items-center"><Bot className="text-brass size-1/2" aria-hidden /></div>}
        </div>
      );
      const button = block.cta_label ? <div className={cn("cms-anim__in", chat ? "mt-6" : "mt-10")} style={ctaDelay}><OpenAssistantButton label={fill(block.cta_label)} /></div> : null;
      const head = (
        <>
          {block.eyebrow && <p className={cn("cms-anim__in cms-anim__eyebrow mb-5 flex items-center justify-center gap-3 text-xs font-semibold tracking-[0.2em] uppercase", light ? "text-brass-deep" : "text-brass", !centered && "lg:justify-start")} style={delay(0)}><span className="bg-brass h-px w-8" aria-hidden />{fill(block.eyebrow)}</p>}
          <Heading id={titleId} className="cms-anim__title text-[2.2rem] leading-[1.1] tracking-[-0.04em] text-balance sm:text-5xl lg:text-6xl"><AnimatedTitle text={title} /></Heading>
          {block.text && <RichText source={fill(block.text)} className={cn("cms-anim__in mx-auto mt-6 max-w-2xl leading-8 text-pretty sm:text-lg", light ? "text-muted-foreground" : "text-paper/75", !centered && "lg:mx-0")} style={delay(after)} />}
        </>
      );
      const portrait = (
        <div className={cn("cms-anim__in relative mx-auto w-full", centered ? "mb-12 max-w-[13rem] sm:max-w-[15rem]" : "max-w-[17rem] sm:max-w-sm", right && "lg:order-2")} style={delay(100)}>
          <span className="cms-assist__ring" aria-hidden />
          {avatar("cms-assist__portrait shadow-[0_30px_80px_rgba(0,0,0,0.35)]", "(min-width: 640px) 24rem, 17rem")}
          {/* "Typing" bubble: the assistant is ready to answer. */}
          <span className="cms-anim__in bg-paper text-ink absolute right-0 bottom-6 flex items-center gap-1 rounded-2xl rounded-bl-sm px-4 py-3 shadow-lg sm:-right-4" style={delay(after)} aria-hidden>{dots}</span>
        </div>
      );
      const items = block.items.length > 0 && (
        <ul className={cn("mt-8 grid gap-3 text-left sm:grid-cols-2", centered && "lg:grid-cols-3")}>
          {block.items.map((item, i) => {
            const Icon = ICONS[item.icon];
            return (
              <li key={i} className={cn("cms-anim__in flex gap-3 rounded-2xl border p-4", light ? "border-ink/10 bg-white shadow-sm" : "border-white/10 bg-white/[0.04]")} style={delay(after + 120 + i * step)}>
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", light ? "bg-ink text-brass" : "bg-brass/10 text-brass")}><Icon className="size-4" aria-hidden /></span>
                <div><p className="font-sans font-semibold">{fill(item.title)}</p>{item.text && <RichText source={fill(item.text)} className={cn("mt-0.5 text-sm leading-6", light ? "text-muted-foreground" : "text-paper/65")} />}</div>
              </li>
            );
          })}
        </ul>
      );
      // "Aperçu de discussion": a chat window where each item is a message from the assistant.
      const chatWindow = (
        <div className={cn("cms-anim__in rounded-3xl border border-white/10 bg-white/[0.05] p-4 text-left shadow-[0_30px_80px_rgba(0,0,0,0.45)] backdrop-blur sm:p-6", right && "lg:order-2")} style={delay(100)}>
          <div className="flex items-center gap-3 border-b border-white/10 pb-4">
            {avatar("size-11 shrink-0", "44px")}
            <div>
              <p className="font-sans font-semibold">{eric.assistant_name}</p>
              <p className="text-paper/60 flex items-center gap-1.5 text-xs"><span className="cms-assist__online bg-brass size-2 rounded-full" aria-hidden />En ligne</p>
            </div>
          </div>
          <ul className="mt-5 space-y-3">
            {block.items.map((item, i) => {
              const Icon = ICONS[item.icon];
              return (
                <li key={i} className="cms-anim__in flex max-w-[92%] gap-3 rounded-2xl rounded-tl-sm bg-white/10 px-4 py-3 text-sm leading-6" style={delay(after + 120 + i * step)}>
                  <Icon className="text-brass mt-1 size-4 shrink-0" aria-hidden />
                  <div><p><strong className="font-semibold">{fill(item.title)}</strong></p>{item.text && <RichText source={fill(item.text)} className="text-paper/70 mt-1 text-sm" />}</div>
                </li>
              );
            })}
            <li className="cms-anim__in flex w-fit items-center gap-1 rounded-2xl rounded-tl-sm bg-white/10 px-4 py-3" style={ctaDelay} aria-hidden>{dots}</li>
          </ul>
          {button}
        </div>
      );
      const inner = centered ? (
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6">{portrait}{head}{items}{button}</div>
      ) : (
        <div className={cn("mx-auto grid max-w-6xl items-center gap-14 px-4 sm:px-6 lg:gap-20", chat ? "lg:grid-cols-2" : "lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]")}>
          {chat ? chatWindow : portrait}
          <div className="text-center lg:text-left">{head}{!chat && items}{!chat && button}</div>
        </div>
      );
      const decor = (
        <>
          <div className={cn("absolute inset-0 -z-10", light ? "bg-linen" : "cms-cta")} aria-hidden />
          <div className="cms-anim__aurora" aria-hidden><span /><span /><span /></div>
          {!light && <div className="cms-anim__grid" aria-hidden />}
        </>
      );
      if (variant === "card") {
        return (
          <InViewSection id={anchor} aria-labelledby={titleId} className="cms-anim scroll-mt-20 px-4 py-12 sm:px-6 sm:py-16">
            <div className="bg-ink text-paper relative isolate mx-auto max-w-7xl overflow-hidden rounded-[2rem] py-16 shadow-[0_30px_80px_rgba(27,24,18,0.18)] sm:py-20">{decor}{inner}</div>
          </InViewSection>
        );
      }
      return (
        <InViewSection id={anchor} aria-labelledby={titleId} className={cn("cms-anim relative isolate scroll-mt-20 overflow-hidden py-20 sm:py-28", light ? "cms-assist--light text-ink" : "bg-ink text-paper")}>
          {decor}{inner}
        </InViewSection>
      );
    }

    case "youtube": {
      const videoId = youtubeId(block.url);
      if (!videoId) return null;
      const variant = block.variant ?? "classic";
      const dark = variant === "dark";
      const player = (cls: string) => (
        <div className={cn("bg-ink relative overflow-hidden rounded-2xl shadow-[0_24px_60px_rgba(27,24,18,0.14)]", cls)}>
          {/* youtube-nocookie: no YouTube tracking cookie until the visitor presses play. */}
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${videoId}?rel=0`}
            title={block.title || block.caption || "Vidéo YouTube"}
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            className="absolute inset-0 size-full border-0"
          />
        </div>
      );
      const caption = block.caption && <figcaption className={cn("mt-4 flex items-center justify-center gap-3 text-sm", dark ? "text-paper/70" : "text-muted-foreground")}><span className="bg-brass h-px w-6" aria-hidden />{block.caption}<span className="bg-brass h-px w-6" aria-hidden /></figcaption>;

      if (variant === "split" || variant === "short") {
        const right = block.side === "right";
        const short = variant === "short";
        // Shorts keep a narrow 9:16 column; the text takes the remaining width.
        const cols = short ? (right ? "lg:grid-cols-[1fr_minmax(0,22rem)]" : "lg:grid-cols-[minmax(0,22rem)_1fr]") : "lg:grid-cols-2";
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className={cn("scroll-mt-20 py-16 sm:py-20", short && "bg-linen")}>
            <div className={cn("mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:gap-16", cols)}>
              <figure className={cn("cms-reveal", short && "mx-auto w-full max-w-[22rem]", right && "lg:order-2")}>{player(short ? "aspect-[9/16]" : "aspect-video")}{caption}</figure>
              {(block.title || block.text) && (
                <div className={cn("cms-reveal", short && "max-w-xl")}>
                  {block.title && <h2 id={titleId} className="text-3xl tracking-[-0.03em] text-balance sm:text-4xl">{block.title}</h2>}
                  {block.text && <RichText source={block.text} className="text-muted-foreground mt-5 leading-7 text-pretty" />}
                </div>
              )}
            </div>
          </section>
        );
      }

      if (dark) {
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="cms-cta bg-ink text-paper relative isolate scroll-mt-20 overflow-hidden py-16 sm:py-24">
            <span className="via-brass/50 absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent to-transparent" aria-hidden />
            <div className="mx-auto max-w-5xl px-4 sm:px-6">
              {(block.title || block.text) && (
                <div className="cms-reveal mb-10 text-center">
                  {block.title && <h2 id={titleId} className="text-3xl tracking-[-0.03em] text-balance sm:text-4xl">{block.title}</h2>}
                  {block.text && <RichText source={block.text} className="text-paper/70 mx-auto mt-4 max-w-2xl leading-7 text-pretty" />}
                </div>
              )}
              <figure className="cms-reveal">{player("aspect-video ring-1 ring-brass/30 shadow-[0_30px_80px_rgba(0,0,0,0.45)]")}{caption}</figure>
            </div>
          </section>
        );
      }

      if (variant === "framed") {
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="bg-linen scroll-mt-20 py-16 sm:py-20">
            <div className="mx-auto max-w-5xl px-4 sm:px-6">
              <SectionHead id={titleId} title={block.title} text={block.text} center />
              <figure className="cms-reveal">
                {/* Thin gold frame offset behind the player, like the framed pictures of text blocks. */}
                <div className="relative">
                  <span className="border-brass/40 absolute inset-0 hidden translate-x-4 translate-y-4 rounded-2xl border sm:block" aria-hidden />
                  {player("relative aspect-video")}
                </div>
                {caption}
              </figure>
            </div>
          </section>
        );
      }

      // classic (centred) and wide (full container width).
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className={cn("mx-auto scroll-mt-20 px-4 py-16 sm:px-6", variant === "wide" ? "max-w-7xl" : "max-w-5xl")}>
          <SectionHead id={titleId} title={block.title} text={block.text} center={variant !== "wide"} />
          <figure className="cms-reveal">{player("aspect-video")}{caption}</figure>
        </section>
      );
    }

    case "pickup": {
      const cards = block.variant === "cards";
      const mapped = block.variant === "split" || block.variant === "mapcard" || block.variant === "bento";
      const spot = mapped && block.show_map ? await geocodeAddress(block.address) : null;
      const map = spot && <DeliveryMap points={[{ label: spot.city || "Notre dépôt", hub: true, ...project(spot.lon, spot.lat) }]} radius={0} zoom="auto" />;
      const directions = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(block.address.replace(/\s+/g, " ").trim())}`;
      const route = <a href={directions} target="_blank" rel="noopener noreferrer">Itinéraire <Navigation aria-hidden /><span className="sr-only"> (ouvre Google Maps dans un nouvel onglet)</span></a>;
      const heading = (Icon: typeof Clock, label: string) => (
        <div className="flex items-center gap-3"><span className="bg-linen text-brass-deep grid size-10 shrink-0 place-items-center rounded-xl"><Icon className="size-5" aria-hidden /></span><h3 className="text-xl">{label}</h3></div>
      );
      const address = (
        <div>
          {heading(MapPin, "Adresse de retrait")}
          <address className="mt-4 text-base leading-7 font-medium whitespace-pre-line not-italic">{block.address}</address>
          {block.access && <RichText source={block.access} className="text-muted-foreground mt-2 text-sm leading-6" />}
          <Button asChild variant="outline" size="sm" className="mt-5">{route}</Button>
        </div>
      );
      const hours = block.hours.length > 0 && (
        <div>
          {heading(Clock, "Horaires")}
          <dl className="mt-4 divide-y divide-border text-sm">
            {block.hours.map((h, i) => <div key={i} className="flex items-baseline justify-between gap-4 py-2.5"><dt className="font-medium">{h.days}</dt><dd className={cn("text-right tabular-nums", /ferm/i.test(h.time) ? "text-muted-foreground" : "text-foreground")}>{h.time}</dd></div>)}
          </dl>
        </div>
      );
      const steps = block.items.length > 0 && (
        <div className={cn(!cards && "mt-12")}>
          {cards ? heading(Check, "Comment ça marche") : <h3 className="cms-reveal mb-6 text-2xl tracking-[-0.02em]">Comment ça marche</h3>}
          <ol className={cn("cms-stagger", cards ? "mt-4 space-y-4" : "grid gap-4 sm:grid-cols-2 lg:grid-cols-4")}>
            {block.items.map((item, i) => {
              const Icon = ICONS[item.icon];
              return cards ? (
                <li key={i} className="flex gap-3"><span className="bg-ink text-brass grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold" aria-hidden>{i + 1}</span><div><p className="text-sm font-semibold">{item.title}</p>{item.text && <RichText source={item.text} className="text-muted-foreground text-sm leading-6" />}</div></li>
              ) : (
                <li key={i} className="surface-panel cms-lift cms-reveal relative h-full p-6">
                  <div className="flex items-center justify-between"><span className="text-brass-deep text-xs font-semibold tracking-[0.2em]">ÉTAPE {String(i + 1).padStart(2, "0")}</span><span className="bg-ink text-brass grid size-9 place-items-center rounded-lg"><Icon className="size-4" aria-hidden /></span></div>
                  <h4 className="mt-4 font-sans text-base font-semibold">{item.title}</h4>
                  {item.text && <RichText source={item.text} className="text-muted-foreground mt-1.5 text-sm leading-6" />}
                </li>
              );
            })}
          </ol>
        </div>
      );
      const cta = block.cta_label && block.cta_href && <div className="mt-10 text-center"><Button asChild size="lg"><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button></div>;
      // Numbered steps on a gold rail that draws itself (ticket and map layouts).
      const rail = block.items.length > 0 && (
        <ol className="cms-stagger relative mt-14 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <span className="cms-draw bg-brass/50 absolute top-5 right-[12.5%] left-[12.5%] hidden h-px lg:block" aria-hidden />
          {block.items.map((item, i) => (
            <li key={i} className="relative text-center">
              <span className="border-brass bg-linen text-brass-deep relative mx-auto grid size-10 place-items-center rounded-full border font-serif text-lg" aria-hidden>{i + 1}</span>
              <h3 className="mt-4 font-sans text-base font-semibold">{item.title}</h3>
              {item.text && <RichText source={item.text} className="text-muted-foreground mt-1.5 text-sm leading-6" />}
            </li>
          ))}
        </ol>
      );

      if (block.variant === "timeline") {
        // Sticky address card beside a vertical rail that draws itself as the steps scroll past.
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="bg-linen scroll-mt-20 py-16 sm:py-20">
            <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
              <div className="lg:sticky lg:top-24 lg:self-start">
                <SectionHead id={titleId} title={block.title} text={block.text} />
                <div className="surface-panel cms-reveal grid gap-8 p-6 sm:p-8">{address}{hours}</div>
              </div>
              {block.items.length > 0 && (
                <ol className="relative space-y-6 pl-14">
                  <span className="cms-rail bg-brass/50 absolute top-2 bottom-2 left-[1.2rem] w-px" aria-hidden />
                  {block.items.map((item, i) => {
                    const Icon = ICONS[item.icon];
                    return (
                      <li key={i} className="cms-reveal relative">
                        <span className="bg-ink text-brass ring-linen absolute top-5 -left-14 grid size-10 place-items-center rounded-full ring-4" aria-hidden><Icon className="size-4" /></span>
                        <div className="surface-panel cms-lift p-6">
                          <span className="text-brass-deep text-xs font-semibold tracking-[0.2em]">ÉTAPE {String(i + 1).padStart(2, "0")}</span>
                          <h3 className="mt-2 font-sans text-lg font-semibold">{item.title}</h3>
                          {item.text && <RichText source={item.text} className="text-muted-foreground mt-1.5 text-sm leading-6" />}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
            <div className="mx-auto max-w-7xl px-4 sm:px-6">{cta}</div>
          </section>
        );
      }

      if (block.variant === "ticket") {
        // A pickup slip: address and hours on two halves split by a perforated line, then the steps on a drawn rail.
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="bg-linen scroll-mt-20 py-16 sm:py-20">
            <div className="mx-auto max-w-5xl px-4 sm:px-6">
              <SectionHead id={titleId} title={block.title} text={block.text} center />
              <div className="cms-unveil relative overflow-hidden rounded-3xl bg-white shadow-[0_30px_80px_rgba(27,24,18,0.12)]">
                <p className="bg-ink text-brass flex items-center justify-between px-6 py-3 text-xs font-semibold tracking-[0.2em] uppercase sm:px-10"><span>Bon de retrait</span><MapPin className="size-4" aria-hidden /></p>
                <div className={cn("relative grid", hours && "sm:grid-cols-2")}>
                  <div className="p-6 sm:p-10">{address}</div>
                  {hours && (
                    <div className="border-ink/15 relative border-t-2 border-dashed p-6 sm:border-t-0 sm:border-l-2 sm:p-10">
                      <span className="bg-linen absolute -bottom-3 -left-3 hidden size-6 rounded-full sm:block" aria-hidden />
                      {hours}
                    </div>
                  )}
                </div>
              </div>
              {rail}
              {cta}
            </div>
          </section>
        );
      }

      if (block.variant === "mapcard") {
        // Wide map band with the pickup details floating over it (stacked below on small screens).
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="bg-linen scroll-mt-20 py-16 sm:py-20">
            <div className="mx-auto max-w-7xl px-4 sm:px-6">
              <SectionHead id={titleId} title={block.title} text={block.text} />
              <div className="relative">
                <div className={cn("cms-unveil relative isolate h-72 overflow-hidden rounded-3xl sm:h-96 lg:h-[34rem]", !map && "cms-cta")}>
                  {map ?? <div className="grid h-full place-items-center" aria-hidden><span className="cms-anim__cta bg-brass text-ink grid size-16 place-items-center rounded-full"><MapPin className="size-7" /></span></div>}
                </div>
                <div className="surface-panel cms-reveal relative z-10 -mt-10 grid gap-8 p-6 shadow-[0_30px_80px_rgba(27,24,18,0.18)] sm:mx-6 sm:p-8 lg:absolute lg:top-8 lg:left-8 lg:mx-0 lg:mt-0 lg:w-[26rem]">{address}{hours}</div>
              </div>
              {rail}
              {cta}
            </div>
          </section>
        );
      }

      if (block.variant === "bento") {
        // Mosaic: a dark address tile, hours, the map and one tile per step, tiles rising one after another.
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="bg-linen scroll-mt-20 py-16 sm:py-20">
            <div className="mx-auto max-w-7xl px-4 sm:px-6">
              <SectionHead id={titleId} title={block.title} text={block.text} />
              <div className="cms-stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="cms-cta text-paper relative isolate flex flex-col justify-between overflow-hidden rounded-3xl p-7 sm:col-span-2 lg:row-span-2 lg:p-10">
                  <div className="cms-anim__aurora" aria-hidden><span /><span /><span /></div>
                  <span className="bg-brass text-ink grid size-12 place-items-center rounded-2xl" aria-hidden><MapPin className="size-5" /></span>
                  <div className="mt-10">
                    <p className="text-brass text-xs font-semibold tracking-[0.2em] uppercase">Adresse de retrait</p>
                    <address className="mt-3 font-serif text-2xl leading-snug whitespace-pre-line not-italic sm:text-3xl">{block.address}</address>
                    {block.access && <RichText source={block.access} className="text-paper/65 mt-3 text-sm leading-6" />}
                    <Button asChild variant="light" size="sm" className="mt-6">{route}</Button>
                  </div>
                </div>
                {hours && <div className="surface-panel p-6 sm:col-span-2 sm:p-7">{hours}</div>}
                {map && <div className="surface-panel relative aspect-[16/9] overflow-hidden sm:col-span-2">{map}</div>}
                {block.items.map((item, i) => {
                  const Icon = ICONS[item.icon];
                  return (
                    <div key={i} className="surface-panel cms-lift p-6">
                      <div className="flex items-center justify-between"><span className="text-brass-deep font-serif text-3xl">{String(i + 1).padStart(2, "0")}</span><span className="bg-ink text-brass grid size-9 place-items-center rounded-lg" aria-hidden><Icon className="size-4" /></span></div>
                      <h3 className="mt-4 font-sans text-base font-semibold">{item.title}</h3>
                      {item.text && <RichText source={item.text} className="text-muted-foreground mt-1.5 text-sm leading-6" />}
                    </div>
                  );
                })}
              </div>
              {cta}
            </div>
          </section>
        );
      }

      if (block.variant === "editorial") {
        // Quiet editorial sheet: title on the left, labelled rows on the right between hairlines.
        const row = (label: string, body: ReactNode) => (
          <div className="border-ink/10 grid gap-2 border-t py-6 sm:grid-cols-[9rem_1fr] sm:gap-8">
            <p className="text-brass-deep pt-1 text-xs font-semibold tracking-[0.2em] uppercase">{label}</p>
            <div>{body}</div>
          </div>
        );
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="scroll-mt-20 py-16 sm:py-24">
            <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.6fr] lg:gap-20">
              <div className="cms-reveal lg:sticky lg:top-24 lg:self-start">
                <Eyebrow>Retrait au dépôt</Eyebrow>
                <div>{block.title && <h2 id={titleId} className="text-[2rem] leading-[1.08] tracking-[-0.035em] text-balance sm:text-5xl">{block.title}</h2>}</div>
                {block.text && <RichText source={block.text} className="text-muted-foreground mt-5 leading-7 text-pretty" />}
              </div>
              <div className="cms-stagger border-ink/10 border-b">
                {row("Adresse", <><address className="font-serif text-xl leading-snug whitespace-pre-line not-italic sm:text-2xl">{block.address}</address><a href={directions} target="_blank" rel="noopener noreferrer" className="text-brass-deep mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold underline-offset-4 hover:underline">Itinéraire <Navigation className="size-4" aria-hidden /><span className="sr-only"> (ouvre Google Maps dans un nouvel onglet)</span></a></>)}
                {block.access && row("Accès", <RichText source={block.access} className="text-muted-foreground leading-7" />)}
                {block.hours.length > 0 && row("Horaires", <dl className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">{block.hours.map((h, i) => <div key={i} className="flex justify-between gap-4"><dt className="font-medium">{h.days}</dt><dd className={cn("tabular-nums", /ferm/i.test(h.time) && "text-muted-foreground")}>{h.time}</dd></div>)}</dl>)}
                {block.items.length > 0 && row("Déroulement", <ol className="space-y-4">{block.items.map((item, i) => <li key={i} className="flex gap-4"><span className="text-brass font-serif text-2xl leading-none" aria-hidden>{i + 1}</span><div><p className="font-semibold">{item.title}</p>{item.text && <RichText source={item.text} className="text-muted-foreground mt-1 text-sm leading-6" />}</div></li>)}</ol>)}
              </div>
            </div>
            <div className="mx-auto max-w-6xl px-4 sm:px-6">{cta}</div>
          </section>
        );
      }

      if (block.variant === "spotlight") {
        // Dark stage: pulsing pin, the address set large, hours as pills and glowing step cards.
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="cms-cta text-paper relative isolate scroll-mt-20 overflow-hidden py-20 sm:py-28">
            <div className="cms-anim__aurora" aria-hidden><span /><span /><span /></div>
            <div className="cms-reveal mx-auto max-w-5xl px-4 text-center sm:px-6">
              <span className="cms-anim__cta bg-brass text-ink mx-auto mb-8 grid size-14 place-items-center rounded-full" aria-hidden><MapPin className="size-6" /></span>
              <div>
                {block.title && <h2 id={titleId} className="text-[1.8rem] tracking-[-0.03em] text-balance sm:text-5xl">{block.title}</h2>}
                {block.text && <RichText source={block.text} className="text-paper/70 mx-auto mt-4 max-w-2xl leading-7 text-pretty" />}
              </div>
              <address className="mt-10 font-serif text-2xl leading-snug whitespace-pre-line not-italic sm:text-4xl">{block.address}</address>
              {block.access && <RichText source={block.access} className="text-paper/60 mx-auto mt-3 max-w-xl text-sm leading-6" />}
              <Button asChild variant="light" size="sm" className="mt-6">{route}</Button>
              {block.hours.length > 0 && (
                <dl className="mt-10 flex flex-wrap justify-center gap-3 text-sm">
                  {block.hours.map((h, i) => <div key={i} className="flex gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2"><dt className="font-medium">{h.days}</dt><dd className={cn("tabular-nums", /ferm/i.test(h.time) ? "text-paper/50" : "text-brass")}>{h.time}</dd></div>)}
                </dl>
              )}
            </div>
            {block.items.length > 0 && (
              <ol className="cms-stagger mx-auto mt-14 grid max-w-7xl gap-4 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
                {block.items.map((item, i) => (
                  <li key={i} className="cms-lift rounded-2xl border border-white/10 bg-white/[0.04] p-6 text-left">
                    <span className="text-brass font-serif text-3xl" aria-hidden>{String(i + 1).padStart(2, "0")}</span>
                    <h3 className="mt-3 font-sans text-base font-semibold">{item.title}</h3>
                    {item.text && <RichText source={item.text} className="text-paper/65 mt-1.5 text-sm leading-6" />}
                  </li>
                ))}
              </ol>
            )}
            {cta}
          </section>
        );
      }

      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="bg-linen scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHead id={titleId} title={block.title} text={block.text} />
            {cards ? (
              <div className="cms-stagger grid gap-5 lg:grid-cols-3">
                <div className="surface-panel cms-reveal p-6 sm:p-7">{address}</div>
                {hours && <div className="surface-panel cms-reveal p-6 sm:p-7">{hours}</div>}
                {steps && <div className="surface-panel cms-reveal p-6 sm:p-7">{steps}</div>}
              </div>
            ) : (
              <>
                <div className={cn("cms-reveal grid items-stretch gap-5", spot && "lg:grid-cols-[1.05fr_0.95fr]")}>
                  {spot && (
                    <div className="surface-panel relative aspect-[4/3] overflow-hidden lg:aspect-auto lg:min-h-96">
                      {map}
                    </div>
                  )}
                  <div className={cn("surface-panel grid gap-8 p-6 sm:p-8", !spot && hours && "sm:grid-cols-2")}>{address}{hours}</div>
                </div>
                {steps}
              </>
            )}
            {cta}
          </div>
        </section>
      );
    }

    case "testimonials": {
      const items = await getTestimonials(block.limit);
      if (!items.length) return null;
      const labelledBy = block.title ? titleId : undefined;
      const stars = (rating: number | null, className?: string) => rating ? <p className={cn("flex gap-0.5", className)} role="img" aria-label={`Note : ${rating} sur 5`}>{Array.from({ length: 5 }, (_, k) => <Star key={k} className={cn("size-4", k < rating && "fill-current")} aria-hidden />)}</p> : null;
      const avatar = (name: string, className?: string) => <span className={cn("bg-ink text-brass grid size-10 shrink-0 place-items-center rounded-full font-semibold", className)} aria-hidden>{name.trim().charAt(0).toUpperCase()}</span>;
      const author = (t: (typeof items)[number], muted = "text-muted-foreground") => <figcaption className="flex items-center gap-3 text-sm">{avatar(t.author_name)}<span className="min-w-0"><span className="block font-semibold">{t.author_name}</span>{t.author_context && <span className={cn("block truncate", muted)}>{t.author_context}</span>}</span></figcaption>;
      const card = (t: (typeof items)[number], className?: string) => (
        <figure className={cn("surface-panel cms-lift relative flex h-full flex-col p-6", className)}>
          {stars(t.rating, "text-brass-deep")}
          <blockquote className="mt-4 flex-1 leading-relaxed text-pretty">{t.quote}</blockquote>
          <div className="mt-6 border-t pt-4">{author(t)}</div>
        </figure>
      );
      if (block.variant === "spotlight") {
        const [lead, ...rest] = items;
        return (
          <section id={anchor} aria-labelledby={labelledBy} className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6 sm:py-20">
            <SectionHead id={titleId} title={block.title} />
            <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
              <figure className="cms-reveal cms-cta bg-ink text-paper relative flex flex-col justify-between overflow-hidden rounded-3xl p-8 sm:p-12">
                <Quote className="text-brass/20 absolute -top-2 right-6 size-28" aria-hidden />
                {stars(lead.rating, "text-brass")}
                <blockquote className="relative mt-6 font-serif text-2xl leading-snug text-balance sm:text-3xl">{lead.quote}</blockquote>
                <div className="mt-10">{author(lead, "text-paper/60")}</div>
              </figure>
              {rest.length > 0 && <ul className="cms-stagger grid gap-5">{rest.slice(0, 3).map((t) => <li key={t.id}>{card(t)}</li>)}</ul>}
            </div>
          </section>
        );
      }
      if (block.variant === "masonry") {
        return (
          <section id={anchor} aria-labelledby={labelledBy} className="bg-linen scroll-mt-20 py-16 sm:py-20">
            <div className="mx-auto max-w-7xl px-4 sm:px-6">
              <SectionHead id={titleId} title={block.title} />
              <ul className="gap-5 md:columns-2 lg:columns-3">
                {items.map((t) => <li key={t.id} className="cms-reveal mb-5 break-inside-avoid">{card(t)}</li>)}
              </ul>
            </div>
          </section>
        );
      }
      if (block.variant === "carousel") {
        return (
          <section id={anchor} aria-labelledby={labelledBy} className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6">
            <SectionHead id={titleId} title={block.title} />
            <ul className="cms-reveal flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4">
              {items.map((t) => <li key={t.id} className="w-[min(85vw,24rem)] shrink-0 snap-start">{card(t)}</li>)}
            </ul>
          </section>
        );
      }
      if (block.variant === "bubbles") {
        return (
          <section id={anchor} aria-labelledby={labelledBy} className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6 sm:py-20">
            <SectionHead id={titleId} title={block.title} center />
            <ul className="cms-stagger grid gap-x-6 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
              {items.map((t) => (
                <li key={t.id}>
                  <figure>
                    {/* Speech bubble with a small tail pointing at its author. */}
                    <div className="bg-linen relative rounded-2xl rounded-bl-sm p-6 transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] after:absolute after:-bottom-2 after:left-0 after:size-4 after:bg-[inherit] after:[clip-path:polygon(0_0,100%_0,0_100%)] [@media(hover:hover)]:hover:-rotate-1">
                      {stars(t.rating, "text-brass-deep mb-3")}
                      <blockquote className="leading-relaxed text-pretty">{t.quote}</blockquote>
                    </div>
                    <div className="mt-5 pl-2">{author(t)}</div>
                  </figure>
                </li>
              ))}
            </ul>
          </section>
        );
      }
      if (block.variant === "rating") {
        const rated = items.filter((t) => t.rating);
        const average = rated.length ? rated.reduce((sum, t) => sum + (t.rating ?? 0), 0) / rated.length : 0;
        return (
          <section id={anchor} aria-labelledby={labelledBy} className="bg-linen scroll-mt-20 py-16 sm:py-20">
            <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_2fr] lg:gap-14">
              <div className="cms-reveal lg:sticky lg:top-24 lg:self-start">
                {block.title && <h2 id={titleId} className="text-3xl tracking-[-0.03em] text-balance sm:text-4xl">{block.title}</h2>}
                {average > 0 && (
                  <div className="mt-8">
                    <p className="font-serif text-7xl leading-none tabular-nums">{average.toLocaleString("fr-FR", { maximumFractionDigits: 1 })}<span className="text-muted-foreground text-2xl"> / 5</span></p>
                    {stars(Math.round(average), "text-brass-deep mt-3 [&_svg]:size-5")}
                    <p className="text-muted-foreground mt-2 text-sm">Moyenne de {rated.length} avis publiés</p>
                  </div>
                )}
              </div>
              <ul className="cms-stagger grid gap-5 sm:grid-cols-2">{items.map((t) => <li key={t.id}>{card(t)}</li>)}</ul>
            </div>
          </section>
        );
      }
      if (block.variant === "quotes") {
        return (
          <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="cms-cta bg-ink text-paper scroll-mt-20 py-16 sm:py-24">
            <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
              {block.title && <h2 id={titleId} className="cms-reveal mb-12 text-3xl tracking-[-0.03em] text-balance sm:text-4xl">{block.title}</h2>}
              <ul className="cms-stagger divide-y divide-white/10">
                {items.map((t) => (
                  <li key={t.id} className="cms-reveal py-10 first:pt-0 last:pb-0">
                    <figure>
                      <Quote className="text-brass mx-auto size-8" aria-hidden />
                      <blockquote className="mt-5 font-serif text-2xl leading-snug text-balance sm:text-3xl">{t.quote}</blockquote>
                      {t.rating && <p className="text-brass mt-5 flex justify-center gap-0.5" role="img" aria-label={`Note : ${t.rating} sur 5`}>{Array.from({ length: 5 }, (_, k) => <Star key={k} className={cn("size-4", k < t.rating! && "fill-current")} aria-hidden />)}</p>}
                      <figcaption className="mt-4 text-sm"><span className="font-semibold">{t.author_name}</span>{t.author_context && <span className="text-paper/60"> · {t.author_context}</span>}</figcaption>
                    </figure>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        );
      }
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

export function FaqList({ items, variant = "panel" }: { items: { id: string; question: string; answer: string }[]; variant?: "panel" | "dark" | "boxed" | "numbered" }) {
  const dark = variant === "dark";
  const boxed = variant === "boxed";
  return (
    <div className={cn(boxed ? "space-y-3" : dark ? "divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/[0.03]" : "surface-panel divide-y")}>
      {items.map((q, i) => (
        <details key={q.id} className={cn("cms-faq group px-5 py-4", boxed && "surface-panel open:border-brass/50 transition-colors duration-200")}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 font-medium">
            {variant === "numbered" ? <span className="flex items-baseline gap-4"><span className="text-brass-deep font-serif text-lg tabular-nums" aria-hidden>{String(i + 1).padStart(2, "0")}</span>{q.question}</span> : q.question}
            <span className={cn("text-xl transition-transform duration-200 ease-out group-open:rotate-45", dark ? "text-brass" : "text-brass-deep")} aria-hidden>+</span>
          </summary>
          <RichText source={q.answer} className={cn("mt-3 text-sm", dark ? "text-paper/70" : "text-muted-foreground")} />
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
      {visible.map((block, i) => {
        const view = <BlockView key={block.id} block={block} first={i === 0 && !needsTitle} home={home} />;
        if (!("effect" in block)) return view;
        // Display settings reach every presentation through data attributes read by globals.css; the animated block sizes its own text.
        const sized = block.type !== "animated";
        return <div key={block.id} className="contents" data-effect={block.effect} data-title-size={sized ? block.title_size : undefined} data-text-size={sized ? block.text_size : undefined}>{view}</div>;
      })}
    </div>
  );
}
