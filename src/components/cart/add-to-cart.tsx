"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getAvailability } from "@/app/actions/cart";
import { durationDiscountLabel, formatEuros, lineBilledDays, lineTotalCents } from "@/lib/pricing";
import { useDurationGrid } from "./duration-grid";
import { QuantityInput } from "./quantity-input";
import { PeriodFields } from "./period-fields";
import { cartActions, useCart, type CartItem } from "./use-cart";

type Props = { product: Omit<CartItem, "quantity"> };

export function AddToCart({ product }: Props) {
  const router = useRouter();
  const cart = useCart();
  const grid = useDurationGrid();
  const billed = cart.days ? lineBilledDays(cart.days, grid, product.degressive) : null;
  const [quantity, setQuantity] = useState(1);
  const [availability, setAvailability] = useState<{ key: string; available: number } | null>(null);
  const periodKey = cart.days ? `${cart.startDate}_${cart.endDate}` : null;

  useEffect(() => {
    if (!periodKey) return;
    let cancelled = false;
    getAvailability([product.productId], cart.startDate!, cart.endDate!).then((result) => {
      if (!cancelled) setAvailability({ key: periodKey, available: result[product.productId] ?? 0 });
    });
    return () => {
      cancelled = true;
    };
  }, [periodKey, product.productId, cart.startDate, cart.endDate]);

  const available = availability && availability.key === periodKey ? availability.available : null;
  const max = Math.max(1, available ?? product.stock);
  const inCart = cart.items.find((i) => i.productId === product.productId)?.quantity ?? 0;
  const unavailable = product.stock === 0 || available === 0;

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
        {periodKey === null
          ? `${product.stock} unité${product.stock > 1 ? "s" : ""} au catalogue.`
          : available === null
            ? "Vérification de la disponibilité…"
            : available === 0
              ? "Indisponible sur ces dates : contactez-nous pour une alternative."
              : `${available} unité${available > 1 ? "s" : ""} disponible${available > 1 ? "s" : ""} sur ces dates.`}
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
      {cart.days && billed && (
        <p className="text-muted-foreground text-sm">
          Estimation : {formatEuros(lineTotalCents(quantity, product.dailyPriceCents, billed))} pour {cart.days} jour
          {cart.days > 1 ? "s" : ""}.
          {durationDiscountLabel(cart.days, billed) && (
            <span className="text-foreground block font-medium">Tarif dégressif : {durationDiscountLabel(cart.days, billed)}</span>
          )}
        </p>
      )}
      {inCart > 0 && <p className="text-muted-foreground text-sm">Déjà {inCart} dans votre panier.</p>}
    </div>
  );
}
