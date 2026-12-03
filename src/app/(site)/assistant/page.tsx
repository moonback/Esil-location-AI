import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicAssistant } from "@/components/eric/public-assistant";
import { Emblem } from "@/components/site/logo";
import { ERIC_PUBLIC_DEFAULT_GREETING, ERIC_PUBLIC_DEFAULT_SUGGESTIONS } from "@/lib/eric/config";
import { getEricSettings } from "@/lib/eric/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Assistant",
  description: "Posez vos questions sur le matériel en location : catalogue, fiches produits et disponibilités.",
  robots: { index: false },
};

export default async function AssistantPage() {
  // Eric settings are admin-only under RLS; only enabled, show_on_site and the name are used here.
  const settings = await getEricSettings(createAdminClient() ?? await createClient());
  if (!settings?.enabled || !settings.show_on_site) notFound();
  return (
    <PublicAssistant
      name={settings.assistant_name}
      emblem={<Emblem />}
      greeting={settings.public_greeting?.trim() || ERIC_PUBLIC_DEFAULT_GREETING}
      // false only once migration 059 is applied and the admin turned the suggestions off.
      suggestions={settings.public_suggestions_enabled === false ? [] : settings.public_suggestions?.length ? settings.public_suggestions.map((text) => ({ label: text, prompt: text })) : ERIC_PUBLIC_DEFAULT_SUGGESTIONS}
    />
  );
}
