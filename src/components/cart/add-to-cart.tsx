"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { availabilityError, freeUnits } from "@/lib/availability";
import { durationDiscountLabel, formatEuros, lineBilledDays, lineTotalCents, isWeekendPeriod } from "@/lib/pricing";
import { useDurationGrid } from "./duration-grid";
import { QuantityInput } from "./quantity-input";
import { useAvailability } from "./use-availability";
import { PeriodFields } from "./period-fields";
import { cartActions, useCart, type CartItem } from "./use-cart";

type Props = { product: Omit<CartItem, "quantity"> };

export function AddToCart({ product }: Props) {
  const router = useRouter();
  const cart = useCart();
  const grid = useDurationGrid();
  const billed = cart.days ? lineBilledDays(cart.days, grid, product.degressive, product.weekend) : null;
  const [quantity, setQuantity] = useState(1);
  const availability = useAvailability([product.productId], cart.startDate, cart.endDate, cart.days !== null);
  const available = freeUnits(availability, product.productId);
  const unverified = availabilityError(availability);
  const max = Math.max(1, available ?? product.stock);
  const inCart = cart.items.find((i) => i.productId === product.productId)?.quantity ?? 0;
  const unavailable = product.stock === 0 || available === 0;
  const estimate = cart.days && billed !== null
    ? lineTotalCents(quantity, product.dailyPriceCents, billed)
    : null;
  const fullPrice = cart.days
    ? product.weekend ? estimate : lineTotalCents(quantity, product.dailyPriceCents, cart.days)
    : null;
  const saving = fullPrice !== null && estimate !== null ? Math.max(0, fullPrice - estimate) : 0;
  const discount = cart.days && billed !== null ? durationDiscountLabel(cart.days, billed) : null;

  function add() {
    cartActions.add(product, quantity);
    toast.success(`${product.name} ajouté au panier`, {
      action: { label: "Voir le panier", onClick: () => router.push("/panier") },
    });
  }

  return (
    <div className="space-y-5">
      <PeriodFields idPrefix="product-period" />
      <p className="text-sm" aria-live="polite">
        {availability === null
          ? `${product.stock} unité${product.stock > 1 ? "s" : ""} au catalogue.`
          : availability.loading
            ? "Vérification de la disponibilité…"
            : unverified ?? (available === null
              ? "Disponibilité à confirmer par notre équipe."
              : available === 0
              ? "Indisponible sur ces dates : contactez-nous pour une alternative."
              : `${available} unité${available > 1 ? "s" : ""} disponible${available > 1 ? "s" : ""} sur ces dates.`)}
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <QuantityInput id="product-quantity" label="Quantité" value={quantity} max={max} onChange={setQuantity} />
        <Button size="lg" className="flex-1" onClick={add} disabled={unavailable}>
          <ShoppingCart /> Ajouter au panier
        </Button>
      </div>
      <Button
        size="lg"
        variant="dark"
        className="w-full"
        disabled={unavailable}
        onClick={() => {
          cartActions.add(product, quantity);
          router.push("/demande-de-devis");
        }}
      >
        <FileText /> Demander un devis
      </Button>
      {cart.days && product.dailyPriceCents > 0 && estimate !== null && (
        <div className="rounded-xl border border-[#e9e4da] bg-[#fffefa] p-4" aria-live="polite">
          <h2 className="text-sm font-semibold">Estimation de votre location</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">
                {product.weekend ? `Forfait week-end (${quantity} × 1)` : `Prix catalogue (${quantity} × ${cart.days} jours)`}
              </dt>
              <dd className="whitespace-nowrap">{formatEuros(fullPrice ?? 0)}</dd>
            </div>
            {discount && saving > 0 && (
              <div className="flex justify-between gap-3 text-[#47734b]">
                <dt>
                  Tarif dégressif
                  <span className="block text-xs">{discount}</span>
                </dt>
                <dd className="whitespace-nowrap">− {formatEuros(saving)}</dd>
              </div>
            )}
            <div className="flex justify-between gap-3 border-t pt-2 font-semibold">
              <dt>Total estimé TTC</dt>
              <dd className="whitespace-nowrap">{formatEuros(estimate)}</dd>
            </div>
          </dl>
          {product.weekend && !isWeekendPeriod(cart.startDate, cart.endDate) && (
            <p className="mt-2 text-xs text-[#806126]">Tarif week-end valable du vendredi au lundi (retour du matériel). En semaine, le tarif est établi sur devis.</p>
          )}
          <p className="text-muted-foreground mt-2 text-xs">Hors livraison et services complémentaires. Le montant définitif sera confirmé dans votre devis.</p>
        </div>
      )}
      {cart.days && product.dailyPriceCents <= 0 && (
        <p className="text-muted-foreground rounded-xl border p-3 text-sm">Le tarif de ce produit est établi sur devis selon votre période et votre besoin.</p>
      )}
      {inCart > 0 && <p className="text-muted-foreground text-sm">Déjà {inCart} dans votre panier.</p>}
    </div>
  );
}
