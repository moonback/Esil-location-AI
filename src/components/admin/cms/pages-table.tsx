import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";
import { deletePage } from "@/app/actions/admin-cms";
import { ActionButton } from "@/components/admin/action-button";
import { DataTable } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { HOME_SLUG, readContent } from "@/lib/cms/schema";
import { createClient } from "@/lib/supabase/server";

const frDateTime = (iso: string) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" }).format(new Date(iso));

export const isFuture = (iso: string) => new Date(iso).getTime() > Date.now();

/** Versions are sorted newest first: the live one is the first whose date has passed. */
export const liveVersionId = (versions: { id: string; publish_at: string }[]) => versions.find((v) => !isFuture(v.publish_at))?.id;

/** Publication state from the versions: draft only, live, scheduled, or taken offline. */
export function pageStatus(isActive: boolean, versions: { publish_at: string }[]) {
  const now = Date.now();
  const live = versions.some((v) => new Date(v.publish_at).getTime() <= now);
  const next = versions.map((v) => v.publish_at).filter((d) => new Date(d).getTime() > now).sort()[0];
  if (!isActive) return { label: "Hors ligne", tone: "bg-muted text-muted-foreground" };
  if (live) return { label: next ? `En ligne · mise à jour le ${frDateTime(next)}` : "En ligne", tone: "bg-[#e7f3e8] text-[#24622b]" };
  if (next) return { label: `Programmée le ${frDateTime(next)}`, tone: "bg-[#fdf3dc] text-[#7a5a12]" };
  return { label: "Brouillon", tone: "bg-muted text-muted-foreground" };
}

export async function PagesTable({ kind }: { kind: "page" | "post" }) {
  const db = await createClient();
  const { data } = await db
    .from("pages")
    .select("id, slug, draft, is_active, updated_at, page_versions(publish_at), blog_categories(name)")
    .eq("kind", kind)
    .order("updated_at", { ascending: false });
  const list = (data ?? []).sort((a, b) => Number(b.slug === HOME_SLUG) - Number(a.slug === HOME_SLUG));

  return (
    <DataTable head={kind === "post" ? ["Titre", "Catégorie", "Statut", "Modifié le", "Actions"] : ["Titre", "Adresse", "Statut", "Modifié le", "Actions"]} empty={list.length ? undefined : kind === "post" ? "Aucun article." : "Aucune page."}>
      {list.map((p) => {
        const status = pageStatus(p.is_active, p.page_versions);
        const title = readContent(p.draft).title || p.slug;
        const home = kind === "page" && p.slug === HOME_SLUG;
        return (
          <tr key={p.id}>
            <td className="font-medium"><Link href={`/admin/pages/${p.id}`} className="hover:underline">{title}</Link>{home && <span className="text-brass-deep ml-2 text-xs">Accueil</span>}</td>
            <td className="text-muted-foreground">{kind === "post" ? (p.blog_categories?.name ?? "—") : home ? "/" : `/${p.slug}`}</td>
            <td><span className={`rounded px-2 py-0.5 whitespace-nowrap ${status.tone}`}>{status.label}</span></td>
            <td className="text-muted-foreground whitespace-nowrap">{frDateTime(p.updated_at)}</td>
            <td>
              <div className="flex gap-1">
                <Button asChild size="icon-sm" variant="ghost" aria-label={`Modifier ${title}`}><Link href={`/admin/pages/${p.id}`}><Pencil /></Link></Button>
                {!home && (
                  <ActionButton
                    action={deletePage.bind(null, p.id)}
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Supprimer ${title}`}
                    confirm={{ title: `Supprimer « ${title} » ?`, description: "La page, son brouillon et tout son historique seront supprimés définitivement. Pour la retirer du site sans la perdre, mettez-la hors ligne.", label: "Supprimer" }}
                  >
                    <Trash2 className="text-destructive" />
                  </ActionButton>
                )}
              </div>
            </td>
          </tr>
        );
      })}
    </DataTable>
  );
}
