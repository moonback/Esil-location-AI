import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, ImageOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CatalogProduct } from "@/lib/data/catalog";
import { formatEuros } from "@/lib/pricing";
import { QuickAdd } from "./quick-add";

export function ProductCard({ product, priority = false }: { product: CatalogProduct; priority?: boolean }) {
  const image = product.product_images[0];
  const href = `/produits/${product.slug}`;

  // Card style comes from <html data-card> (Admin › Apparence); "liste" goes horizontal only when the card itself is ≥ 20rem wide, so narrow carousels stay vertical.
  return (
    <article className="group @container h-full overflow-hidden rounded-2xl border border-border bg-paper shadow-[0_3px_14px_rgba(27,24,18,0.035)] transition-[translate,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover:-translate-y-1 hover:border-brass/60 hover:shadow-[0_16px_38px_rgba(27,24,18,0.09)] motion-reduce:hover:translate-y-0 in-data-[card=epuree]:overflow-visible in-data-[card=epuree]:rounded-none in-data-[card=epuree]:border-0 in-data-[card=epuree]:bg-transparent in-data-[card=epuree]:shadow-none in-data-[card=epuree]:hover:shadow-none in-data-[card=centree]:rounded-[1.75rem] in-data-[card=sombre]:border-ink in-data-[card=sombre]:bg-ink in-data-[card=vitrine]:rounded-3xl in-data-[card=vitrine]:border-transparent in-data-[card=vitrine]:bg-linen in-data-[card=vitrine]:shadow-none">
     <div className="flex h-full flex-col in-data-[card=liste]:@[20rem]:flex-row">
      <Link href={href} className="relative block aspect-[5/4] overflow-hidden bg-[#ffffff] in-data-[card=compacte]:aspect-square in-data-[card=epuree]:rounded-2xl in-data-[card=epuree]:border in-data-[card=epuree]:border-border in-data-[card=liste]:@[20rem]:w-[38%] in-data-[card=liste]:@[20rem]:max-w-72 in-data-[card=liste]:@[20rem]:shrink-0 in-data-[card=liste]:@[20rem]:self-center in-data-[card=grande]:aspect-[16/10] in-data-[card=centree]:m-2.5 in-data-[card=centree]:rounded-[1.25rem] in-data-[card=vitrine]:m-2.5 in-data-[card=vitrine]:rounded-2xl in-data-[card=vitrine]:shadow-[0_4px_16px_rgba(27,24,18,0.06)]" tabIndex={-1} aria-hidden>
        {image ? (
          <Image
            src={image.url}
            alt=""
            fill
            sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 100vw"
            priority={priority}
            className="object-contain transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.03]"
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center">
            <ImageOff className="size-9 text-sand" />
          </div>
        )}
        <span className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/15 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
        {product.is_featured && (
          <span className="absolute left-3 top-3 rounded-full border border-white/50 bg-paper/95 px-3 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-brass-deep shadow-sm backdrop-blur">
            Sélection
          </span>
        )}
        <span className="absolute bottom-3 right-3 grid size-9 translate-y-2 place-items-center rounded-full bg-paper text-ink opacity-0 shadow-lg transition-[opacity,translate] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-y-0 group-hover:opacity-100">
          <ArrowUpRight className="size-4" aria-hidden />
        </span>
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-3 sm:gap-2.5 sm:p-5 in-data-[card=compacte]:sm:gap-2 in-data-[card=compacte]:sm:p-3.5 in-data-[card=epuree]:px-1 in-data-[card=epuree]:pb-0 in-data-[card=epuree]:sm:px-1 in-data-[card=epuree]:sm:pb-0 in-data-[card=liste]:@[20rem]:justify-center in-data-[card=grande]:sm:p-6 in-data-[card=centree]:items-center in-data-[card=centree]:pt-1 in-data-[card=centree]:text-center in-data-[card=vitrine]:pt-1.5 in-data-[card=vitrine]:sm:pt-2">
        {product.categories && <p className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-taupe in-data-[card=compacte]:hidden in-data-[card=epuree]:hidden in-data-[card=sombre]:text-white/60">{product.categories.name}</p>}
        <h3 className="font-sans text-sm sm:text-[0.98rem] font-semibold leading-snug tracking-[-0.015em] text-ink-soft in-data-[card=grande]:sm:text-lg in-data-[card=sombre]:text-white">
          <Link href={href} className="transition-colors hover:text-brass-deep in-data-[card=sombre]:hover:text-brass">{product.name}</Link>
        </h3>
        <div className="mt-1 flex items-baseline gap-1.5 in-data-[card=centree]:justify-center">
          {product.daily_price_cents > 0 ? (
            <>
              <span className="text-[1.08rem] font-semibold tracking-[-0.025em] text-brass-deep in-data-[card=grande]:sm:text-xl in-data-[card=sombre]:text-brass">{formatEuros(product.daily_price_cents).replace(/,00(?=\s*€)/, "")}</span>
              <span className="text-xs text-taupe in-data-[card=sombre]:text-white/70">TTC / jour</span>
            </>
          ) : (
            <span className="text-[1.08rem] font-semibold tracking-[-0.025em] text-brass-deep in-data-[card=sombre]:text-brass">Sur devis</span>
          )}
        </div>
        <p className="flex items-center gap-2 text-xs text-taupe in-data-[card=compacte]:hidden in-data-[card=epuree]:hidden in-data-[card=centree]:justify-center in-data-[card=sombre]:text-white/70">
          <span className={product.stock_quantity > 0 ? "size-1.5 shrink-0 rounded-full bg-emerald-600" : "size-1.5 shrink-0 rounded-full bg-brass/80"} />
          {product.stock_quantity > 0 ? <span>Stock disponible<span className="hidden sm:inline"> — confirmation au devis</span></span> : "Disponibilité à confirmer"}
        </p>
        <div className="mt-auto flex flex-wrap gap-2 border-t border-muted pt-3 sm:pt-4 in-data-[card=epuree]:border-t-0 in-data-[card=epuree]:pt-1 in-data-[card=epuree]:sm:pt-1 in-data-[card=liste]:@[20rem]:mt-3 in-data-[card=liste]:@[20rem]:max-w-sm in-data-[card=centree]:w-full in-data-[card=centree]:justify-center in-data-[card=sombre]:border-white/10 in-data-[card=vitrine]:border-border">
          {product.daily_price_cents > 0 ? (
            <QuickAdd
              product={{
                productId: product.id,
                slug: product.slug,
                name: product.name,
                imageUrl: image?.url ?? null,
                dailyPriceCents: product.daily_price_cents,
                stock: product.stock_quantity,
                degressive: product.degressive_pricing ?? true,
              }}
            />
          ) : (
            <Button asChild size="sm" className="flex-1 rounded-full text-xs">
              <Link href={`${href}#product-cta`}>Demander un devis</Link>
            </Button>
          )}
          {/* Hidden in the 2-column phone grid: image and title already link to the product. */}
          <Button asChild variant="outline" size="sm" className="hidden rounded-full sm:inline-flex border-input px-4 text-xs hover:border-brass/80 hover:bg-linen in-data-[card=compacte]:sm:hidden in-data-[card=sombre]:border-white/25 in-data-[card=sombre]:bg-transparent in-data-[card=sombre]:text-white in-data-[card=sombre]:hover:bg-white/10 in-data-[card=sombre]:hover:text-white">
            <Link href={href}>Découvrir</Link>
          </Button>
        </div>
      </div>
     </div>
    </article>
  );
}