import { redirect } from "next/navigation";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { runEricTool } from "@/lib/eric/tools";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Ouvrir une fiche" };

const SECTION_BY_PREFIX = { DEM: "demandes", DEV: "devis", LOC: "locations" } as const;

/** Target of the DEM-/DEV-/LOC- links in Eric's chat: resolves the number with the same lookup as naviguer_backoffice. */
export default async function OpenReferencePage({ searchParams }: PageProps<"/admin/assistant/ouvrir">) {
  const ref = (await searchParams).ref;
  const reference = typeof ref === "string" ? ref.trim().slice(0, 40) : "";
  const prefix = reference.slice(0, 3) as keyof typeof SECTION_BY_PREFIX;
  const section = SECTION_BY_PREFIX[prefix];
  if (section) {
    // The admin layout already checked the role; RLS backs the lookup.
    const result = await runEricTool(await createClient(), "naviguer_backoffice", { section, reference });
    if (typeof result.navigateTo === "string") redirect(result.navigateTo);
  }
  return (
    <>
      <AdminHeader title="Fiche introuvable" />
      <Panel><p className="text-sm">Aucune fiche ne correspond à la référence « {reference || "—"} ».</p></Panel>
    </>
  );
}
