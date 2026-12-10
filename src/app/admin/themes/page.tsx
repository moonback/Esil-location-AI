import { FestiveThemeForm } from "@/components/admin/festive-theme-form";
import { AdminHeader } from "@/components/admin/ui";
import { getSettings } from "@/lib/data/settings";
import { SEASONS, SEASON_KEYS, activeSeason, readSeason } from "@/lib/theme";

export const metadata = { title: "Thèmes saisonniers" };

export default async function AdminThemesPage() {
  const { theme } = await getSettings();
  const live = activeSeason(theme);
  return (
    <>
      <AdminHeader
        title="Thèmes saisonniers"
        description={`Activez chaque thème, choisissez ses dates et le message du bandeau. Si plusieurs thèmes tombent le même jour, l'ordre de cette page fait foi. Aujourd'hui : ${live ? SEASONS[live].label : "aucun thème"}.`}
      />
      <div className="grid gap-6 xl:grid-cols-2">
        {SEASON_KEYS.map((season) => (
          <FestiveThemeForm key={season} season={season} current={readSeason(theme, season)} live={live === season} />
        ))}
      </div>
    </>
  );
}
