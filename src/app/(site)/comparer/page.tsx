import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CompareRemove } from "@/components/product/compare";
import { MAX_COMPARE } from "@/lib/compare";
import { PageHero } from "@/components/site/page-hero";
import { Button } from "@/components/ui/button";
import { getProductsBySlugs } from "@/lib/data/catalog";
import { formatEuros, priceUnit } from "@/lib/pricing";

export const metadata: Metadata = { title: "Comparer des produits", robots: { index: false, follow: true } };

type Feature = { label: string; value: string };

export default async function ComparePage({ searchParams }: PageProps<"/comparer">) {
  const raw = (await searchParams).produits;
  const slugs = [...new Set(String(Array.isArray(raw) ? raw[0] : (raw ?? "")).split(","))].filter((s) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s)).slice(0, MAX_COMPARE);
  const products = await getProductsBySlugs(slugs);
  const featuresOf = (p: (typeof products)[number]) => (Array.isArray(p.features) ? p.features : []) as Feature[];
  const labels = [...new Set(products.flatMap((p) => featuresOf(p).map((f) => f.label)))];

  return (
    <>
      <PageHero title="Comparer des produits" subtitle={`Jusqu'à ${MAX_COMPARE} produits côte à côte.`} crumbs={[{ href: "/catalogue", label: "Catalogue" }, { href: "/comparer", label: "Comparer" }]} />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        {products.length < 2 ? (
          <div className="rounded-lg border bg-white p-10 text-center">
            <p>Choisissez au moins deux produits avec le bouton « Comparer » de leur fiche.</p>
            <Button asChild variant="outline" className="mt-6"><Link href="/catalogue">Parcourir le catalogue</Link></Button>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border bg-white">
            <table className="w-full min-w-[40rem] text-sm">
              <caption className="sr-only">Comparaison de {products.length} produits</caption>
              <thead>
                <tr className="border-b">
                  <td className="w-40" />
                  {products.map((p) => (
                    <th key={p.id} scope="col" className="p-4 text-left align-top font-normal">
                      <Link href={`/produits/${p.slug}`} className="group block">
                        <span className="bg-linen relative mb-3 block aspect-[4/3] overflow-hidden rounded-md">
                          {p.product_images[0] && <Image src={p.product_images[0].url} alt="" fill sizes="25vw" className="object-cover" />}
                        </span>
                        <span className="font-heading text-lg group-hover:underline">{p.name}</span>
                      </Link>
                      <CompareRemove slug={p.slug} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="[&_td]:p-4 [&_th]:p-4 [&_tr]:border-b [&_tr:last-child]:border-0">
                <tr>
                  <th scope="row" className="text-muted-foreground text-left font-medium">Prix</th>
                  {products.map((p) => <td key={p.id} className="text-brass-deep font-semibold">{formatEuros(p.daily_price_cents)} <span className="text-muted-foreground text-xs font-normal">{priceUnit(p.weekend_pricing)}</span></td>)}
                </tr>
                <tr>
                  <th scope="row" className="text-muted-foreground text-left font-medium">Catégorie</th>
                  {products.map((p) => <td key={p.id}>{p.categories?.name}</td>)}
                </tr>
                <tr>
                  <th scope="row" className="text-muted-foreground text-left font-medium">Stock</th>
                  {products.map((p) => <td key={p.id}>{p.stock_quantity > 0 ? `${p.stock_quantity} disponibles` : "Sur demande"}</td>)}
                </tr>
                {labels.map((label) => (
                  <tr key={label}>
                    <th scope="row" className="text-muted-foreground text-left font-medium">{label}</th>
                    {products.map((p) => <td key={p.id}>{featuresOf(p).find((f) => f.label === label)?.value ?? "—"}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
