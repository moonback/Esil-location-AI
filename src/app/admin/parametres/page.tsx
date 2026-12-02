import { saveCmsAiModel } from "@/app/actions/admin-cms-ai";
import { OpenRouterModelSettings } from "@/components/admin/openrouter-model-settings";
import { SettingsForm } from "@/components/admin/settings-form";
import { AdminHeader } from "@/components/admin/ui";
import { getOpenRouterModels } from "@/lib/openrouter-models";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Paramètres" };

const CMS_AI_TEXTS = {
  trigger: "Modèle IA des pages",
  description: "Modèle OpenRouter utilisé par « Générer avec l'IA » dans l'éditeur de pages. Tant qu'aucun n'est choisi, le modèle SEO est utilisé.",
  storage: "Le choix est enregistré dans les paramètres du site.",
};

export default async function AdminSettingsPage() {
  const db = await createClient();
  const [{ data: s }, { data: seo }, catalog] = await Promise.all([
    db.from("company_settings").select("*").eq("id", 1).single(),
    db.from("seo_settings").select("openrouter_model").eq("id", 1).maybeSingle(),
    getOpenRouterModels(),
  ]);
  if (!s) throw new Error("company_settings row missing");
  return (
    <>
      <AdminHeader
        title="Paramètres"
        description="Ces informations apparaissent sur le site, les emails et les devis PDF."
        actions={<OpenRouterModelSettings selectedModel={s.cms_ai_model ?? seo?.openrouter_model ?? ""} models={catalog.models} apiKeyConfigured={Boolean(process.env.OPENROUTER_API_KEY)} save={saveCmsAiModel} texts={CMS_AI_TEXTS} image={{ selectedModel: s.cms_ai_image_model ?? process.env.OPENROUTER_IMAGE_MODEL ?? "google/gemini-2.5-flash-image", models: catalog.imageModels }} />}
      />
      <SettingsForm
        logoUrl={s.logo_url}
        defaults={{
          company_name: s.company_name,
          address: s.address ?? "",
          postal_code: s.postal_code ?? "",
          city: s.city ?? "",
          phone: s.phone ?? "",
          email: s.email ?? "",
          siret: s.siret ?? "",
          vat_number: s.vat_number ?? "",
          legal_notice: s.legal_notice ?? "",
          rental_terms: s.rental_terms ?? "",
          delivery_fee_cents: s.delivery_fee_cents,
          quote_validity_days: s.quote_validity_days,
          duration_coefficients: s.duration_coefficients ?? [1],
          quote_default_conditions: s.quote_default_conditions ?? "",
          quote_footer: s.quote_footer ?? "",
          admin_notification_email: s.admin_notification_email ?? "",
          announcement_text: s.announcement_text ?? "",
          announcement_link: s.announcement_link ?? "",
          announcement_starts_on: s.announcement_starts_on ?? "",
          announcement_ends_on: s.announcement_ends_on ?? "",
        }}
      />
    </>
  );
}
