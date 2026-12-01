import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { AddToCart } from "@/components/cart/add-to-cart";
import { ProductCard } from "@/components/product/product-card";
import { ProductGallery } from "@/components/product/product-gallery";
import { ProductTabs } from "@/components/product/product-tabs";
import { CompareToggle } from "@/components/product/compare";
import { Breadcrumbs } from "@/components/site/page-hero";
import { getCategoryTree, getProductBySlug, getSimilarProducts } from "@/lib/data/catalog";
import { categoryHref } from "@/lib/data/navigation";
import { publicEnv } from "@/lib/env";
import { formatEuros } from "@/lib/pricing";
import { sanitizeProductHtml } from "@/lib/sanitize-html";
import { plainText } from "@/lib/seo/audit";
import { siteOpenGraph } from "@/lib/seo/metadata";

type Params = Promise<{ slug: string }>;
type Feature = { label: string; value: string };

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const product = await getProductBySlug((await params).slug);
  if (!product) return { title: "Produit introuvable" };
  const description = product.seo_description || plainText(product.short_description) || `Location ${product.name} à ${formatEuros(product.daily_price_cents)} par jour.`;
  const image = product.product_images[0];
  return {
    title: product.seo_title ? { absolute: product.seo_title } : `Location ${product.name}`,
    description,
    alternates: { canonical: `/produits/${product.slug}` },
    openGraph: {
      ...siteOpenGraph,
      title: product.seo_title || `Location ${product.name}`,
      description,
      url: `/produits/${product.slug}`,
      images: image ? [{ url: image.url, alt: image.alt || product.name }] : undefined,
    },
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const product = await getProductBySlug((await params).slug);
  if (!product) notFound();
  const [similar, tree] = await Promise.all([getSimilarProducts(product.category_id, product.id), getCategoryTree()]);
  const chain = tree.ancestors(product.category_id);
  const features = (Array.isArray(product.features) ? product.features : []) as Feature[];

  const productUrl = `${publicEnv.siteUrl}/produits/${product.slug}`;
  const price = (product.daily_price_cents / 100).toFixed(2);
  // BreadcrumbList is already emitted by <Breadcrumbs>.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: plainText(product.description) || plainText(product.short_description) || undefined,
    image: product.product_images.map((i) => i.url),
    url: productUrl,
    category: chain.at(-1)?.name,
    keywords: [product.seo_focus_keyword, ...(product.seo_keywords ?? [])].filter(Boolean).join(", ") || undefined,
    // A 0 € price would be read by Google as "free"; quote-only products publish no offer.
    offers: product.daily_price_cents <= 0 ? undefined : {
      "@type": "Offer",
      url: productUrl,
      priceCurrency: "EUR",
      price,
      priceSpecification: { "@type": "UnitPriceSpecification", price, priceCurrency: "EUR", referenceQuantity: { "@type": "QuantitativeValue", value: 1, unitCode: "DAY" } },
      // The page shows "Sur demande" (not "épuisé") at 0 stock: declare availability only when it is certain.
      availability: product.stock_quantity > 0 ? "https://schema.org/InStock" : undefined,
    },
  };

  const featureList = (
    <ul className="space-y-2 text-sm">
      {features.map((f) => (
        <li key={f.label} className="flex gap-2">
          <Check className="text-brass mt-0.5 size-4 shrink-0" aria-hidden />
          <span><span className="text-muted-foreground">{f.label} :</span> {f.value}</span>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-8 sm:px-6 lg:py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Breadcrumbs crumbs={[{ href: "/catalogue", label: "Catalogue" }, ...chain.map((c) => ({ href: categoryHref(c.slug), label: c.name })), { href: `/produits/${product.slug}`, label: product.name }]} className="text-muted-foreground mb-6" linkClassName="hover:text-foreground" />

      <div className="grid gap-8 rounded-2xl border border-[#e9e4da] bg-[#fffefa] p-4 shadow-[0_8px_32px_rgba(27,24,18,0.045)] sm:gap-10 sm:p-7 lg:grid-cols-[1.12fr_0.88fr] lg:p-9">
        <ProductGallery images={product.product_images} name={product.name} />
        <div>
          <h1 className="text-[2rem] leading-[1.08] tracking-[-0.035em] sm:text-[2.7rem]">{product.name}</h1>
          <p className="mt-5 text-[1.8rem] tracking-[-0.03em]">
            <span className="text-brass-deep font-bold">{formatEuros(product.daily_price_cents)}</span>
            <span className="text-muted-foreground text-base"> / jour</span>
          </p>
          <p className="mt-3">
            {product.stock_quantity > 0 ? (
              <span className="rounded bg-[#e7f3e8] px-2 py-1 text-xs font-medium text-[#24622b]">Disponible — {product.stock_quantity} en stock</span>
            ) : (
              <span className="bg-muted text-muted-foreground rounded px-2 py-1 text-xs font-medium">Sur demande</span>
            )}
          </p>
          {product.short_description && <p className="text-muted-foreground mt-4">{product.short_description}</p>}
          {features.length > 0 && (
            <div className="mt-5">
              <h2 className="mb-2 font-sans text-sm font-semibold">Caractéristiques :</h2>
              {featureList}
            </div>
          )}
          <div className="mt-6 border-t pt-6">
            <AddToCart
              product={{
                productId: product.id,
                slug: product.slug,
                name: product.name,
                imageUrl: product.product_images[0]?.url ?? null,
                dailyPriceCents: product.daily_price_cents,
                stock: product.stock_quantity,
                degressive: product.degressive_pricing ?? true,
              }}
            />
            <CompareToggle slug={product.slug} name={product.name} />
          </div>
          <p className="text-muted-foreground mt-4 text-xs">
            L&apos;ajout au panier ne réserve pas le matériel : la location est confirmée après acceptation du devis.
          </p>
        </div>
      </div>

      <div className="mt-8 rounded-2xl border border-[#e9e4da] bg-[#fffefa] px-5 shadow-[0_5px_22px_rgba(27,24,18,0.03)] sm:px-8">
        <ProductTabs
          tabs={[
            ...(product.description ? [{ label: "Description", content: <div className="product-description text-muted-foreground max-w-prose leading-relaxed [&_p]:my-3 [&_h2]:my-4 [&_h2]:text-xl [&_h3]:my-3 [&_h3]:text-lg [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-1 [&_a]:text-brass-deep [&_a]:underline" dangerouslySetInnerHTML={{ __html: sanitizeProductHtml(product.description) }} /> }] : []),
            ...(features.length ? [{ label: "Caractéristiques", content: featureList }] : []),
          ]}
        />
      </div>

      {similar.length > 0 && (
        <section aria-labelledby="similar-title" className="mt-14">
          <h2 id="similar-title" className="mb-6 text-[1.8rem] tracking-[-0.03em]">Produits similaires</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {similar.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}
    </div>
  );
}
