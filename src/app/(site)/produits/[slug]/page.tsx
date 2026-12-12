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
import { getSettings } from "@/lib/data/settings";
import { getCurrentUser } from "@/lib/auth";
import { treeOptions } from "@/lib/categories";
import { productFormDefaults } from "@/lib/products/form-defaults";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { formatEuros } from "@/lib/pricing";
import { sanitizeProductHtml } from "@/lib/sanitize-html";
import { plainText } from "@/lib/seo/audit";
import { siteOpenGraph } from "@/lib/seo/metadata";
import { readProductLayout } from "@/lib/theme";
import { cn } from "@/lib/utils";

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

const CARD = "rounded-2xl border border-[#e9e4da] bg-[#fffefa] shadow-[0_8px_32px_rgba(27,24,18,0.045)]";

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
  const [similar, tree, adminEdit, eric, settings] = await Promise.all([
    getSimilarProducts(product.category_id, product.id),
    getCategoryTree(),
    loadAdminEdit(product.id),
    // Eric settings are admin-only under RLS: only enabled, show_on_site and the name are used (the floating chat is mounted on the same condition).
    (async () => getEricSettings(createAdminClient() ?? await createClient()))(),
    getSettings(),
  ]);
  const layout = readProductLayout(settings.theme);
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
  const description = product.description ? (
    <div className="product-description text-muted-foreground max-w-prose leading-relaxed [&_p]:my-3 [&_h2]:my-4 [&_h2]:text-xl [&_h3]:my-3 [&_h3]:text-lg [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-1 [&_a]:text-brass-deep [&_a]:underline" dangerouslySetInnerHTML={{ __html: sanitizeProductHtml(product.description) }} />
  ) : null;

  // Building blocks shared by every layout; each layout only arranges them.
  const gallery = <ProductGallery images={product.product_images} name={product.name} />;
  const summary = (
    <>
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
    </>
  );
  const featuresBlock = features.length > 0 && (
    <div className="mt-5">
      <h2 className="mb-2 font-sans text-sm font-semibold">Caractéristiques :</h2>
      {featureList}
    </div>
  );
  const cta = (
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
  );
  // `columns`: grid classes, since the block sits in a narrow sidebar in some layouts and full width in others.
  const reassurance = (columns: string) => (
    <ul className={cn("mt-6 grid gap-3 rounded-xl bg-[#f6f2ea] p-4 text-sm", columns)}>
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
  );
  const tabs = (description || features.length > 0) && (
    <div className="mt-8 rounded-2xl border border-[#e9e4da] bg-[#fffefa] px-5 shadow-[0_5px_22px_rgba(27,24,18,0.03)] sm:px-8">
      <ProductTabs
        tabs={[
          ...(description ? [{ label: "Description", content: description }] : []),
          ...(features.length ? [{ label: "Caractéristiques", content: featureList }] : []),
        ]}
      />
    </div>
  );
  // Description and features shown as plain sections instead of tabs (épurée, détaillée).
  const sections = (
    <>
      {description && (
        <section className="mt-8">
          <h2 className="mb-2 text-xl">Description</h2>
          {description}
        </section>
      )}
      {features.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-xl">Caractéristiques</h2>
          {featureList}
        </section>
      )}
    </>
  );

  const body = {
    classique: (
      <>
        <div className={cn(CARD, "grid gap-8 p-4 sm:gap-10 sm:p-7 lg:grid-cols-[1.12fr_0.88fr] lg:p-9")}>
          {gallery}
          <div>{summary}{featuresBlock}{cta}{reassurance("sm:grid-cols-3 lg:grid-cols-1")}</div>
        </div>
        {tabs}
      </>
    ),
    inverse: (
      <>
        <div className={cn(CARD, "grid gap-8 p-4 sm:gap-10 sm:p-7 lg:grid-cols-[0.88fr_1.12fr] lg:p-9")}>
          {/* Photos stay first on mobile, move right on large screens. */}
          <div className="lg:order-2">{gallery}</div>
          <div>{summary}{featuresBlock}{cta}{reassurance("sm:grid-cols-3 lg:grid-cols-1")}</div>
        </div>
        {tabs}
      </>
    ),
    galerie: (
      <>
        <div className={cn(CARD, "p-4 sm:p-7 lg:p-9")}>
          <div className="mx-auto max-w-4xl">{gallery}</div>
          <div className="mt-8 grid gap-8 border-t pt-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12">
            <div>{summary}{featuresBlock}</div>
            {/* Same CTA block, without its top rule: the column already starts the section. */}
            <div className="[&>#product-cta]:mt-0 [&>#product-cta]:border-t-0 [&>#product-cta]:pt-0">{cta}{reassurance("sm:grid-cols-3 lg:grid-cols-1")}</div>
          </div>
        </div>
        {tabs}
      </>
    ),
    epuree: (
      <div className="mx-auto max-w-3xl">
        {gallery}
        <div className="mt-8">{summary}{cta}{reassurance("sm:grid-cols-3")}</div>
        {sections}
      </div>
    ),
    detaillee: (
      <div className="grid gap-8 lg:grid-cols-[1.12fr_0.88fr] lg:items-start lg:gap-10">
        <div className="min-w-0">
          <div className={cn(CARD, "p-4 sm:p-7")}>{gallery}</div>
          {(description || features.length > 0) && <div className={cn(CARD, "mt-8 px-5 pb-8 sm:px-8")}>{sections}</div>}
        </div>
        <div className={cn(CARD, "p-5 sm:p-7 lg:sticky lg:top-24")}>{summary}{cta}{reassurance("sm:grid-cols-3 lg:grid-cols-1")}</div>
      </div>
    ),
  }[layout];

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-8 sm:px-6 lg:py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Breadcrumbs crumbs={[{ href: "/catalogue", label: "Catalogue" }, ...chain.map((c) => ({ href: categoryHref(c.slug), label: c.name })), { href: `/produits/${product.slug}`, label: product.name }]} className={cn("text-muted-foreground mb-6", layout === "epuree" && "mx-auto max-w-3xl")} linkClassName="hover:text-foreground" />
      {body}
      <ProductBundleBuilder product={product} products={similar} />
      <StickyCta targetId="product-cta" price={displayPrice} />
    </div>
  );
}
