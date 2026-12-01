import Image from "next/image";
import Link from "next/link";
import { ImageOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CatalogProduct } from "@/lib/data/catalog";
import { formatEuros } from "@/lib/pricing";
import { QuickAdd } from "./quick-add";

export function ProductCard({ product, priority = false }: { product: CatalogProduct; priority?: boolean }) {
  const image = product.product_images[0];
  const href = `/produits/${product.slug}`;

  return (
    <article className="group flex flex-col overflow-hidden rounded-lg border bg-white shadow-[0_1px_2px_rgba(15,14,12,0.06)] transition-shadow hover:shadow-[0_8px_24px_rgba(15,14,12,0.10)]">
      <Link href={href} className="bg-linen relative block aspect-[4/3] overflow-hidden" tabIndex={-1} aria-hidden>
        {image ? (
          <Image
            src={image.url}
            alt=""
            fill
            sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 100vw"
            priority={priority}
            className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <ImageOff className="text-sand absolute inset-0 m-auto size-8" />
        )}
        {product.is_featured && (
          <span className="bg-brass text-ink absolute top-3 left-3 rounded px-2 py-0.5 text-[11px] font-semibold">Populaire</span>
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        {product.categories && <p className="text-muted-foreground text-xs">{product.categories.name}</p>}
        <h3 className="font-sans text-base leading-snug font-semibold">
          <Link href={href} className="hover:text-brass-deep">{product.name}</Link>
        </h3>
        <p className="text-sm">
          <span className="text-brass-deep text-base font-bold">{formatEuros(product.daily_price_cents)}</span>
          <span className="text-muted-foreground"> / jour</span>
        </p>
        <p className="text-muted-foreground text-xs">
          {product.stock_quantity > 0 ? `${product.stock_quantity} en stock` : "Sur demande"}
        </p>
        <div className="mt-auto flex gap-2 pt-3">
          <QuickAdd
            product={{
              productId: product.id,
              slug: product.slug,
              name: product.name,
              imageUrl: image?.url ?? null,
              dailyPriceCents: product.daily_price_cents,
              stock: product.stock_quantity,
            }}
          />
          <Button asChild variant="outline" size="sm">
            <Link href={href}>Voir le produit</Link>
          </Button>
        </div>
      </div>
    </article>
  );
}
