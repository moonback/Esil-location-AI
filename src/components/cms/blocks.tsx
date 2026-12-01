import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, Check, Headset, MapPin, MessagesSquare, PackageCheck, Quote, ShieldCheck, Sparkles, Star, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CategoryIcon } from "@/components/product/category-icon";
import { ProductCard } from "@/components/product/product-card";
import type { Block, CmsImage } from "@/lib/cms/schema";
import { parseRichText, type Inline } from "@/lib/cms/rich-text";
import { getCategoryTree, getProductSelection, getProductsByIds } from "@/lib/data/catalog";
import { getFaq, getTestimonials } from "@/lib/data/cms";
import { cn } from "@/lib/utils";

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

function SectionHead({ id, title, link }: { id: string; title: string; link?: { label: string; href: string } }) {
  if (!title && !link?.label) return null;
  return (
    <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
      {title && <h2 id={id} className="text-[1.8rem] tracking-[-0.03em] sm:text-4xl">{title}</h2>}
      {link?.label && link.href && <Link href={link.href} className="hover:text-brass-deep flex items-center gap-1 text-sm">{link.label} <ArrowRight className="size-4" /></Link>}
    </div>
  );
}

async function BlockView({ block, first, home }: { block: Block; first: boolean; home: boolean }) {
  const anchor = block.anchor || undefined;
  const titleId = `b-${block.id}`;
  switch (block.type) {
    case "hero":
      return (
        <section id={anchor} className={cn("cms-hero bg-ink relative isolate scroll-mt-20 overflow-hidden", home ? "min-h-[29rem] sm:min-h-[34rem] lg:min-h-[37rem]" : "min-h-[34rem] sm:min-h-[40rem]")}>
          {block.image && <Picture image={block.image} sizes="100vw" priority={first} className="cms-hero__image -z-20 opacity-60" />}
          <div className="cms-hero__shade absolute inset-0 -z-10" aria-hidden />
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

    case "text":
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className={cn("mx-auto max-w-7xl scroll-mt-20 px-4 sm:px-6", home ? "py-14 sm:py-16 lg:py-20" : "py-16", block.image && "grid items-center gap-10 lg:grid-cols-2")}>
          {block.image && (
            <div className={cn("relative aspect-[4/3] overflow-hidden rounded-lg", block.image_side === "right" && "lg:order-2")}>
              <Picture image={block.image} sizes="(min-width: 1024px) 50vw, 100vw" />
            </div>
          )}
          <div className={cn(!block.image && "mx-auto max-w-3xl")}>
            {block.eyebrow && <p className="text-brass-deep text-sm font-medium">{block.eyebrow}</p>}
            {block.title && <h2 id={titleId} className="mt-2 text-3xl sm:text-4xl">{block.title}</h2>}
            {block.body && <RichText source={block.body} className="text-muted-foreground mt-6 max-w-prose" />}
            {block.cta_label && block.cta_href && <Button asChild size="lg" className="mt-8"><Link href={block.cta_href}>{block.cta_label}</Link></Button>}
          </div>
        </section>
      );

    case "custom": {
      const surface = block.variant === "dark" ? "bg-ink text-paper" : block.variant === "soft" ? "bg-linen" : "bg-white";
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className={`${surface} scroll-mt-20 py-16`}>
          <div className={cn("mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6", block.image && "lg:grid-cols-2")}>
            {block.image && <div className={cn("relative aspect-[4/3] overflow-hidden rounded-lg", block.image_side === "right" && "lg:order-2")}><Picture image={block.image} sizes="(min-width: 1024px) 50vw, 100vw" /></div>}
            <div className={cn(!block.image && "mx-auto max-w-3xl")}>
              {block.eyebrow && <p className="text-brass-deep mb-2 text-sm font-medium">{block.eyebrow}</p>}
              {block.title && <h2 id={titleId} className="text-3xl sm:text-4xl">{block.title}</h2>}
              {block.body && <RichText source={block.body} className={cn("mt-6 max-w-prose", block.variant === "dark" ? "text-paper/75" : "text-muted-foreground")} />}
              {block.cta_label && block.cta_href && <Button asChild size="lg" className="mt-8"><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button>}
            </div>
          </div>
        </section>
      );
    }

    case "image":
      return (
        <figure id={anchor} className="mx-auto max-w-5xl scroll-mt-20 px-4 py-10 sm:px-6">
          <div className="relative aspect-[16/9] overflow-hidden rounded-lg"><Picture image={block.image} sizes="(min-width: 1024px) 64rem, 100vw" priority={first} /></div>
          {block.caption && <figcaption className="text-muted-foreground mt-3 text-center text-sm">{block.caption}</figcaption>}
        </figure>
      );

    case "gallery":
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6">
          <SectionHead id={titleId} title={block.title} />
          <ul className="grid grid-cols-2 gap-4 lg:grid-cols-3">
            {block.images.map((img, i) => (
              <li key={i} className="relative aspect-square overflow-hidden rounded-2xl"><Picture image={img} sizes="(min-width: 1024px) 33vw, 50vw" /></li>
            ))}
          </ul>
        </section>
      );

    case "cta":
      return (
        <section id={anchor} aria-labelledby={titleId} className={cn("bg-ink text-paper scroll-mt-20", home ? "py-12 sm:py-14" : "py-16")}>
          <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
            <h2 id={titleId} className="text-3xl sm:text-4xl">{block.title}</h2>
            {block.text && <p className="text-paper/75 mt-4 text-lg">{block.text}</p>}
            {block.cta_label && block.cta_href && <Button asChild size="lg" className="mt-8"><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button>}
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
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{products.map((p) => <ProductCard key={p.id} product={p} />)}</div>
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
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className={cn("mx-auto max-w-7xl scroll-mt-20 px-4 sm:px-6", home ? "py-12 sm:py-14 lg:py-16" : "py-16")}>
          <SectionHead id={titleId} title={block.title} link={{ label: block.link_label, href: block.link_href }} />
          <ul className={cn("grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6", home && "gap-3 sm:gap-4")}>
            {categories.map((c) => (
              <li key={c.id}>
                <Link href={`/catalogue?categorie=${c.slug}`} className={cn("group block overflow-hidden rounded-xl border border-border/70 bg-white shadow-[0_8px_24px_rgba(27,24,18,0.035)] transition-all duration-300 hover:-translate-y-1 hover:border-brass/60 hover:shadow-[0_18px_36px_rgba(27,24,18,0.09)]", home && "rounded-2xl")}>
                  <div className={cn("bg-linen relative aspect-[4/3] overflow-hidden", home && "aspect-[5/4] sm:aspect-[4/5]")}>
                    {c.image_url ? <Image src={c.image_url} alt="" fill sizes="(min-width: 1024px) 16vw, 50vw" className="object-cover transition-transform duration-700 group-hover:scale-110" /> : <div className="grid h-full place-items-center bg-[radial-gradient(ellipse_at_center,var(--color-card),var(--color-linen))]"><CategoryIcon slug={c.slug} className="size-12 text-brass/70" /></div>}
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
              {block.title && <h2 id={titleId} className={cn("text-center", home ? "mb-9 text-2xl sm:mb-10 sm:text-3xl" : "mb-12 text-3xl")}>{block.title}</h2>}
              <ol className={cn("relative grid gap-8 sm:grid-cols-2 lg:grid-cols-4", home && "lg:gap-10")}>
                {block.items.map((step, i) => (
                  <li key={i} className={cn("relative text-center", home && "px-3")}>
                    <span className="bg-brass text-ink mx-auto grid size-10 place-items-center rounded-full font-bold" aria-hidden>{i + 1}</span>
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
        <section id={anchor} aria-label={block.title || undefined} className={cn("scroll-mt-20 border-b bg-white", home && "border-t border-border/60")}>
          <ul className={cn("mx-auto grid max-w-7xl gap-6 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4", home && "gap-5 py-8 lg:py-9")}>
            {block.items.map(({ icon, title, text }, i) => {
              const Icon = ICONS[icon];
              return (
                <li key={i} className="flex items-start gap-3">
                  <Icon className="text-brass mt-0.5 size-6 shrink-0" aria-hidden />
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
            {block.title && <SectionHead id={titleId} title={block.title} />}
            {block.text && <p className="text-muted-foreground mb-8 max-w-3xl leading-7">{block.text}</p>}
            <div className="grid items-stretch gap-5 lg:grid-cols-[1.05fr_0.95fr]">
              <div className="surface-panel relative min-h-72 overflow-hidden">
                {block.map ? <><Picture image={block.map} sizes="(min-width: 1024px) 50vw, 100vw" /><span className="absolute inset-0 bg-gradient-to-t from-ink/55 via-transparent to-transparent" aria-hidden /></> : (
                  <div className="flex h-full min-h-72 flex-col items-center justify-center gap-4 bg-[radial-gradient(ellipse_at_center,var(--color-sand)_0%,var(--color-card)_72%)] p-8 text-center">
                    <span className="grid size-14 place-items-center rounded-full bg-ink text-brass"><MapPin className="size-7" /></span>
                    <p className="eyebrow">Notre zone d’intervention</p>
                    <div className="flex max-w-lg flex-wrap justify-center gap-2">{block.areas.slice(0, 8).map((area, i) => <span key={i} className="rounded-full border border-border bg-card/90 px-3 py-1.5 text-xs font-medium text-foreground">{area.city}</span>)}</div>
                  </div>
                )}
                {block.map && block.map_caption && <p className="absolute inset-x-0 bottom-0 p-5 text-sm font-medium text-white">{block.map_caption}</p>}
              </div>
              <div className="surface-panel flex flex-col p-6 sm:p-8">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-linen text-brass-deep"><Truck className="size-5" /></span>
                  <h3 className="text-xl">Nos secteurs de livraison</h3>
                </div>
                <ul className="mt-6 grid gap-2 sm:grid-cols-2">
                  {block.areas.map((area, i) => <li key={i} className="flex min-w-0 items-start gap-3 rounded-xl bg-muted/70 p-3"><MapPin className="mt-0.5 size-4 shrink-0 text-brass-deep" /><span className="min-w-0 text-sm"><strong className="block">{area.city}</strong>{area.department && <span className="text-muted-foreground">{area.department}</span>}</span></li>)}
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
            {block.title && <SectionHead id={titleId} title={block.title} />}
            {block.text && <p className="text-muted-foreground mb-8 max-w-3xl leading-7">{block.text}</p>}
            <div className="grid items-stretch gap-5 md:grid-cols-2 lg:grid-cols-3">
              {prepared.map((item, i) => (
                <article key={i} className="surface-panel group flex h-full flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:border-brass/50 hover:shadow-[0_16px_38px_rgba(27,24,18,0.08)]">
                  <div className="p-6 pb-5">
                    <div className="flex items-start gap-3">
                      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-ink text-brass"><PackageCheck className="size-5" /></span>
                      <div className="min-w-0"><p className="eyebrow mb-1">Formule {String(i + 1).padStart(2, "0")}</p><h3 className="text-xl">{item.name}</h3></div>
                    </div>
                    {item.description && <p className="text-muted-foreground mt-4 text-sm leading-6">{item.description}</p>}
                    {item.indicative_price && <p className="mt-5 inline-flex rounded-full bg-linen px-3 py-1.5 text-sm font-semibold text-brass-deep">{item.indicative_price}</p>}
                  </div>
                  <div className="mx-6 border-t border-border" />
                  <div className="flex flex-1 flex-col p-6 pt-5">
                    <p className="eyebrow mb-3">Matériel inclus</p>
                    {item.products.length > 0 ? <ul className="space-y-3">{item.products.map((product) => <li key={product.id} className="flex items-start justify-between gap-3 text-sm"><Link href={"/produits/" + product.slug} className="font-medium transition-colors hover:text-brass-deep hover:underline hover:underline-offset-4">{product.name}</Link><span className="shrink-0 text-xs tabular-nums text-muted-foreground">{(product.daily_price_cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" })} / jour</span></li>)}</ul> : <p className="text-muted-foreground text-sm leading-6">La sélection de matériel sera précisée avec notre équipe.</p>}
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
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {block.items.map(({ icon, title, text }, i) => { const Icon = ICONS[icon]; return <li key={i} className="surface-panel h-full p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-brass/50 hover:shadow-[0_12px_30px_rgba(27,24,18,0.07)]"><span className="grid size-11 place-items-center rounded-xl bg-ink text-brass"><Icon className="size-5" aria-hidden /></span><h3 className="mt-4 font-sans font-semibold">{title}</h3>{text && <p className="text-muted-foreground mt-2 text-sm leading-6">{text}</p>}</li>; })}
            </ul>
          </div>
        </section>
      );

    case "beforeAfter":
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="bg-linen scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            {block.title && <SectionHead id={titleId} title={block.title} />}
            {block.text && <p className="text-muted-foreground mb-8 max-w-3xl leading-7">{block.text}</p>}
            <div className="grid gap-5 md:grid-cols-2">
              <figure className="surface-panel overflow-hidden p-3">
                <div className="bg-card relative aspect-[4/3] overflow-hidden rounded-lg">{block.before_image ? <Picture image={block.before_image} sizes="(min-width: 768px) 50vw, 100vw" /> : <div className="text-muted-foreground grid h-full place-items-center text-sm">Photo avant à ajouter</div>}</div>
                <figcaption className="px-2 pt-3 text-sm font-medium">{block.before_caption || "Avant"}</figcaption>
              </figure>
              <figure className="surface-panel overflow-hidden p-3">
                <div className="bg-card relative aspect-[4/3] overflow-hidden rounded-lg">{block.after_image ? <Picture image={block.after_image} sizes="(min-width: 768px) 50vw, 100vw" /> : <div className="text-muted-foreground grid h-full place-items-center text-sm">Photo après à ajouter</div>}</div>
                <figcaption className="px-2 pt-3 text-sm font-medium">{block.after_caption || "Après"}</figcaption>
              </figure>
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
            {block.title && <SectionHead id={titleId} title={block.title} />}
            {block.text && <p className="text-muted-foreground mb-8 max-w-3xl leading-7">{block.text}</p>}
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{products.map((product) => <ProductCard key={product.id} product={product} />)}</div>
            {block.cta_label && block.cta_href && <div className="mt-8 text-center"><Button asChild size="lg" variant="outline"><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button></div>}
          </div>
        </section>
      );
    }

    case "process":
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="bg-ink text-paper scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            {block.title && <h2 id={titleId} className="text-center text-3xl sm:text-4xl">{block.title}</h2>}
            {block.text && <p className="text-paper/70 mx-auto mt-4 max-w-2xl text-center leading-7">{block.text}</p>}
            <ol className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {block.items.map((item, i) => {
                const Icon = ICONS[item.icon];
                return <li key={i} className="relative rounded-2xl border border-white/10 bg-white/[0.04] p-6">
                  <div className="flex items-center justify-between"><span className="text-brass text-sm font-semibold tracking-widest">ÉTAPE {String(i + 1).padStart(2, "0")}</span><Icon className="text-brass size-5" aria-hidden /></div>
                  <h3 className="mt-5 font-sans text-lg font-semibold">{item.title}</h3>
                  {item.text && <p className="text-paper/70 mt-2 text-sm leading-6">{item.text}</p>}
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
            {block.title && <SectionHead id={titleId} title={block.title} />}
            {block.text && <p className="text-muted-foreground mb-8 max-w-3xl leading-7">{block.text}</p>}
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {block.items.map((item, i) => {
                const Icon = ICONS[item.icon];
                return <li key={i} className="surface-panel h-full p-6 transition-all duration-300 hover:-translate-y-0.5 hover:border-brass/50">
                  <span className="grid size-11 place-items-center rounded-xl bg-ink text-brass"><Icon className="size-5" aria-hidden /></span>
                  <h3 className="mt-4 font-sans text-lg font-semibold">{item.title}</h3>
                  {item.text && <p className="text-muted-foreground mt-2 text-sm leading-6">{item.text}</p>}
                </li>;
              })}
            </ul>
            {block.cta_label && block.cta_href && <div className="mt-8"><Button asChild size="lg"><Link href={block.cta_href}>{block.cta_label} <ArrowRight /></Link></Button></div>}
          </div>
        </section>
      );

    case "testimonials": {
      const items = await getTestimonials(block.limit);
      if (!items.length) return null;
      return (
        <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className="bg-linen scroll-mt-20 py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHead id={titleId} title={block.title} />
            <ul className="grid gap-5 md:grid-cols-3">
              {items.map((t) => (
                <li key={t.id}>
                  <figure className="flex h-full flex-col rounded-lg border bg-white p-6">
                    <Quote className="text-brass size-6" aria-hidden />
                    {t.rating && <p className="text-brass mt-3 text-sm" role="img" aria-label={`Note : ${t.rating} sur 5`}>{"★".repeat(t.rating)}{"☆".repeat(5 - t.rating)}</p>}
                    <blockquote className="mt-3 flex-1 leading-relaxed">{t.quote}</blockquote>
                    <figcaption className="mt-4 text-sm"><span className="font-semibold">{t.author_name}</span>{t.author_context && <span className="text-muted-foreground"> · {t.author_context}</span>}</figcaption>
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
    <div className="divide-y rounded-lg border bg-white">
      {items.map((q) => (
        <details key={q.id} className="group px-5 py-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
            {q.question}
            <span className="text-brass text-xl transition-transform group-open:rotate-45" aria-hidden>+</span>
          </summary>
          <RichText source={q.answer} className="text-muted-foreground mt-3 text-sm" />
        </details>
      ))}
    </div>
  );
}

/** Renders a page's blocks, adding an h1 from `title` when the page does not open with a hero. */
export function Blocks({ blocks, title, home = false }: { blocks: Block[]; title?: string; home?: boolean }) {
  const needsTitle = !!title && blocks[0]?.type !== "hero";
  return (
    <div className={home ? "cms-home" : undefined}>
      {needsTitle && <h1 className="mx-auto max-w-7xl px-4 pt-12 text-4xl sm:px-6 sm:text-5xl">{title}</h1>}
      {blocks.map((block, i) => <BlockView key={block.id} block={block} first={i === 0 && !needsTitle} home={home} />)}
    </div>
  );
}
