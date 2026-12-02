"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";
import { AlertTriangle, ImageOff, ShoppingBag, Trash2 } from "lucide-react";
import { getCartProducts } from "@/app/actions/cart";
import { DeliveryModeChoice } from "@/components/cart/delivery-mode-choice";
import { PeriodFields } from "@/components/cart/period-fields";
import { QuantityInput } from "@/components/cart/quantity-input";
import { useAvailability } from "@/components/cart/use-availability";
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
import { availabilityError, freeUnits } from "@/lib/availability";
import { durationDiscountLabel, formatEuros, priceUnit, isWeekendPeriod } from "@/lib/pricing";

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
        new Map(rows.map((r) => [r.id, { dailyPriceCents: r.daily_price_cents, stock: r.stock_quantity, name: r.name, degressive: r.degressive_pricing ?? true, weekend: r.weekend_pricing ?? false }])),
      );
    });
  }, [idsKey]);

  if (cart.items.length === 0) {
    return (
      <div className="max-w-xl rounded-2xl border border-[#e9e4da] bg-[#fffefa] p-8 shadow-[0_8px_28px_rgba(27,24,18,0.04)] sm:p-10">
        <span className="bg-brass/12 text-brass-deep mb-5 grid size-12 place-items-center rounded-full">
          <ShoppingBag className="size-5" aria-hidden />
        </span>
        <h2 className="text-2xl">Votre panier est vide</h2>
        <p className="text-muted-foreground mt-2">Parcourez le catalogue et ajoutez le matériel de votre événement.</p>
        <Button asChild className="mt-6">
          <Link href="/catalogue">Découvrir notre catalogue</Link>
        </Button>
      </div>
    );
  }

  const shortages = cart.items.filter((i) => {
    const free = freeUnits(availability, i.productId);
    return free !== null && free < i.quantity;
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:gap-8">
      <div className="min-w-0 space-y-6">
      <section aria-labelledby="items-title" className="rounded-2xl border border-[#e9e4da] bg-[#fffefa] px-5 shadow-[0_6px_24px_rgba(27,24,18,0.035)] sm:px-7">
        <div className="flex items-center justify-between gap-4 border-b border-[#e9e4da] py-4">
          <h2 id="items-title" className="flex items-baseline gap-2 text-[1.35rem] tracking-[-0.02em]">
            Vos articles
            <span className="text-muted-foreground text-sm font-normal tracking-normal">
              {cart.count} article{cart.count > 1 ? "s" : ""}
            </span>
          </h2>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive">Vider le panier</Button>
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
        </div>
        <ul className="divide-y divide-[#e9e4da]">
          {cart.items.map((item) => {
            const free = freeUnits(availability, item.productId);
            // Without dates the line total equals the unit price for a single unit: don't repeat it.
            const showLineTotal = cart.days !== null || item.quantity > 1;
            return (
              <li key={item.productId} className="grid grid-cols-[5rem_1fr] gap-x-4 gap-y-4 py-5 sm:grid-cols-[6.5rem_1fr_auto] sm:gap-x-5">
                <Link
                  href={`/produits/${item.slug}`}
                  tabIndex={-1}
                  aria-hidden
                  className="relative aspect-square overflow-hidden rounded-xl border border-[#e9e4da] bg-[#f1eee8]"
                >
                  {item.imageUrl ? (
                    <Image src={item.imageUrl} alt="" fill sizes="104px" className="object-cover" />
                  ) : (
                    <ImageOff className="text-sand absolute inset-0 m-auto size-6" />
                  )}
                </Link>
                <div className="min-w-0 space-y-1.5">
                  <h3 className="text-[1.05rem] leading-snug sm:text-lg">
                    <Link href={`/produits/${item.slug}`} className="hover:text-brass-deep transition-colors">{item.name}</Link>
                  </h3>
                  <p className="text-sm"><span className="text-brass-deep font-semibold">{formatEuros(item.dailyPriceCents)}</span><span className="text-muted-foreground"> {priceUnit(item.weekend)}</span></p>
                  {item.weekend && cart.days !== null && !isWeekendPeriod(cart.startDate, cart.endDate) && (
                    <p className="text-xs text-[#806126]">Tarif week-end valable du vendredi au lundi : en semaine, tarif établi sur devis.</p>
                  )}
                  {free === null && availability && !availability.loading && availability.ok && (
                    <p className="text-muted-foreground text-xs">Disponibilité à confirmer par notre équipe.</p>
                  )}
                  {free !== null && free < item.quantity && (
                    <p className="text-destructive bg-destructive/8 inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium">
                      <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
                      {free === 0 ? "Indisponible sur vos dates." : `Seulement ${free} disponible${free > 1 ? "s" : ""} sur vos dates.`}
                    </p>
                  )}
                </div>
                <div className="col-span-2 flex items-center justify-between gap-3 sm:col-span-1 sm:flex-col sm:items-end sm:justify-start">
                  <QuantityInput
                    id={`qty-${item.productId}`}
                    label={`Quantité pour ${item.name}`}
                    hideLabel
                    value={item.quantity}
                    max={Math.max(item.stock, 1)}
                    onChange={(q) => cartActions.setQuantity(item.productId, q)}
                  />
                  {showLineTotal && (
                    <p className="text-right font-semibold tabular-nums">
                      {formatEuros(cart.itemTotalCents(item))}
                      <span className="text-muted-foreground text-sm font-normal">{cart.days ? " TTC" : item.weekend ? " / week-end" : " / jour"}</span>
                    </p>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => cartActions.remove(item.productId)}
                    aria-label={`Retirer ${item.name}`}
                    className="text-muted-foreground hover:text-destructive sm:-mr-2"
                  >
                    <Trash2 /> <span className="max-sm:sr-only">Retirer</span>
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="options-title" className="rounded-2xl border border-[#e9e4da] bg-[#fffefa] p-6 shadow-[0_6px_24px_rgba(27,24,18,0.035)] sm:px-7">
        <h2 id="options-title" className="mb-5 text-[1.35rem] tracking-[-0.02em]">Votre location</h2>
        <div className="grid gap-6 md:grid-cols-2 md:gap-8">
          <PeriodFields idPrefix="cart-period" />
          <div className="border-t border-[#e9e4da] pt-5 md:border-t-0 md:border-l md:pt-0 md:pl-8">
            <DeliveryModeChoice compact />
          </div>
        </div>
      </section>
      </div>

      <aside aria-labelledby="summary-title" className="space-y-5 rounded-2xl border border-[#e9e4da] bg-[#fffefa] p-6 shadow-[0_8px_28px_rgba(27,24,18,0.045)] lg:sticky lg:top-24 lg:self-start">
        <h2 id="summary-title" className="text-[1.35rem] tracking-[-0.02em]">Récapitulatif</h2>
        <dl className="space-y-2.5 text-sm">
          {cart.days && (
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Durée</dt>
              <dd>{cart.days} jour{cart.days > 1 ? "s" : ""}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{cart.items.some((i) => i.weekend) ? "Total TTC (jour / week-end)" : "Total TTC par jour"}</dt>
            <dd className="tabular-nums">{formatEuros(cart.dailyTotalCents)}</dd>
          </div>
          {discount && (
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Prix plein ({cart.days} jours)</dt>
              <dd className="tabular-nums">{formatEuros(cart.fullPriceCents ?? 0)}</dd>
            </div>
          )}
          {discount && (
            <div className="bg-brass/10 -mx-2 flex justify-between gap-4 rounded-lg px-2 py-1.5">
              <dt>
                <span className="text-brass-deep font-medium">Tarif dégressif</span>
                <span className="text-muted-foreground block text-xs">{discount}</span>
              </dt>
              <dd className="text-brass-deep font-semibold whitespace-nowrap tabular-nums">− {formatEuros((cart.fullPriceCents ?? 0) - (cart.estimateCents ?? 0))}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{cart.deliveryMode === "pickup" ? "Retrait au dépôt" : "Frais de livraison"}</dt>
            <dd>{cart.deliveryMode === "pickup" ? "Sans frais" : "Sur devis"}</dd>
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-4 border-t pt-4">
            <dt className="text-base font-semibold">Total estimé TTC</dt>
            {cart.estimateCents !== null ? (
              <dd className="text-brass-deep text-2xl font-semibold tracking-[-0.02em] tabular-nums">{formatEuros(cart.estimateCents)}</dd>
            ) : (
              <dd className="text-muted-foreground text-right text-xs">Choisissez vos dates</dd>
            )}
          </div>
        </dl>
        <p className="text-muted-foreground text-xs">
          {cart.deliveryMode === "pickup" ? "Retrait et retour au dépôt de Mantes-la-Ville." : "Hors frais de livraison."} Le montant définitif figure sur le devis que nous vous adressons.
        </p>
        {availability?.loading && <p className="text-muted-foreground text-sm" role="status">Vérification de la disponibilité…</p>}
        {availabilityError(availability) && (
          <p className="text-muted-foreground text-sm" role="status">{availabilityError(availability)}</p>
        )}
        {shortages.length > 0 && (
          <p className="text-destructive bg-destructive/8 rounded-lg p-3 text-sm" role="alert">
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
        <p className="-mt-1 text-center text-sm">
          <Link href="/catalogue" className="text-muted-foreground hover:text-foreground underline-offset-4 hover:underline">Continuer mes achats</Link>
        </p>
      </aside>
    </div>
  );
}
