import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { EricMessageList } from "@/components/eric/eric-message-list";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { getEricSettings } from "@/lib/eric/server";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Session de l'assistant" };

/** One Eric session: the written conversation, or for a voice call the actions taken (voice transcripts are not stored). */
export default async function EricSessionPage({ params }: PageProps<"/admin/assistant/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await createClient();
  const [settings, { data: session }, { data: messages }] = await Promise.all([
    getEricSettings(db),
    db.from("eric_sessions").select("id, admin_id, mode, page_path, started_at").eq("id", id).maybeSingle(),
    db.from("eric_messages").select("*").eq("session_id", id).order("created_at"),
  ]);
  if (!session) notFound();
  const { data: admin } = await db.from("profiles").select("first_name, last_name, email").eq("id", session.admin_id).maybeSingle();
  const name = settings?.assistant_name ?? "Eric";
  const who = [admin?.first_name, admin?.last_name].filter(Boolean).join(" ") || admin?.email || "—";
  const voice = session.mode !== "text";

  return (
    <>
      <AdminHeader
        title={`${voice ? "Appel vocal" : "Conversation écrite"} du ${new Date(session.started_at).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })}`}
        description={`${who} · depuis ${session.page_path}`}
        actions={<Button asChild variant="outline" size="lg"><Link href="/admin/assistant"><ArrowLeft className="size-4" /> Retour</Link></Button>}
      />
      <Panel
        title={voice ? "Actions effectuées" : "Conversation"}
        description={voice ? "La transcription vocale n'est pas conservée ; chaque action d'outil l'est, avec ses paramètres et son résultat." : "Messages et actions d'outil, dépliables pour voir les paramètres et le résultat."}
      >
        {messages?.length ? <div className="max-w-3xl"><EricMessageList messages={messages} name={name} /></div> : <p className="text-muted-foreground text-sm">Aucun message ni action enregistré pour cette session.</p>}
      </Panel>
    </>
  );
}
