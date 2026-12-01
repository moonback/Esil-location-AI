import { ContactEditor, FiltersEditor, FooterMenuEditor, MainMenuEditor } from "@/components/admin/cms/navigation-editor";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { categoryTree } from "@/lib/categories";
import { FALLBACK_FOOTER, FALLBACK_MAIN, floatingContactSchema, footerMenuSchema, mainMenuSchema } from "@/lib/cms/menu";
import { HOME_SLUG } from "@/lib/cms/schema";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Navigation" };

export default async function AdminNavigationPage() {
  const db = await createClient();
  const [{ data: menus }, { data: categories }, { data: products }, { data: media }, { data: pages }, { data: settings }] = await Promise.all([
    db.from("menus").select("key, items"),
    db.from("categories").select("id, slug, name, parent_id, sort_order").eq("is_active", true).order("sort_order").order("name"),
    db.from("products").select("id, name, features").eq("is_active", true).order("name"),
    db.from("media").select("id, url, alt, focus, folder").order("created_at", { ascending: false }).limit(500),
    db.from("published_pages").select("kind, slug, content->>title").neq("slug", HOME_SLUG),
    db.from("company_settings").select("catalog_filters, floating_contact").eq("id", 1).single(),
  ]);

  const main = mainMenuSchema.safeParse(menus?.find((m) => m.key === "main")?.items);
  const footer = footerMenuSchema.safeParse(menus?.find((m) => m.key === "footer")?.items);
  const tree = categoryTree(categories ?? []);
  // "Mobilier › Lounge" style names so the team can tell levels apart in the selects.
  const path = (id: string) => tree.ancestors(id).map((c) => c.name).join(" › ");
  const links = [
    { label: "Accueil", href: "/" },
    { label: "Catalogue", href: "/catalogue" },
    { label: "Catégories", href: "/categories" },
    { label: "Blog", href: "/blog" },
    { label: "FAQ", href: "/faq" },
    { label: "Contact", href: "/contact" },
    { label: "Demande de devis", href: "/demande-de-devis" },
    ...(pages ?? []).map((p) => ({ label: String(p.title ?? p.slug), href: p.kind === "post" ? `/blog/${p.slug}` : `/${p.slug}` })),
    ...tree.list.map((c) => ({ label: `Catégorie : ${path(c.id)}`, href: `/catalogue?categorie=${c.slug}` })),
  ];
  const featureLabels = [...new Set((products ?? []).flatMap((p) => (Array.isArray(p.features) ? p.features : []).map((f) => String((f as { label?: string }).label ?? "").trim()).filter(Boolean)))].sort((a, b) => a.localeCompare(b, "fr"));
  const opts = {
    links,
    categories: tree.list.filter((c) => tree.children(c.id).length > 0).map((c) => ({ slug: c.slug, name: path(c.id) })),
    products: (products ?? []).map((p) => ({ id: p.id, name: p.name })),
    media: media ?? [],
  };

  return (
    <>
      <AdminHeader title="Navigation" description="Menu principal (méga menu), pied de page, filtres du catalogue et bouton de contact." />
      <div className="space-y-6">
        <Panel title="Menu principal" description="Structurez les entrées et sous-menus visibles dans l’en-tête du site.">
          {!main.success && <p className="text-destructive mb-3 text-sm">Le menu enregistré était illisible : il a été remplacé par le menu par défaut.</p>}
          <MainMenuEditor initial={main.success ? main.data : FALLBACK_MAIN} opts={opts} />
        </Panel>
        <Panel title="Pied de page" description="Organisez les liens utiles et les rubriques du pied de page.">
          <FooterMenuEditor initial={footer.success ? footer.data : FALLBACK_FOOTER} opts={opts} />
        </Panel>
        <Panel title="Filtres du catalogue" description="Choisissez les caractéristiques proposées comme filtres aux visiteurs.">
          <FiltersEditor available={featureLabels} initial={settings?.catalog_filters ?? []} />
        </Panel>
        <Panel title="Bouton de contact flottant" description="Configurez le raccourci de contact affiché sur les pages publiques.">
          <ContactEditor initial={floatingContactSchema.safeParse(settings?.floating_contact).data ?? floatingContactSchema.parse({})} />
        </Panel>
      </div>
    </>
  );
}
