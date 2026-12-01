import { AppearanceForm } from "@/components/admin/appearance-form";
import { AdminHeader } from "@/components/admin/ui";
import { getSettings } from "@/lib/data/settings";
import { readTheme } from "@/lib/theme";

export const metadata = { title: "Apparence" };

export default async function AdminAppearancePage() {
  const settings = await getSettings();
  return (
    <>
      <AdminHeader title="Apparence" description="Personnalisez le logo, les couleurs, les typographies et les formes du site." />
      <AppearanceForm defaults={readTheme(settings.theme)} logoUrl={settings.logo_url} />
    </>
  );
}
