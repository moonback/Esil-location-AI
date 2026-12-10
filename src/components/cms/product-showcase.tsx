import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RichText } from "@/components/cms/rich-text";
import type { Block } from "@/lib/cms/schema";
import type { CatalogProduct } from "@/lib/data/catalog";
import { formatEuros } from "@/lib/pricing";
import { cn } from "@/lib/utils";

type ShowcaseBlock = Extract<Block, { type: "productShowcase" }>;

function ProductImage({ product, sizes = "100vw", className }: { product: CatalogProduct; sizes?: string; className?: string }) {
  const image = product.product_images[0];
  return (
    <div className={cn("cms-product-showcase__media relative aspect-[5/4] rounded-[1.5rem]", className)}>
      {image ? <Image src={image.url} alt={image.alt ?? product.name} fill sizes={sizes} className="object-contain p-5 transition-transform duration-700" /> : <div className="absolute inset-0 grid place-items-center"><Package className="size-14 text-[#b8ad99]" /></div>}
      {product.is_featured && <span className="absolute left-4 top-4 rounded-full border border-white/60 bg-white/90 px-3 py-1 text-[.62rem] font-semibold uppercase tracking-[.14em] text-[#806126] shadow-sm backdrop-blur">Sélection</span>}
    </div>
  );
}

function ProductDetails({ block, product, titleId, dark = false, centered = false }: { block: ShowcaseBlock; product: CatalogProduct; titleId: string; dark?: boolean; centered?: boolean }) {
  const href = block.cta_href || `/produits/${product.slug}`;
  return (
    <div className={cn("cms-reveal flex flex-col justify-center", centered && "items-center text-center")}>
      {block.eyebrow && <p className={cn("cms-product-showcase__eyebrow mb-4", dark && "text-brass")}>{block.eyebrow}</p>}
      {block.title && <h2 id={titleId} className="cms-product-showcase__title text-3xl leading-[1.05] sm:text-5xl">{block.title}</h2>}
      {block.text && <RichText source={block.text} className={cn("mt-5 max-w-xl leading-7", dark ? "text-paper/70" : "text-muted-foreground")} />}
      <div className="mt-7">
        {product.categories && <p className={cn("text-xs font-semibold uppercase tracking-[.14em]", dark ? "text-brass" : "text-brass-deep")}>{product.categories.name}</p>}
        <p className="mt-1 text-xl font-semibold tracking-tight">{product.name}</p>
        <p className={cn("mt-2 font-serif text-3xl", dark ? "text-brass" : "text-brass-deep")}>{product.daily_price_cents > 0 ? <>{formatEuros(product.daily_price_cents).replace(/,00(?=\s*€)/, "")}<span className={cn("ml-2 font-sans text-xs", dark ? "text-paper/60" : "text-muted-foreground")}>TTC / jour</span></> : "Sur devis"}</p>
        <p className={cn("mt-2 flex items-center gap-2 text-xs", dark ? "text-paper/55" : "text-muted-foreground")}><span className={cn("size-1.5 rounded-full", product.stock_quantity > 0 ? "bg-emerald-500" : "bg-brass")} />{product.stock_quantity > 0 ? "Stock disponible — confirmation au devis" : "Disponibilité à confirmer"}</p>
      </div>
      <Button asChild size="lg" className="cms-product-showcase__cta mt-7 w-fit rounded-full">
        <Link href={href}>{block.cta_label || "Découvrir le produit"} <ArrowUpRight className="ml-1 size-4" /></Link>
      </Button>
    </div>
  );
}

export function ProductShowcase({ block, product, anchor, titleId }: { block: ShowcaseBlock; product: CatalogProduct; anchor?: string; titleId: string }) {
  const variant = block.variant;
  const details = <ProductDetails block={block} product={product} titleId={titleId} dark={variant === "immersive" || variant === "orbit"} />;
  const root = "cms-product-showcase scroll-mt-20 overflow-hidden py-16 sm:py-24";
  const mediaLink = <Link href={`/produits/${product.slug}`} aria-label={`Voir ${product.name}`} className="block"><ProductImage product={product} /></Link>;
  const posterMediaLink = <Link href={`/produits/${product.slug}`} aria-label={`Voir ${product.name}`} className="block h-full"><ProductImage product={product} className="!aspect-auto h-full rounded-none" /></Link>;

  if (variant === "split") return <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className={cn(root, "bg-linen")}><div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16"><div className="cms-reveal">{mediaLink}</div>{details}</div></section>;
  if (variant === "reverse") return <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className={cn(root, "bg-white")}><div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16"><div className="cms-reveal lg:order-2">{mediaLink}</div>{details}</div></section>;
  if (variant === "immersive") return <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className={cn(root, "cms-product-showcase--immersive")}><div className="cms-product-showcase__halo left-1/4 top-0" aria-hidden /><div className="relative z-10 mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1.1fr_.9fr] lg:gap-16"><div className="cms-reveal">{mediaLink}</div>{details}</div></section>;
  if (variant === "editorial") return <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className={cn(root, "bg-[#f3efe7]")}><div className="mx-auto max-w-7xl px-4 sm:px-6"><div className="grid items-end gap-8 lg:grid-cols-[.8fr_1.2fr]"><div className="cms-reveal"><p className="font-serif text-[clamp(5rem,16vw,13rem)] leading-[.72] text-brass/50">01</p>{details}</div><div className="cms-reveal lg:pl-10">{mediaLink}</div></div></div></section>;
  if (variant === "frame") return <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className={cn(root, "bg-linen")}><div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2"><div className="cms-reveal relative p-4 sm:p-7"><span className="border-brass/50 absolute inset-0 translate-x-3 translate-y-3 rounded-[2rem] border" aria-hidden />{mediaLink}</div>{details}</div></section>;
  if (variant === "floating") return <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className={cn(root, "bg-[#eee9df]")}><div className="mx-auto grid max-w-7xl items-center gap-0 px-4 sm:px-6 lg:grid-cols-[1.1fr_.9fr]"><div className="cms-reveal">{mediaLink}</div><div className="cms-product-showcase__panel cms-reveal relative z-10 -mt-8 rounded-[1.5rem] p-6 sm:p-10 lg:-ml-16 lg:mt-0">{details}</div></div></section>;
  if (variant === "poster") return <section id={anchor} aria-labelledby={titleId} className={cn(root, "cms-product-showcase--poster bg-ink text-paper")}><div className="mx-auto max-w-7xl px-4 sm:px-6"><div className="relative overflow-hidden rounded-[2rem]"><div className="cms-reveal relative aspect-[4/5] sm:aspect-[21/9]">{posterMediaLink}</div><div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 p-6 sm:p-12"><p className="cms-product-showcase__eyebrow">{block.eyebrow || "À LA UNE"}</p><h2 id={titleId} className="cms-product-showcase__title mt-3 max-w-3xl text-4xl sm:text-6xl">{block.title || product.name}</h2><p className="mt-3 text-lg text-white/85">{product.name} · {product.daily_price_cents > 0 ? `${formatEuros(product.daily_price_cents)} / jour` : "Sur devis"}</p></div><Link href={`/produits/${product.slug}`} className="absolute inset-0 z-20" aria-label={`Découvrir ${product.name}`} /></div></div></section>;
  if (variant === "minimal") return <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className={cn(root, "bg-white")}><div className="mx-auto grid max-w-7xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-[.7fr_1.3fr]"><div className="cms-reveal order-2 lg:order-1">{details}</div><div className="cms-reveal order-1 lg:order-2">{mediaLink}</div></div></section>;
  if (variant === "orbit") return <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className={cn(root, "bg-[#17140e] text-paper")}><div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-2"><div className="cms-reveal relative grid place-items-center p-4"><div className="cms-product-showcase__halo" aria-hidden /><div className="relative z-10 w-full max-w-xl">{mediaLink}</div><span className="border-brass/35 pointer-events-none absolute inset-[8%] rounded-full border" aria-hidden /></div><ProductDetails block={block} product={product} titleId={titleId} dark centered /></div></section>;
  return <section id={anchor} aria-labelledby={block.title ? titleId : undefined} className={cn(root, "cms-product-showcase--banner bg-linen")}><div className="mx-auto grid max-w-7xl items-center gap-6 rounded-[2rem] px-4 sm:px-6 lg:grid-cols-[.8fr_1.2fr]"><div className="cms-reveal order-2 lg:order-1">{details}</div><div className="cms-reveal order-1 lg:order-2">{mediaLink}</div></div></section>;
}
