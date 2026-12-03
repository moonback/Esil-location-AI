import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BadgeCheck, Check, FileCheck2, Truck } from "lucide-react";
import { AddToCart } from "@/components/cart/add-to-cart";
import { ProductGallery } from "@/components/product/product-gallery";
import { ProductTabs } from "@/components/product/product-tabs";
import { CompareToggle } from "@/components/product/compare";
import { ProductBundleBuilder } from "@/components/product/product-bundle-builder";
import { AdminProductEdit } from "@/components/product/admin-product-edit";
import { AskAssistantButton } from "@/components/eric/ask-assistant-button";
import { getEricSettings } from "@/lib/eric/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { StickyCta } from "@/components/product/sticky-cta";
import { Breadcrumbs } from "@/components/site/page-hero";
import { getCategoryTree, getProductBySlug, getSimilarProducts } from "@/lib/data/catalog";
import { categoryHref } from "@/lib/data/navigation";
import { getCurrentUser } from "@/lib/auth";
import { treeOptions } from "@/lib/categories";
import { productFormDefaults } from "@/lib/products/form-defaults";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { formatEuros } from "@/lib/pricing";
import { sanitizeProductHtml } from "@/lib/sanitize-html";
import { plainText } from "@/lib/seo/audit";
import { siteOpenGraph } from "@/lib/seo/metadata";

type Params = Promise<{ slug: string }>;

/** Full product row and category list for the edit modal, loaded only for admins. */
async function loadAdminEdit(productId: string) {
  const session = await getCurrentUser();
  if (session?.profile.role !== "admin") return null;
  const db = await createClient();
  const [{ data: row }, { data: categories }] = await Promise.all([
    db.from("products").select("*, product_images(id, url, sort_order)").eq("id", productId).order("sort_order", { referencedTable: "product_images" }).maybeSingle(),
    db.from("categories").select("id, name, slug, parent_id, sort_order").order("sort_order").order("name"),
  ]);
  return row ? { row, categories: treeOptions(categories ?? []) } : null;
}
type Feature = { label: string; value: string };

// Only promises the site already makes elsewhere (quote page, delivery choice in the cart).
const REASSURANCE = [
  { icon: FileCheck2, title: "Devis gratuit", text: "Sans engagement, rien n'est réservé avant votre accord." },
  { icon: Truck, title: "Livraison ou retrait", text: "Au choix, à préciser dans votre demande." },
  { icon: BadgeCheck, title: "Validation en ligne", text: "Vous acceptez le devis détaillé en un clic." },
];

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
  const [similar, tree, adminEdit, eric] = await Promise.all([
    getSimilarProducts(product.category_id, product.id),
    getCategoryTree(),
    loadAdminEdit(product.id),
    // Eric settings are admin-only under RLS: only enabled, show_on_site and the name are used (the floating chat is mounted on the same condition).
    (async () => getEricSettings(createAdminClient() ?? await createClient()))(),
  ]);
  const chain = tree.ancestors(product.category_id);
  const features = (Array.isArray(product.features) ? product.features : []) as Feature[];
  // Whole euros read cleaner ("259 €"); keep cents only when there are some. 0 € means quote-only.
  const displayPrice = product.daily_price_cents > 0 ? formatEuros(product.daily_price_cents).replace(/,00(?=\s*€)/, "") : null;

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
          {adminEdit ? (
            <div className="mb-4">
              <AdminProductEdit product={{ id: product.id, slug: product.slug }} categories={adminEdit.categories} defaults={productFormDefaults(adminEdit.row)} images={adminEdit.row.product_images} />
            </div>
          ) : null}
          <h1 className="text-[2rem] leading-[1.08] tracking-[-0.035em] sm:text-[2.7rem]">{product.name}</h1>
          <p className="mt-5 text-[1.8rem] tracking-[-0.03em]">
            {displayPrice ? (
              <>
                <span className="text-brass-deep font-bold">{displayPrice}</span>
                <span className="text-muted-foreground text-base"> TTC / jour</span>
              </>
            ) : (
              <span className="text-brass-deep font-bold">Sur devis</span>
            )}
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
          <div id="product-cta" className="mt-6 scroll-mt-24 border-t pt-6">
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
            {eric?.enabled && eric.show_on_site ? <AskAssistantButton name={product.name} slug={product.slug} assistantName={eric.assistant_name} /> : null}
          </div>
          <ul className="mt-6 grid gap-3 rounded-xl bg-[#f6f2ea] p-4 text-sm sm:grid-cols-3 lg:grid-cols-1">
            {REASSURANCE.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3">
                <Icon className="text-brass-deep mt-0.5 size-5 shrink-0" aria-hidden />
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="text-muted-foreground">{text}</span>
                </span>
              </li>
            ))}
          </ul>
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

      <ProductBundleBuilder product={product} products={similar} />
      <StickyCta targetId="product-cta" price={displayPrice} />
    </div>
  );
}
