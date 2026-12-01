"use client";

import { useRouter } from "next/navigation";
import { ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cartActions, type CartItem } from "@/components/cart/use-cart";

export function QuickAdd({ product }: { product: Omit<CartItem, "quantity"> }) {
  const router = useRouter();
  return (
    <Button
      size="sm"
      className="flex-1"
      disabled={product.stock === 0}
      aria-label={`Ajouter ${product.name} au panier`}
      onClick={() => {
        cartActions.add(product, 1);
        toast.success(`${product.name} ajouté au panier`, {
          action: { label: "Voir le panier", onClick: () => router.push("/panier") },
        });
      }}
    >
      <ShoppingCart /> Ajouter au panier
    </Button>
  );
}
