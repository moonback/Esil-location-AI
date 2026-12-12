import { AppearanceForm } from "@/components/admin/appearance-form";
import { AdminHeader } from "@/components/admin/ui";
import { getSettings } from "@/lib/data/settings";
import { HeaderVariantPicker } from "@/components/admin/header-variant-picker";
import { ProductLayoutPicker } from "@/components/admin/product-layout-picker";
import { ProductCardPicker } from "@/components/admin/product-card-picker";
import { readHeaderVariant, readProductCard, readProductLayout, readTheme } from "@/lib/theme";

export const metadata = { title: "Apparence" };

export default async function AdminAppearancePage() {
  const settings = await getSettings();
  return (
    <>
      <AdminHeader title="Apparence" description="Personnalisez l’en-tête, le logo, les couleurs, les typographies et les formes du site." />
      <div className="space-y-6">
        <HeaderVariantPicker current={readHeaderVariant(settings.theme)} />
        <ProductCardPicker current={readProductCard(settings.theme)} />
        <ProductLayoutPicker current={readProductLayout(settings.theme)} />
        <AppearanceForm defaults={readTheme(settings.theme)} logoUrl={settings.logo_url} />
      </div>
    </>
  );
}
