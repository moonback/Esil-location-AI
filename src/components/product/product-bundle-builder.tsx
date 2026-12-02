"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, PackagePlus } from "lucide-react";
import { toast } from "sonner";
import { getAvailability } from "@/app/actions/cart";
import { Button } from "@/components/ui/button";
import { formatEuros, estimateTotalCents } from "@/lib/pricing";
import { useDurationGrid } from "@/components/cart/duration-grid";
import { cartActions, useCart } from "@/components/cart/use-cart";
import type { CatalogProduct } from "@/lib/data/catalog";

export function ProductBundleBuilder({ product, products }: { product: CatalogProduct; products: CatalogProduct[] }) {
  const router = useRouter();
  const cart = useCart();
  const grid = useDurationGrid();
  const [selection, setSelection] = useState<{ productId: string; ids: string[] }>({ productId: product.id, ids: [product.id] });
  const selectedIds = selection.productId === product.id ? selection.ids : [product.id];
  const [availability, setAvailability] = useState<{ key: string; values: Record<string, number> } | null>(null);
  const bundleProducts = useMemo(
    () => [product, ...products.filter((item) => item.id !== product.id)],
    [product, products],
  );
  const ids = useMemo(() => bundleProducts.map((item) => item.id), [bundleProducts]);
  const idsKey = ids.join(",");
  const periodKey = cart.days ? `${cart.startDate}_${cart.endDate}_${idsKey}` : null;

  useEffect(() => {
    if (!periodKey) return;
    let cancelled = false;
    getAvailability(ids, cart.startDate!, cart.endDate!).then((values) => {
      if (!cancelled) setAvailability({ key: periodKey, values });
    });
    return () => {
      cancelled = true;
    };
  }, [periodKey, ids, cart.startDate, cart.endDate]);

  const currentAvailability = availability?.key === periodKey ? availability.values : null;
  const selected = bundleProducts.filter((item) => selectedIds.includes(item.id));
  const hasQuoteOnly = selected.some((item) => item.daily_price_cents <= 0);
  const pricedProducts = selected.filter((item) => item.daily_price_cents > 0);
  const dailyTotal = pricedProducts.reduce((sum, item) => sum + item.daily_price_cents, 0);
  const unavailableSelected = selected.some((item) =>
    item.stock_quantity <= 0 || currentAvailability?.[item.id] === 0,
  );
  const estimate = cart.days
    ? estimateTotalCents(pricedProducts.map((item) => ({
        quantity: 1,
        dailyPriceCents: item.daily_price_cents,
        degressive: item.degressive_pricing ?? true,
      })), cart.days, grid)
    : null;

  function addPack(goToQuote: boolean) {
    if (selected.length === 0 || unavailableSelected) return;
    for (const item of selected) {
      if (cart.items.some((cartItem) => cartItem.productId === item.id)) continue;
      cartActions.add({
        productId: item.id,
        slug: item.slug,
        name: item.name,
        imageUrl: item.product_images[0]?.url ?? null,
        dailyPriceCents: item.daily_price_cents,
        stock: item.stock_quantity,
        degressive: item.degressive_pricing ?? true,
      }, 1);
    }
    toast.success(`${selected.length} produit${selected.length > 1 ? "s" : ""} ajouté${selected.length > 1 ? "s" : ""} à votre sélection`);
    if (goToQuote) router.push("/demande-de-devis");
    else router.push("/panier");
  }

  return (
    <section aria-labelledby="bundle-title" className="mt-10 rounded-2xl border border-[#e9e4da] bg-[#fffefa] p-5 shadow-[0_6px_24px_rgba(27,24,18,0.035)] sm:p-7">
      <div className="max-w-2xl">
        <p className="text-brass-deep text-xs font-semibold tracking-[0.16em] uppercase">Composez votre sélection</p>
        <h2 id="bundle-title" className="mt-2 text-2xl tracking-[-0.03em]">Complétez votre location</h2>
        <p className="text-muted-foreground mt-2 text-sm">Le produit consulté est inclus. Ajoutez les équipements complémentaires pour composer votre pack.</p>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {bundleProducts.map((item, index) => {
          const isMainProduct = index === 0;
          const checked = selectedIds.includes(item.id);
          const free = currentAvailability?.[item.id];
          const unavailable = item.stock_quantity <= 0 || free === 0;
          return (
            <div
              key={item.id}
              className={[
                "flex gap-3 rounded-xl border p-3 transition-colors",
                checked ? "border-[#9b793d] bg-[#faf6ed]" : "border-[#e9e4da]",
                unavailable ? "opacity-55" : "hover:border-[#c7b58f]",
              ].join(" ")}
            >
              <input
                type="checkbox"
                id={`bundle-${item.id}`}
                checked={checked}
                disabled={unavailable || isMainProduct}
                onChange={(event) => setSelection({
                  productId: product.id,
                  ids: event.target.checked
                    ? [...selectedIds, item.id]
                    : selectedIds.filter((id) => id !== item.id),
                })}
                className="mt-1 size-4 shrink-0 accent-[#9b793d]"
                aria-label={isMainProduct ? `${item.name}, produit principal du pack` : `Ajouter ${item.name} au pack`}
              />
              <span className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-[#f1eee8]">
                {item.product_images[0]?.url ? (
                  <Image src={item.product_images[0].url} alt="" fill sizes="64px" className="object-cover" />
                ) : null}
              </span>
              <div className="min-w-0 flex-1">
                <label htmlFor={`bundle-${item.id}`} className="block cursor-pointer text-sm font-semibold leading-snug">{item.name}</label>
                {isMainProduct && <span className="text-muted-foreground block text-[11px]">Produit principal</span>}
                <span className="text-brass-deep mt-1 block text-sm font-semibold">
                  {item.daily_price_cents > 0 ? `${formatEuros(item.daily_price_cents)} TTC / jour` : "Sur devis"}
                </span>
                <span className="text-muted-foreground mt-1 block text-xs">
                  {cart.days && currentAvailability
                    ? free === undefined
                      ? "Disponibilité à confirmer"
                      : free > 0
                        ? `${free} disponible${free > 1 ? "s" : ""} sur vos dates`
                        : "Indisponible sur vos dates"
                    : item.stock_quantity > 0 ? `${item.stock_quantity} en stock` : "Sur demande"}
                </span>
                {!isMainProduct && (
                  <Link href={`/produits/${item.slug}`} className="mt-1 inline-block text-xs underline underline-offset-2 hover:text-brass-deep">
                    Voir la fiche
                  </Link>
                )}
              </div>
              {checked && <Check className="text-brass-deep mt-1 size-4 shrink-0" aria-hidden />}
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex flex-col gap-4 border-t border-[#e9e4da] pt-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold">{selected.length} produit{selected.length > 1 ? "s" : ""} sélectionné{selected.length > 1 ? "s" : ""}</p>
          {selected.length > 0 && (
            <p className="text-brass-deep mt-1 text-lg font-bold">
              {pricedProducts.length === 0
                ? "Sur devis"
                : hasQuoteOnly
                  ? `À partir de ${formatEuros(estimate ?? dailyTotal)}`
                  : formatEuros(estimate ?? dailyTotal)}
              {pricedProducts.length > 0 && (
                <span className="text-muted-foreground ml-1 text-xs font-normal">
                  {cart.days ? "TTC estimés pour la période" : "TTC / jour au tarif catalogue"}
                </span>
              )}
            </p>
          )}
          <p className="text-muted-foreground mt-1 max-w-lg text-xs">
            {hasQuoteOnly ? "Certains produits sont uniquement tarifés sur devis. " : ""}Le tarif pack et une éventuelle remise seront confirmés dans le devis. Les disponibilités sont revérifiées lors de la préparation de votre demande.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:min-w-52">
          <Button type="button" disabled={selected.length === 0 || unavailableSelected} onClick={() => addPack(false)}>
            <PackagePlus /> Ajouter le pack au panier
          </Button>
          <Button type="button" variant="outline" disabled={selected.length === 0 || unavailableSelected} onClick={() => addPack(true)}>
            Demander un tarif pack
          </Button>
        </div>
      </div>
    </section>
  );
}
