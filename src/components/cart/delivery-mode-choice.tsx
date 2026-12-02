"use client";

import { cn } from "@/lib/utils";
import { cartActions, useCart, type DeliveryMode } from "./use-cart";

const MODES: { value: DeliveryMode; title: string; desc: string }[] = [
  { value: "delivery", title: "Livraison", desc: "Nous livrons et reprenons le matériel sur place." },
  { value: "pickup", title: "Retrait au dépôt", desc: "Retrait et retour au dépôt de Mantes-la-Ville, sans frais de livraison." },
];

/** Delivery or depot pickup, stored with the cart so the quote request starts from the same choice. */
export function DeliveryModeChoice({ compact = false }: { compact?: boolean }) {
  const { deliveryMode } = useCart();
  return (
    <fieldset className="grid gap-3">
      <legend className={cn("mb-2 text-sm", compact ? "font-semibold" : "font-medium")}>Livraison ou retrait</legend>
      <div className={cn("grid gap-3", compact ? "grid-cols-2 gap-2" : "sm:grid-cols-2")}>
        {MODES.map((m) => (
          <label
            key={m.value}
            className={cn(
              "cursor-pointer rounded-xl border text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brass",
              compact ? "p-3" : "p-4",
              deliveryMode === m.value ? "border-brass bg-[#f8f6f1]" : "border-[#e9e4da] hover:border-[#d8d0c0]",
            )}
          >
            <input
              type="radio"
              name="delivery-mode"
              className="sr-only"
              checked={deliveryMode === m.value}
              onChange={() => cartActions.setDeliveryMode(m.value)}
            />
            <span className={cn("block font-medium", compact && "text-center")}>{m.title}</span>
            {!compact && <span className="text-muted-foreground mt-1 block text-xs">{m.desc}</span>}
          </label>
        ))}
      </div>
      {/* Compact: side-by-side options, so only the chosen mode's detail is shown. */}
      {compact && <p className="text-muted-foreground text-xs" aria-live="polite">{MODES.find((m) => m.value === deliveryMode)?.desc}</p>}
    </fieldset>
  );
}
