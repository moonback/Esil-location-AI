import { Mail, MailOpen, Trash2 } from "lucide-react";
import { deleteMessage, setMessageRead } from "@/app/actions/admin-ops";
import { ActionButton } from "@/components/admin/action-button";
import { AdminHeader, Pagination, Panel, pageRange, queryHref, readPage, ADMIN_PAGE_SIZE } from "@/components/admin/ui";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Messages" };

export default async function AdminMessagesPage({ searchParams }: PageProps<"/admin/messages">) {
  const page = readPage((await searchParams).page);
  const db = await createClient();
  const { data: messages, count } = await db
    .from("contact_messages")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(...pageRange(page));

  return (
    <>
      <AdminHeader title="Messages de contact" description={`${count ?? 0} message(s) reçus via la page Contact`} />
      <Panel title="Boîte de réception" description="Messages récents, coordonnées de l’expéditeur et suivi lu / non lu.">
        {!messages?.length && <p className="text-muted-foreground py-8 text-center text-sm">Aucun message.</p>}
        <ul className="divide-y">
          {(messages ?? []).map((m) => (
            <li key={m.id} className={cn("rounded-xl px-4 py-4 transition-colors hover:bg-muted/30", !m.is_read && "border-l-brass border-l-4 bg-brass/[0.045]")}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className={cn(!m.is_read && "font-semibold")}>{m.name}</p>
                  <p className="text-muted-foreground text-sm">
                    <a href={`mailto:${m.email}`} className="hover:underline">{m.email}</a>
                    {m.phone && <> — <a href={`tel:${m.phone.replace(/\s/g, "")}`} className="hover:underline">{m.phone}</a></>}
                    {" — "}{new Date(m.created_at).toLocaleString("fr-FR")}
                  </p>
                </div>
                <div className="flex gap-1">
                  <ActionButton action={setMessageRead.bind(null, m.id, !m.is_read)} size="sm" variant="ghost">
                    {m.is_read ? <><Mail /> Marquer non lu</> : <><MailOpen /> Marquer lu</>}
                  </ActionButton>
                  <ActionButton action={deleteMessage.bind(null, m.id)} size="icon-sm" variant="ghost" aria-label={`Supprimer le message de ${m.name}`} confirm={{ title: "Supprimer ce message ?", description: "Suppression définitive.", label: "Supprimer" }}>
                    <Trash2 className="text-destructive" />
                  </ActionButton>
                </div>
              </div>
              <p className="mt-3 whitespace-pre-line rounded-lg bg-muted/35 px-3 py-3 text-sm leading-6">{m.message}</p>
            </li>
          ))}
        </ul>
        <Pagination page={page} pageCount={Math.ceil((count ?? 0) / ADMIN_PAGE_SIZE)} href={(p) => queryHref("/admin/messages", { page: p })} />
      </Panel>
    </>
  );
}
