"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ImageOff, Trash2 } from "lucide-react";
import { getAvailability, getCartProducts } from "@/app/actions/cart";
import { DeliveryModeChoice } from "@/components/cart/delivery-mode-choice";
import { PeriodFields } from "@/components/cart/period-fields";
import { QuantityInput } from "@/components/cart/quantity-input";
import { cartActions, useCart } from "@/components/cart/use-cart";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { durationDiscountLabel, formatEuros } from "@/lib/pricing";

/** Free units per product for the selected period, keyed by period + product ids. */
function useAvailability(ids: string[], start: string | null, end: string | null, valid: boolean) {
  const key = valid ? `${start}_${end}_${ids.join(",")}` : null;
  const [result, setResult] = useState<{ key: string; map: Record<string, number> } | null>(null);
  useEffect(() => {
    if (!key || ids.length === 0) return;
    let cancelled = false;
    getAvailability(ids, start!, end!).then((map) => {
      if (!cancelled) setResult({ key, map });
    });
    return () => {
      cancelled = true;
    };
    // `key` already encodes ids, start and end.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return result && result.key === key ? result.map : null;
}

export function CartView() {
  const cart = useCart();
  const ids = cart.items.map((i) => i.productId);
  const idsKey = ids.join(",");
  const availability = useAvailability(ids, cart.startDate, cart.endDate, cart.days !== null);
  const discount = cart.days && (cart.fullPriceCents ?? 0) > (cart.estimateCents ?? 0) ? durationDiscountLabel(cart.days, cart.billedDays) : null;

  // Re-read prices, stock and status from the server whenever the product list changes.
  useEffect(() => {
    if (!idsKey) return;
    getCartProducts(idsKey.split(",")).then((rows) => {
      cartActions.refresh(
        new Map(rows.map((r) => [r.id, { dailyPriceCents: r.daily_price_cents, stock: r.stock_quantity, name: r.name, degressive: r.degressive_pricing ?? true }])),
      );
    });
  }, [idsKey]);

  if (cart.items.length === 0) {
    return (
      <div className="max-w-xl rounded-2xl border border-[#e9e4da] bg-[#fffefa] p-8 shadow-[0_8px_28px_rgba(27,24,18,0.04)] sm:p-10">
        <h2 className="text-2xl">Votre panier est vide</h2>
        <p className="text-muted-foreground mt-2">Parcourez le catalogue et ajoutez le matériel de votre événement.</p>
        <Button asChild className="mt-6">
          <Link href="/catalogue">Découvrir notre catalogue</Link>
        </Button>
      </div>
    );
  }

  const shortages = availability ? cart.items.filter((i) => (availability[i.productId] ?? 0) < i.quantity) : [];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:gap-8">
      <section aria-label="Articles" className="rounded-2xl border border-[#e9e4da] bg-[#fffefa] px-5 shadow-[0_6px_24px_rgba(27,24,18,0.035)] sm:px-7">
        <ul className="divide-y">
          {cart.items.map((item) => {
            const free = availability?.[item.productId];
            return (
              <li key={item.productId} className="grid grid-cols-[5rem_1fr] gap-4 py-6 sm:grid-cols-[7rem_1fr_auto]">
                <div className="relative aspect-square overflow-hidden rounded-xl border border-[#e9e4da] bg-[#f1eee8]">
                  {item.imageUrl ? (
                    <Image src={item.imageUrl} alt="" fill sizes="112px" className="object-cover" />
                  ) : (
                    <ImageOff className="text-sand absolute inset-0 m-auto size-6" />
                  )}
                </div>
                <div className="space-y-2">
                  <h2 className="text-lg leading-snug">
                    <Link href={`/produits/${item.slug}`} className="hover:text-brass">{item.name}</Link>
                  </h2>
                  <p className="text-sm"><span className="text-brass-deep font-semibold">{formatEuros(item.dailyPriceCents)}</span><span className="text-muted-foreground"> TTC / jour</span></p>
                  {free !== undefined && free < item.quantity && (
                    <p className="text-destructive text-sm">
                      {free === 0 ? "Indisponible sur vos dates." : `Seulement ${free} disponible${free > 1 ? "s" : ""} sur vos dates.`}
                    </p>
                  )}
                </div>
                <div className="col-span-2 flex items-end justify-between gap-4 sm:col-span-1 sm:flex-col sm:items-end">
                  <QuantityInput
                    id={`qty-${item.productId}`}
                    label={`Quantité pour ${item.name}`}
                    hideLabel
                    value={item.quantity}
                    max={Math.max(item.stock, 1)}
                    onChange={(q) => cartActions.setQuantity(item.productId, q)}
                  />
                  <p className="text-sm font-medium">
                    {formatEuros(cart.itemTotalCents(item))}
                    <span className="text-muted-foreground font-normal">{cart.days ? " TTC" : " TTC / jour"}</span>
                  </p>
                  <Button variant="ghost" size="sm" onClick={() => cartActions.remove(item.productId)} aria-label={`Retirer ${item.name}`}>
                    <Trash2 /> Retirer
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" className="my-3">Vider le panier</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Vider le panier ?</AlertDialogTitle>
              <AlertDialogDescription>Tous les articles et les dates choisies seront retirés.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Annuler</AlertDialogCancel>
              <AlertDialogAction onClick={() => cartActions.clear()}>Vider le panier</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </section>

      <aside aria-labelledby="summary-title" className="h-fit space-y-6 rounded-2xl border border-[#e9e4da] bg-[#fffefa] p-6 shadow-[0_8px_28px_rgba(27,24,18,0.045)] lg:sticky lg:top-24">
        <h2 id="summary-title" className="text-[1.65rem] tracking-[-0.03em]">Récapitulatif</h2>
        <PeriodFields idPrefix="cart-period" />
        <DeliveryModeChoice compact />
        <dl className="space-y-2 border-t pt-4 text-sm">
          <div className="flex justify-between">
            <dt>Articles</dt>
            <dd>{cart.count}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Total TTC par jour</dt>
            <dd>{formatEuros(cart.dailyTotalCents)}</dd>
          </div>
          {discount && (
            <div className="flex justify-between">
              <dt>Prix plein ({cart.days} jours)</dt>
              <dd>{formatEuros(cart.fullPriceCents ?? 0)}</dd>
            </div>
          )}
          {discount && (
            <div className="flex justify-between gap-4">
              <dt>
                Tarif dégressif
                <span className="text-muted-foreground block text-xs">{discount}</span>
              </dt>
              <dd className="whitespace-nowrap">− {formatEuros((cart.fullPriceCents ?? 0) - (cart.estimateCents ?? 0))}</dd>
            </div>
          )}
          {cart.deliveryMode === "pickup" ? (
            <div className="flex justify-between">
              <dt>Retrait au dépôt</dt>
              <dd className="text-muted-foreground">Sans frais</dd>
            </div>
          ) : (
            <div className="flex justify-between">
              <dt>Frais de livraison</dt>
              <dd className="text-muted-foreground">Sur devis</dd>
            </div>
          )}
          <div className="flex justify-between border-t pt-2 text-base font-semibold">
            <dt>Total estimé TTC</dt>
            <dd>{cart.estimateCents !== null ? formatEuros(cart.estimateCents) : "—"}</dd>
          </div>
        </dl>
        <p className="text-muted-foreground text-xs">
          {cart.deliveryMode === "pickup" ? "Retrait et retour au dépôt de Mantes-la-Ville." : "Hors frais de livraison."} Le montant définitif figure sur le devis que nous vous adressons.
        </p>
        {shortages.length > 0 && (
          <p className="text-destructive text-sm" role="alert">
            Certaines quantités dépassent la disponibilité sur vos dates. Vous pouvez tout de même envoyer la demande : nous vous proposerons une alternative.
          </p>
        )}
        {cart.days ? (
          <Button asChild size="lg" className="w-full">
            <Link href="/demande-de-devis">Passer à la demande de devis</Link>
          </Button>
        ) : (
          <Button size="lg" className="w-full" disabled>
            Choisissez vos dates pour continuer
          </Button>
        )}
        <p className="text-center text-sm">
          <Link href="/catalogue" className="underline-offset-4 hover:underline">Continuer mes achats</Link>
        </p>
      </aside>
    </div>
  );
}
