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

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#e9e4da] bg-[#fffefa] shadow-[0_3px_14px_rgba(27,24,18,0.035)] transition-[translate,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover:-translate-y-1 hover:border-[#d8c69f] hover:shadow-[0_16px_38px_rgba(27,24,18,0.09)]">
      <Link href={href} className="relative block aspect-[5/4] overflow-hidden bg-[#ffffff]" tabIndex={-1} aria-hidden>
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
            <ImageOff className="size-9 text-[#c8bdab]" />
          </div>
        )}
        <span className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/15 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
        {product.is_featured && (
          <span className="absolute left-3 top-3 rounded-full border border-white/50 bg-[#fffefa]/95 px-3 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-[#806126] shadow-sm backdrop-blur">
            Sélection
          </span>
        )}
        <span className="absolute bottom-3 right-3 grid size-9 translate-y-2 place-items-center rounded-full bg-[#fffefa] text-[#17140e] opacity-0 shadow-lg transition-[opacity,translate] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-y-0 group-hover:opacity-100">
          <ArrowUpRight className="size-4" aria-hidden />
        </span>
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-3 sm:gap-2.5 sm:p-5">
        {product.categories && <p className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-[#8a806f]">{product.categories.name}</p>}
        <h3 className="font-sans text-sm sm:text-[0.98rem] font-semibold leading-snug tracking-[-0.015em] text-[#211f1a]">
          <Link href={href} className="transition-colors hover:text-[#806126]">{product.name}</Link>
        </h3>
        <div className="mt-1 flex items-baseline gap-1.5">
          {product.daily_price_cents > 0 ? (
            <>
              <span className="text-[1.08rem] font-semibold tracking-[-0.025em] text-[#806126]">{formatEuros(product.daily_price_cents).replace(/,00(?=\s*€)/, "")}</span>
              <span className="text-xs text-[#8a847a]">TTC / jour</span>
            </>
          ) : (
            <span className="text-[1.08rem] font-semibold tracking-[-0.025em] text-[#806126]">Sur devis</span>
          )}
        </div>
        <p className="flex items-center gap-2 text-xs text-[#777166]">
          <span className={product.stock_quantity > 0 ? "size-1.5 shrink-0 rounded-full bg-emerald-600" : "size-1.5 shrink-0 rounded-full bg-[#b49a68]"} />
          {product.stock_quantity > 0 ? <span>Stock disponible<span className="hidden sm:inline"> — confirmation au devis</span></span> : "Disponibilité à confirmer"}
        </p>
        <div className="mt-auto flex flex-wrap gap-2 border-t border-[#eee9df] pt-3 sm:pt-4">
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
          <Button asChild variant="outline" size="sm" className="hidden rounded-full sm:inline-flex border-[#ded7ca] px-4 text-xs hover:border-[#bda36d] hover:bg-[#f7f3e9]">
            <Link href={href}>Découvrir</Link>
          </Button>
        </div>
      </div>
    </article>
  );
}