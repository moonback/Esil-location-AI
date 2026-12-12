import type { Metadata } from "next";
import Link from "next/link";
import { LayoutGrid, Search } from "lucide-react";
import { RichText } from "@/components/cms/rich-text";
import { Button } from "@/components/ui/button";
import { CategoryIcon } from "@/components/product/category-icon";
import { MobileCatalogueDrawer } from "@/components/product/mobile-catalogue-drawer";
import { ProductCard } from "@/components/product/product-card";
import { PageHero } from "@/components/site/page-hero";
import { treeOptions } from "@/lib/categories";
import { getCategories, getCategoryTree, getFilterOptions, searchProducts, type CatalogSort, type FeatureFilter } from "@/lib/data/catalog";
import { categoryHref } from "@/lib/data/navigation";
import { getSettings } from "@/lib/data/settings";
import { fit } from "@/lib/seo/audit";
import { siteOpenGraph } from "@/lib/seo/metadata";
import { slugify } from "@/lib/slug";
import { cn } from "@/lib/utils";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
const euros = (v?: string) => {
  const n = v ? Number(v.replace(",", ".")) : NaN;
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : undefined;
};
const SORTS: { value: CatalogSort; label: string }[] = [
  { value: "pertinence", label: "Pertinence" },
  { value: "prix-asc", label: "Prix croissant" },
  { value: "prix-desc", label: "Prix décroissant" },
];
const field = "border-input h-11 rounded-lg border border-input bg-paper px-3 text-sm shadow-sm transition-shadow focus-visible:ring-2 focus-visible:ring-brass/30";
/** URL parameter of a feature filter: "Couleur" → "f-couleur". */
const filterKey = (label: string) => `f-${slugify(label)}`;

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const params = await searchParams;
  const slug = one(params.categorie);
  const category = slug ? (await getCategories()).find((c) => c.slug === slug) : undefined;
  const page = Math.max(1, Number.parseInt(one(params.page) ?? "1", 10) || 1);
  // Search, sort, price and feature filters create near-duplicate pages: keep them out of the index, still crawlable.
  const filtered = Object.keys(params).some((key) => key !== "categorie" && key !== "page");
  const name = category?.name.toLocaleLowerCase("fr-FR");
  const base = category ? categoryHref(category.slug) : "/catalogue";
  const pageSuffix = page > 1 ? ` – page ${page}` : "";
  const seoTitle = category?.seo_title?.trim();
  // Distinct title per paginated page avoids duplicate-title warnings.
  const title = seoTitle
    ? { absolute: `${seoTitle}${pageSuffix}` }
    : `${category ? `Location ${name}` : "Catalogue de location de matériel événementiel"}${pageSuffix}`;
  // The category description may hold up to 1000 characters: Google shows ≈ 160.
  const description = category?.seo_description?.trim()
    || (category?.description ? fit(category.description, 160) : undefined)
    || (category
      ? `Location ${name} pour vos événements : découvrez notre sélection, louez à la journée et demandez un devis personnalisé.`
      : "Tout notre matériel événementiel à la location : mobilier, sonorisation, éclairage, décoration. Tarifs à la journée et devis personnalisé.");
  const canonical = page > 1 ? `${base}${base.includes("?") ? "&" : "?"}page=${page}` : base;
  return {
    title,
    description,
    alternates: { canonical },
    robots: filtered ? { index: false, follow: true } : undefined,
    openGraph: {
      ...siteOpenGraph,
      type: "website",
      title: typeof title === "string" ? title : title.absolute,
      description,
      url: canonical,
      images: category?.image_url ? [{ url: category.image_url, alt: category.name }] : undefined,
    },
  };
}

export default async function CataloguePage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const q = one(params.q)?.slice(0, 100);
  const category = one(params.categorie);
  const min = one(params.min);
  const max = one(params.max);
  const sort = (SORTS.some((s) => s.value === one(params.tri)) ? one(params.tri) : "pertinence") as CatalogSort;
  const page = Math.max(1, Number.parseInt(one(params.page) ?? "1", 10) || 1);

  const [tree, settings] = await Promise.all([getCategoryTree(), getSettings()]);
  const filterOptions = await getFilterOptions(settings.catalog_filters, category);
  // Only values that exist among the options are applied: anything else in the URL is ignored.
  const features: FeatureFilter[] = filterOptions.flatMap((o) => {
    const value = one(params[filterKey(o.label)]);
    return value && o.values.includes(value) ? [{ label: o.label, value }] : [];
  });
  const result = await searchProducts({ q, category, minCents: euros(min), maxCents: euros(max), sort, page, features });
  const active = category ? tree.bySlug(category) : undefined;
  const chain = active ? tree.ancestors(active.id) : [];
  const subcategories = active ? tree.children(active.id) : [];

  /** Keeps every current parameter (search, price, sort, filters) and applies the changes. */
  const href = (changes: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    const current: Record<string, string | undefined> = { q, categorie: category, min, max, tri: sort === "pertinence" ? undefined : sort };
    for (const f of features) current[filterKey(f.label)] = f.value;
    for (const [k, v] of Object.entries({ ...current, ...changes })) if (v) sp.set(k, v);
    const s = sp.toString();
    return s ? `/catalogue?${s}` : "/catalogue";
  };
  // Changing category resets the filters: their values depend on the category.
  const categoryLink = (slug?: string) => href({ categorie: slug, page: undefined, ...Object.fromEntries(features.map((f) => [filterKey(f.label), undefined])) });

  return (
    <>
      <PageHero
        title={active ? active.name : "Catalogue de matériel événementiel"}
        subtitle={active?.description ?? "Tarifs TTC par jour de location, hors livraison. Le montant final figure sur votre devis."}
        crumbs={[{ href: "/catalogue", label: "Catalogue" }, ...chain.map((c) => ({ href: categoryHref(c.slug), label: c.name }))]}
        image={active?.image_url ?? undefined}
      >
        {subcategories.length > 0 && (
          <nav aria-label={`Sous-catégories de ${active!.name}`} className="mt-6">
            <ul className="flex flex-wrap gap-2 text-sm">
              {subcategories.map((c) => (
                <li key={c.id}><Link href={categoryLink(c.slug)} className="border-paper/30 hover:border-brass hover:text-brass block rounded-full border px-4 py-1.5">{c.name}</Link></li>
              ))}
            </ul>
          </nav>
        )}
      </PageHero>

      <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6 lg:py-12">
        <MobileCatalogueDrawer>
        <form action="/catalogue" className="mb-9 min-w-0 grid gap-3 rounded-2xl border border-border bg-paper p-4 shadow-[0_6px_24px_rgba(27,24,18,0.035)] sm:grid-cols-2 sm:p-5 lg:grid-cols-[1fr_12rem_7rem_7rem_11rem_auto]">
          <div className="relative">
            <label htmlFor="f-q" className="sr-only">Rechercher un matériel</label>
            <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden />
            <input id="f-q" name="q" type="search" defaultValue={q} placeholder="Rechercher un matériel…" className={cn(field, "w-full min-w-0 pl-9")} />
          </div>
          <label htmlFor="f-cat" className="sr-only">Catégorie</label>
          <select id="f-cat" name="categorie" defaultValue={category ?? ""} className={cn(field, "w-full min-w-0")}>
            <option value="">Toutes catégories</option>
            {treeOptions(tree.list).map((c) => <option key={c.id} value={tree.list.find((x) => x.id === c.id)!.slug}>{c.name}</option>)}
          </select>
          <label htmlFor="f-min" className="sr-only">Prix minimum par jour (€)</label>
          <input id="f-min" name="min" inputMode="decimal" defaultValue={min} placeholder="Prix min €" className={cn(field, "w-full min-w-0")} />
          <label htmlFor="f-max" className="sr-only">Prix maximum par jour (€)</label>
          <input id="f-max" name="max" inputMode="decimal" defaultValue={max} placeholder="Prix max €" className={cn(field, "w-full min-w-0")} />
          <label htmlFor="f-sort" className="sr-only">Trier par</label>
          <select id="f-sort" name="tri" defaultValue={sort} className={cn(field, "w-full min-w-0")}>
            {SORTS.map((s) => <option key={s.value} value={s.value}>Trier : {s.label}</option>)}
          </select>
          <Button type="submit" className="h-10">Filtrer</Button>
          {filterOptions.length > 0 && (
            <fieldset className="flex flex-wrap gap-3 sm:col-span-2 lg:col-span-6">
              <legend className="sr-only">Caractéristiques</legend>
              {filterOptions.map((o) => (
                <div key={o.label} className="min-w-0">
                  <label htmlFor={filterKey(o.label)} className="sr-only">{o.label}</label>
                  <select id={filterKey(o.label)} name={filterKey(o.label)} defaultValue={features.find((f) => f.label === o.label)?.value ?? ""} className={cn(field, "w-full min-w-0")}>
                    <option value="">{o.label} : tous</option>
                    {o.values.map((v) => <option key={v} value={v}>{o.label} : {v}</option>)}
                  </select>
                </div>
              ))}
            </fieldset>
          )}
        </form>

          <div className="my-7 border-t border-border" />
          <nav aria-labelledby="mobile-cat-title" className="lg:hidden">
            <h2 id="mobile-cat-title" className="mb-3 text-lg">Catégories</h2>
            <ul className="space-y-1 text-sm">
              <li><Link href={categoryLink(undefined)} aria-current={!category ? "page" : undefined} className={cn("block rounded-xl px-3 py-2.5", !category ? "bg-linen font-semibold text-brass-deep" : "hover:bg-linen")}>Toutes les catégories</Link></li>
              {tree.top.map((c) => <li key={c.id}>
                <Link href={categoryLink(c.slug)} aria-current={category === c.slug ? "page" : undefined} className={cn("block rounded-xl px-3 py-2.5", category === c.slug ? "bg-linen font-semibold text-brass-deep" : "hover:bg-linen")}>{c.name}</Link>
                {tree.children(c.id).length > 0 && <ul className="ml-4 border-l pl-3">{tree.children(c.id).map((s) => <li key={s.id}><Link href={categoryLink(s.slug)} aria-current={category === s.slug ? "page" : undefined} className="block rounded-md px-2 py-2">{s.name}</Link></li>)}</ul>}
              </li>)}
            </ul>
          </nav>
        </MobileCatalogueDrawer>
        {active?.intro && <RichText source={active.intro} className="text-muted-foreground mb-8 max-w-3xl" />}

        <div className="grid gap-8 lg:grid-cols-[15rem_1fr]">
          <aside aria-labelledby="cat-title" className="hidden h-fit rounded-2xl border border-border bg-paper p-4 shadow-[0_5px_20px_rgba(27,24,18,0.03)] lg:sticky lg:top-24 lg:block">
            <h2 id="cat-title" className="mb-3 px-2 text-lg">Catégories</h2>
            <ul className="space-y-0.5 text-sm">
              <li>
                <Link href={categoryLink(undefined)} aria-current={!category ? "page" : undefined} className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors", !category ? "bg-linen font-semibold text-brass-deep" : "text-taupe hover:bg-linen hover:text-ink-soft")}>
                  <LayoutGrid className="text-brass size-4" aria-hidden /> Toutes
                </Link>
              </li>
              {tree.top.map((c) => {
                const open = chain.some((a) => a.id === c.id);
                return (
                  <li key={c.id}>
                    <Link href={categoryLink(c.slug)} aria-current={category === c.slug ? "page" : undefined} className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors", category === c.slug ? "bg-linen font-semibold text-brass-deep" : "text-taupe hover:bg-linen hover:text-ink-soft")}>
                      <CategoryIcon slug={c.slug} className="text-brass size-4" /> {c.name}
                    </Link>
                    {open && tree.children(c.id).length > 0 && (
                      <ul className="ml-7 border-l pl-2">
                        {tree.children(c.id).map((s) => (
                          <li key={s.id}>
                            <Link href={categoryLink(s.slug)} aria-current={category === s.slug ? "page" : undefined} className={cn("block rounded-md px-2 py-1.5", category === s.slug ? "bg-linen font-medium" : "hover:bg-muted")}>{s.name}</Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </aside>

          <section aria-label="Résultats">
            <p className="text-muted-foreground mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm" aria-live="polite">
              <span>{result.total} produit{result.total > 1 ? "s" : ""}{q ? ` pour « ${q} »` : ""}</span>
              {features.length > 0 && <span>· {features.map((f) => `${f.label} : ${f.value}`).join(", ")}</span>}
              {(q || min || max || sort !== "pertinence" || features.length > 0) && (
                <Link href={category ? `/catalogue?categorie=${encodeURIComponent(category)}` : "/catalogue"} className="text-brass-deep underline underline-offset-2">
                  Réinitialiser les filtres
                </Link>
              )}
            </p>
            {result.products.length === 0 ? (
              <div className="rounded-2xl border border-border bg-paper p-8 shadow-[0_5px_22px_rgba(27,24,18,0.03)] sm:p-12">
                <h2 className="text-2xl">Aucun produit ne correspond</h2>
                <p className="text-muted-foreground mt-2">Élargissez la fourchette de prix, retirez un filtre ou essayez un autre mot-clé.</p>
                <Button asChild variant="outline" className="mt-6"><Link href="/catalogue">Voir tout le catalogue</Link></Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3 in-data-[card=compacte]:xl:grid-cols-4 in-data-[card=liste]:grid-cols-1 in-data-[card=liste]:xl:grid-cols-1 in-data-[card=grande]:grid-cols-1 in-data-[card=grande]:sm:grid-cols-2 in-data-[card=grande]:xl:grid-cols-2">
                {result.products.map((product, i) => <ProductCard key={product.id} product={product} priority={i < 3} />)}
              </div>
            )}

            {result.pageCount > 1 && (
              <nav aria-label="Pagination" className="mt-10 flex flex-wrap justify-center gap-2">
                {Array.from({ length: result.pageCount }, (_, i) => i + 1).map((p) => (
                  <Link
                    key={p}
                    href={href({ page: p > 1 ? String(p) : undefined })}
                    aria-current={p === result.page ? "page" : undefined}
                    className={cn("grid size-10 place-items-center rounded-xl border text-sm transition-colors", p === result.page ? "border-brass bg-brass font-semibold text-ink shadow-sm" : "border-input bg-paper text-taupe hover:border-brass hover:bg-linen")}
                  >
                    {p}
                  </Link>
                ))}
              </nav>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
