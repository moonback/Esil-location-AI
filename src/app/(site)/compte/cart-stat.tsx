"use client";

import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { useCart } from "@/components/cart/use-cart";

/** The cart lives in the browser, so its tile is a client component. */
export function CartStat() {
  const { count } = useCart();
  return (
    <Link href="/panier" className="hover:border-brass rounded-lg border bg-white p-5">
      <ShoppingCart className="text-brass mb-3 size-6" aria-hidden />
      <p className="font-heading text-3xl font-bold">{count}</p>
      <p className="text-muted-foreground mt-1 text-sm">Article{count > 1 ? "s" : ""} dans le panier</p>
    </Link>
  );
}
