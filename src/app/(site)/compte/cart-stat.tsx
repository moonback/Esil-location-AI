"use client";

import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { useCart } from "@/components/cart/use-cart";
import { StatCard } from "@/components/site/stat-card";

/** The cart lives in the browser, so its tile is a client component. */
export function CartStat({ className }: { className?: string }) {
  const { count } = useCart();
  return (
    <Link href="/panier" className={className}>
      <StatCard icon={<ShoppingCart />} label={`Article${count > 1 ? "s" : ""} dans le panier`} value={count} />
    </Link>
  );
}
