import "server-only";
import { cache } from "react";
import { FALLBACK_FOOTER, FALLBACK_MAIN, floatingContactSchema, footerMenuSchema, mainMenuSchema, type MainItem } from "@/lib/cms/menu";
import type { CmsImage } from "@/lib/cms/schema";
import { createClient } from "@/lib/supabase/server";
import { getCategoryTree, getProductsByIds } from "./catalog";
import { getSettings } from "./settings";

export type NavLink = { label: string; href: string };
export type NavItem = {
  id: string;
  label: string;
  href: string;
  columns: { title: string; links: NavLink[] }[];
  featured: { id: string; name: string; href: string; imageUrl: string | null; dailyPriceCents: number }[];
  promo: { image: CmsImage; label: string; href: string } | null;
  layout: MainItem["layout"];
  intro: string;
};

export const categoryHref = (slug: string) => `/catalogue?categorie=${slug}`;

/** Menus as the header and footer render them: category columns resolved, missing products skipped. */
export const getNavigation = cache(async () => {
  const db = await createClient();
  const [{ data: rows }, tree] = await Promise.all([db.from("menus").select("key, items"), getCategoryTree()]);
  const read = <T,>(key: string, schema: { safeParse: (v: unknown) => { success: boolean; data?: T } }, fallback: T) => {
    const parsed = schema.safeParse(rows?.find((r) => r.key === key)?.items);
    return parsed.success ? parsed.data! : fallback;
  };
  const main = read("main", mainMenuSchema, FALLBACK_MAIN);
  const footer = read("footer", footerMenuSchema, FALLBACK_FOOTER);

  const products = await getProductsByIds([...new Set(main.flatMap((i) => i.featured_product_ids))]);
  const toLinks = (cats: { name: string; slug: string }[]) => cats.map((c) => ({ label: c.name, href: categoryHref(c.slug) }));

  const items: NavItem[] = main.map((item) => ({
    id: item.id,
    label: item.label,
    href: item.href,
    columns: item.columns
      .map((col) => {
        const parent = col.category && col.category !== "*" ? tree.bySlug(col.category) : undefined;
        const auto = col.category === "*" ? toLinks(tree.top) : parent ? [{ label: `Tout ${parent.name.toLowerCase()}`, href: categoryHref(parent.slug) }, ...toLinks(tree.children(parent.id))] : [];
        return { title: col.title || parent?.name || "", links: [...auto, ...col.links] };
      })
      .filter((col) => col.links.length > 0),
    featured: item.featured_product_ids.flatMap((id) => {
      const p = products.find((x) => x.id === id);
      return p ? [{ id: p.id, name: p.name, href: `/produits/${p.slug}`, imageUrl: p.product_images[0]?.url ?? null, dailyPriceCents: p.daily_price_cents }] : [];
    }),
    promo: item.promo,
    layout: "showcase" as MainItem["layout"],
    intro: "Tout le matériel pour vos soirées, livré et installé.",
  }));

  return { main: items, footer };
});

export async function getFloatingContact() {
  const parsed = floatingContactSchema.safeParse((await getSettings()).floating_contact);
  return parsed.success && parsed.data.enabled ? parsed.data : null;
}
