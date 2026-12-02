"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "./use-cart";

export function CartLink() {
  const { count } = useCart();
  return (
    <Button asChild variant="ghost" size="icon" className="hover:bg-paper/10 hover:text-paper relative size-10 rounded-full">
      <Link href="/panier" aria-label={count ? `Panier, ${count} article${count > 1 ? "s" : ""}` : "Panier vide"}>
        <ShoppingBag />
        {count > 0 && (
          <span
            aria-hidden
            className="bg-brass text-ink absolute font-semibold -top-0.5 -right-0.5 grid min-w-4 place-items-center rounded-full px-1 text-[10px] leading-4"
          >
            {count > 99 ? "99+" : count}
          </span>
        )}
      </Link>
    </Button>
  );
}
