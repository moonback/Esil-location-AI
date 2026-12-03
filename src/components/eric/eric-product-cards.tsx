"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Package, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import type { ProductPreview } from "@/app/api/produits/apercu/route";
import { cartActions, useCart } from "@/components/cart/use-cart";
import { QuickAdd } from "@/components/product/quick-add";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const euros = (cents: number) => (cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

// One request per set of slugs for the page's lifetime: re-renders and re-mounts reuse it.
const previews = new Map<string, Promise<ProductPreview[]>>();
function loadPreviews(key: string) {
  if (!previews.has(key)) {
    previews.set(key, fetch(`/api/produits/apercu?slugs=${encodeURIComponent(key)}`)
      .then((response) => (response.ok ? response.json() : { products: [] }) as Promise<{ products: ProductPreview[] }>)
      .then((data) => data.products)
      .catch(() => []));
  }
  return previews.get(key)!;
}

/** Products a message points to: links to /produits/slug and @[Name](/produits/slug) mentions, in order, 6 at most. */
const productSlugs = (text: string) => [...new Set([...text.matchAll(/\/produits\/([\w-]+)/g)].map((match) => match[1]))].slice(0, 6);

const cartItem = (product: ProductPreview) => ({ productId: product.id, slug: product.slug, name: product.name, imageUrl: product.images[0]?.url ?? null, dailyPriceCents: product.dailyPriceCents, stock: product.stock });

/** One-tap add on a card, showing how many are already in the cart. */
function CardAdd({ product }: { product: ProductPreview }) {
  const router = useRouter();
  const inCart = useCart().items.find((item) => item.productId === product.id)?.quantity ?? 0;
  return (
    <button
      type="button"
      disabled={product.stock === 0}
      aria-label={inCart ? `Ajouter un autre ${product.name} (${inCart} au panier)` : `Ajouter ${product.name} au panier`}
      onClick={() => {
        cartActions.add(cartItem(product), 1);
        toast.success(`${product.name} ajouté au panier`, { action: { label: "Voir le panier", onClick: () => router.push("/panier") } });
      }}
      className={cn(
        "focus-visible:ring-brass absolute top-1.5 right-1.5 flex h-7 min-w-7 items-center justify-center gap-1 rounded-full px-1.5 text-xs font-medium shadow-md backdrop-blur transition-[background-color,transform] duration-150 ease-out active:scale-[0.9] focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50 motion-reduce:transition-none",
        inCart ? "bg-ink text-brass" : "bg-white/90 text-ink [@media(hover:hover)]:hover:bg-white",
      )}
    >
      <ShoppingCart className="size-3.5" aria-hidden />
      {inCart ? <span className="tabular-nums">{inCart}</span> : null}
    </button>
  );
}

/** Cards for the products cited in a chat message; a card opens the product in a side panel. cart adds a one-tap "add to cart" on each card. */
export function EricProductCards({ text, className, cart = false }: { text: string; className?: string; cart?: boolean }) {
  const key = useMemo(() => productSlugs(text).join(","), [text]);
  const [loaded, setLoaded] = useState<{ key: string; products: ProductPreview[] }>({ key: "", products: [] });
  const [selected, setSelected] = useState<ProductPreview | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!key) return;
    let current = true;
    void loadPreviews(key).then((products) => { if (current) setLoaded({ key, products }); });
    return () => { current = false; };
  }, [key]);

  const products = loaded.key === key ? loaded.products : [];
  if (!products.length) return null;

  return (
    <>
      <ul className={cn("-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pt-1 pb-2", className)} aria-label="Produits cités">
        {products.map((product) => (
          <li key={product.id} className="relative w-40 shrink-0 snap-start">
            <button
              type="button"
              onClick={() => { setSelected(product); setOpen(true); }}
              aria-label={`Voir ${product.name}`}
              className="focus-visible:ring-brass group flex w-full flex-col overflow-hidden rounded-xl border bg-white text-left shadow-[0_4px_14px_-10px_rgba(0,0,0,0.3)] transition-[border-color,box-shadow,transform] duration-150 active:scale-[0.98] focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none [@media(hover:hover)]:hover:border-[#c7a45b]/60 [@media(hover:hover)]:hover:shadow-[0_8px_22px_-12px_rgba(0,0,0,0.35)]"
            >
              <span className="bg-muted relative flex aspect-[4/3] items-center justify-center overflow-hidden">
                {product.images[0] ? <Image src={product.images[0].url} alt="" fill sizes="160px" className="object-cover" /> : <Package className="text-brass size-6" aria-hidden />}
              </span>
              <span className="flex flex-1 flex-col gap-1 p-2.5">
                <span className="line-clamp-2 text-xs leading-4 font-medium text-[#25221d]">{product.name}</span>
                <span className="text-brass-deep mt-auto text-xs tabular-nums">{euros(product.dailyPriceCents)} / jour</span>
              </span>
            </button>
            {cart ? <CardAdd product={product} /> : null}
          </li>
        ))}
      </ul>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-full gap-0 overflow-y-auto p-0 sm:max-w-md">
          {selected ? <ProductPanel key={selected.id} product={selected} /> : null}
        </SheetContent>
      </Sheet>
    </>
  );
}

function ProductPanel({ product }: { product: ProductPreview }) {
  const [image, setImage] = useState(0);
  const current = product.images[image];
  return (
    <>
      <div className="bg-muted relative flex aspect-[4/3] shrink-0 items-center justify-center">
        {current ? <Image src={current.url} alt={current.alt ?? product.name} fill sizes="(min-width: 640px) 448px, 100vw" className="object-cover" /> : <Package className="text-brass size-10" aria-hidden />}
      </div>
      {product.images.length > 1 ? (
        <div className="flex gap-2 px-5 pt-3" role="group" aria-label="Photos">
          {product.images.map((img, index) => (
            <button
              key={img.url}
              type="button"
              onClick={() => setImage(index)}
              aria-label={`Photo ${index + 1}`}
              aria-pressed={index === image}
              className={cn("focus-visible:ring-brass relative size-12 overflow-hidden rounded-md border-2 transition-[border-color] focus-visible:ring-2 focus-visible:outline-none", index === image ? "border-[#c7a45b]" : "border-transparent")}
            >
              <Image src={img.url} alt="" fill sizes="48px" className="object-cover" />
            </button>
          ))}
        </div>
      ) : null}
      <div className="space-y-4 px-5 py-5">
        <div>
          {product.category ? <p className="text-muted-foreground text-xs tracking-wide uppercase">{product.category}</p> : null}
          <SheetTitle className="mt-1 text-xl leading-tight">{product.name}</SheetTitle>
          <p className="text-brass-deep mt-1.5 text-base font-semibold tabular-nums">{euros(product.dailyPriceCents)} <span className="text-muted-foreground text-xs font-normal">TTC / jour</span></p>
        </div>
        <SheetDescription className={product.shortDescription ? "leading-6" : "sr-only"}>{product.shortDescription || `Aperçu de ${product.name}`}</SheetDescription>
        {product.features.length ? (
          <dl className="divide-y rounded-xl border text-sm">
            {product.features.map((feature) => (
              <div key={`${feature.label}-${feature.value}`} className="flex gap-3 px-3.5 py-2">
                <dt className="text-muted-foreground w-2/5 shrink-0">{feature.label}</dt>
                <dd className="min-w-0 font-medium break-words">{feature.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        <div className="flex flex-col gap-2 pt-1">
          <div className="flex">
            <QuickAdd product={cartItem(product)} />
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href={`/produits/${product.slug}`}>Voir la fiche complète <ArrowUpRight aria-hidden /></Link>
          </Button>
        </div>
      </div>
    </>
  );
}
