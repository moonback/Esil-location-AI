import { SettingsForm } from "@/components/admin/settings-form";
import { AdminHeader } from "@/components/admin/ui";
import { createClient } from "@/lib/supabase/server";
import type { AnnouncementVariant } from "@/lib/validation";

export const metadata = { title: "Paramètres" };

export default async function AdminSettingsPage() {
  const db = await createClient();
  const { data: s } = await db.from("company_settings").select("*").eq("id", 1).single();
  if (!s) throw new Error("company_settings row missing");
  return (
    <>
      <AdminHeader
        title="Paramètres"
        description="Ces informations apparaissent sur le site, les emails et les devis PDF."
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
          announcement_variant: (s.announcement_variant ?? "classic") as AnnouncementVariant,
          announcement_link: s.announcement_link ?? "",
          announcement_starts_on: s.announcement_starts_on ?? "",
          announcement_ends_on: s.announcement_ends_on ?? "",
        }}
      />
    </>
  );
}
