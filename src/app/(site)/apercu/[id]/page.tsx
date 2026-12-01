import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Blocks } from "@/components/cms/blocks";
import { requireAdmin } from "@/lib/auth";
import { readContent } from "@/lib/cms/schema";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Aperçu", robots: { index: false, follow: false } };

/** Draft preview, admins only (RLS hides `pages` from everyone else anyway). */
export default async function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin();
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await createClient();
  const { data: page } = await db.from("pages").select("id, kind, draft").eq("id", id).maybeSingle();
  if (!page) notFound();
  const content = readContent(page.draft);

  return (
    <>
      <div role="status" className="bg-brass text-ink sticky top-16 z-30 flex flex-wrap items-center justify-center gap-3 px-4 py-2 text-sm font-medium">
        Aperçu du brouillon : cette version n&apos;est pas visible des visiteurs.
        <Link href={`/admin/pages/${page.id}`} className="underline underline-offset-2">Retour à l&apos;éditeur</Link>
      </div>
      {page.kind === "post" && content.excerpt && <p className="mx-auto max-w-3xl px-4 pt-12 text-xl leading-relaxed sm:px-6">{content.excerpt}</p>}
      <Blocks blocks={content.blocks} title={content.title} />
    </>
  );
}
