import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CategoryIcon } from "@/components/product/category-icon";
import { PageHero } from "@/components/site/page-hero";
import { getCategoryTree } from "@/lib/data/catalog";
import { categoryHref } from "@/lib/data/navigation";

export const metadata: Metadata = {
  title: "Catégories de matériel",
  description: "Mobilier, tables et chaises, sonorisation, éclairage, chapiteaux, vaisselle, décoration et matériel de réception.",
  alternates: { canonical: "/categories" },
};

export default async function CategoriesPage() {
  const tree = await getCategoryTree();
  const categories = tree.top;
  return (
    <>
      <PageHero title="Nos catégories" subtitle="Tout le matériel de votre événement, classé par univers." crumbs={[{ href: "/categories", label: "Catégories" }]} />
      <ul className="mx-auto grid max-w-7xl gap-6 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-3">
        {categories.map((c) => (
          <li key={c.id}>
            <Link href={`/catalogue?categorie=${c.slug}`} className="group block overflow-hidden rounded-2xl border border-[#e9e4da] bg-[#fffefa] shadow-[0_5px_22px_rgba(27,24,18,0.035)] transition-all duration-300 hover:-translate-y-1 hover:border-[#d8c69f] hover:shadow-[0_16px_38px_rgba(27,24,18,0.09)]">
              <div className="relative aspect-[3/2] overflow-hidden bg-[#f1eee8]">
                {c.image_url && (
                  <Image src={c.image_url} alt="" fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.055]" />
                )}
              </div>
              <div className="flex gap-3.5 p-5 sm:p-6">
                <CategoryIcon slug={c.slug} className="text-brass mt-1 size-5 shrink-0" />
                <div>
                  <h2 className="group-hover:text-brass-deep text-xl">{c.name}</h2>
                  {c.description && <p className="text-muted-foreground mt-1 text-sm">{c.description}</p>}
                </div>
              </div>
            </Link>
            {tree.children(c.id).length > 0 && (
              <ul aria-label={`Sous-catégories de ${c.name}`} className="mt-3 flex flex-wrap gap-2 text-sm">
                {tree.children(c.id).map((s) => (
                  <li key={s.id}><Link href={categoryHref(s.slug)} className="block rounded-full border border-[#e9e4da] bg-[#fffefa] px-3 py-1.5 text-[#716b61] transition-colors hover:border-[#c7a45b] hover:text-[#806126]">{s.name}</Link></li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
