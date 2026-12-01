import type { Metadata } from "next";
import { PageHero } from "@/components/site/page-hero";
import { CartView } from "./cart-view";

export const metadata: Metadata = { title: "Panier", robots: { index: false } };

export default function CartPage() {
  return (
    <>
      <PageHero title="Votre panier" crumbs={[{ href: "/panier", label: "Panier" }]} />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <CartView />
      </div>
    </>
  );
}
