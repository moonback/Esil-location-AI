import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { z } from "zod";
import { cancelScheduled, restoreVersion, setPageActive } from "@/app/actions/admin-cms";
import { ActionButton } from "@/components/admin/action-button";
import { PageEditor } from "@/components/admin/cms/page-editor";
import { isFuture, liveVersionId, pageStatus } from "@/components/admin/cms/pages-table";
import { AdminHeader } from "@/components/admin/ui";
import { PublicationHistoryDialog } from "@/components/admin/cms/publication-history-dialog";
import { HOME_SLUG, readContent } from "@/lib/cms/schema";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Modifier la page" };

const frDateTime = (iso: string) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris" }).format(new Date(iso));

export default async function EditPage({ params }: PageProps<"/admin/pages/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await createClient();
  const [{ data: page }, { data: versions }, { data: media }, { data: products }, { data: categories }, { data: faq }, { data: blogCategories }] = await Promise.all([
    db.from("pages").select("*").eq("id", id).maybeSingle(),
    db.from("page_versions").select("id, publish_at, created_at, content, profiles(first_name, last_name)").eq("page_id", id).order("publish_at", { ascending: false }).limit(30),
    db.from("media").select("id, url, alt, focus, folder, media_type").order("created_at", { ascending: false }).limit(500),
    db.from("products").select("id, name").eq("is_active", true).order("name"),
    db.from("categories").select("slug, name").eq("is_active", true).order("sort_order"),
    db.from("faq_items").select("theme"),
    db.from("blog_categories").select("id, name").order("sort_order").order("name"),
  ]);
  if (!page) notFound();

  const content = readContent(page.draft);
  const isHome = page.kind === "page" && page.slug === HOME_SLUG;
  const list = versions ?? [];
  const liveId = liveVersionId(list);
  const live = list.find((v) => v.id === liveId);
  const unpublished = !!live && JSON.stringify(readContent(live.content)) !== JSON.stringify(content);
  const status = pageStatus(page.is_active, list);
  const publicUrl = isHome ? "/" : page.kind === "post" ? `/blog/${page.slug}` : `/${page.slug}`;
  const back = page.kind === "post" ? { href: "/admin/blog", label: "Blog" } : { href: "/admin/pages", label: "Pages" };

  return (
    <>
      <Link href={back.href} className="text-muted-foreground hover:text-foreground mb-3 inline-flex items-center gap-1 text-sm"><ArrowLeft className="size-4" /> {back.label}</Link>
      <AdminHeader
        title={content.title || "Sans titre"}
        description={`${status.label}${unpublished ? " · le brouillon contient des modifications non publiées" : ""}`}
        actions={
          <>
            {liveId && page.is_active && <Link href={publicUrl} target="_blank" className="text-brass-deep inline-flex items-center gap-1 self-center text-sm underline">Voir en ligne <ExternalLink className="size-3.5" /></Link>}
            <PublicationHistoryDialog>
              {list.length === 0 ? (
                <p className="text-muted-foreground text-sm">Jamais publiée.</p>
              ) : (
                <ol className="max-h-[65vh] space-y-3 overflow-y-auto text-sm">
                  {list.map((v) => {
                    const future = isFuture(v.publish_at);
                    const author = [v.profiles?.first_name, v.profiles?.last_name].filter(Boolean).join(" ");
                    return (
                      <li key={v.id} className="border-b pb-3 last:border-0">
                        <p className="font-medium">
                          {frDateTime(v.publish_at)}
                          {v.id === liveId && <span className="ml-2 rounded bg-[#e7f3e8] px-1.5 py-0.5 text-xs text-[#24622b]">En ligne</span>}
                          {future && <span className="ml-2 rounded bg-[#fdf3dc] px-1.5 py-0.5 text-xs text-[#7a5a12]">Programmée</span>}
                        </p>
                        <p className="text-muted-foreground text-xs">{readContent(v.content).title}{author && " · par " + author}</p>
                        <div className="mt-1">
                          {future ? (
                            <ActionButton action={cancelScheduled.bind(null, v.id)} size="sm" variant="ghost" confirm={{ title: "Annuler cette publication programmée ?", description: "La version reste dans votre brouillon tant que vous ne le modifiez pas.", label: "Annuler la programmation" }}>Annuler</ActionButton>
                          ) : v.id !== liveId ? (
                            <ActionButton action={restoreVersion.bind(null, v.id)} size="sm" variant="ghost" confirm={{ title: "Restaurer cette version ?", description: "Elle est remise en ligne immédiatement et remplace aussi votre brouillon actuel.", label: "Restaurer" }}>Restaurer</ActionButton>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </PublicationHistoryDialog>
            {!isHome && (
              <ActionButton action={setPageActive.bind(null, page.id, !page.is_active)} variant="outline">
                {page.is_active ? "Mettre hors ligne" : "Remettre en ligne"}
              </ActionButton>
            )}
          </>
        }
      />
      <div>
        <PageEditor
          // Remount when the stored draft changes (save, restore) so the form shows what is in the database.
          key={page.updated_at}
          id={page.id}
          kind={page.kind}
          isHome={isHome}
          initial={content}
          initialSlug={page.slug}
          initialCategoryId={page.category_id}
          blogCategories={blogCategories ?? []}
          opts={{
            media: (media ?? []).filter((m) => m.media_type === "image").map((m) => ({ id: m.id, url: m.url, alt: m.alt, focus: m.focus, folder: m.folder })),
            videos: (media ?? []).filter((m) => m.media_type === "video").map((m) => ({ id: m.id, url: m.url, alt: m.alt, folder: m.folder })),
            products: products ?? [],
            categories: categories ?? [],
            themes: [...new Set((faq ?? []).map((f) => f.theme))].sort(),
          }}
        />

      </div>
    </>
  );
}
