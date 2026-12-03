"use client";

import { useEffect, type MouseEvent } from "react";
import { onCartAdd } from "@/components/cart/use-cart";

/** Counts a conversion from the public assistant (Admin › IA › Performance). Best-effort, nothing personal is sent. */
export function trackAssistant(kind: "cart_add" | "quote_click") {
  void fetch("/api/eric/events", { method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true, body: JSON.stringify({ kind }) }).catch(() => undefined);
}

/** Every cart add made while the assistant is shown (cards, product sheet, adds the assistant made itself). */
export function useTrackCartAdds(active: boolean) {
  useEffect(() => (active ? onCartAdd(() => trackAssistant("cart_add")) : undefined), [active]);
}

/** onClickCapture for an assistant container: any link to the quote form, including those inside answers. */
export function trackQuoteClick(event: MouseEvent) {
  if ((event.target as Element | null)?.closest?.('a[href^="/demande-de-devis"]')) trackAssistant("quote_click");
}
