import { getSettings } from "@/lib/data/settings";
import { activeSeason, readSeason, seasonalGreeting, type Season } from "@/lib/theme";

/** The seasonal theme shown today (Admin › Thèmes), or null. */
export async function seasonNow() {
  return activeSeason((await getSettings()).theme);
}

const STAR: Record<Season, string> = { newyear: "✦", festive: "✦", valentin: "♥", halloween: "🎃" };

/** Seasonal bar shown above the header when no admin announcement is active. */
export async function SeasonalBanner() {
  const { theme } = await getSettings();
  const season = activeSeason(theme);
  if (!season) return null;
  return (
    <aside aria-label="Message saisonnier" className={`seasonal-banner seasonal-banner--${season} px-4 py-2 text-center text-sm font-medium tracking-wide`}>
      <span aria-hidden className="seasonal-banner__star mr-2">{STAR[season]}</span>
      {seasonalGreeting(season, readSeason(theme, season).message)}
      <span aria-hidden className="seasonal-banner__star ml-2">{STAR[season]}</span>
    </aside>
  );
}

// Fixed pseudo-random layout: identical on server and client, no hydration mismatch.
const particles = (count: number, shape: "flake" | "confetti" | "glyph") =>
  Array.from({ length: count }, (_, i) => {
    const size = 3 + ((i * 7) % 5);
    return {
      left: (i * 37 + (i % 3) * 11) % 100,
      width: shape === "confetti" ? size + 2 : shape === "glyph" ? undefined : size,
      height: shape === "confetti" ? size + 6 + (i % 4) * 2 : shape === "glyph" ? undefined : size,
      fontSize: shape === "glyph" ? 12 + ((i * 7) % 5) * 4 : undefined,
      duration: (shape === "confetti" ? 7 : shape === "glyph" ? 13 : 11) + ((i * 13) % 9),
      delay: -((i * 29) % 19),
      drift: ((i * 17) % 7) * 10 - 30,
      opacity: 0.55 + ((i * 11) % 5) / 10,
    };
  });

const LAYOUT: Record<Season, { items: ReturnType<typeof particles>; glyphs?: string[] }> = {
  festive: { items: particles(36, "flake") },
  newyear: { items: particles(64, "confetti") },
  valentin: { items: particles(26, "glyph"), glyphs: ["♥", "♥", "❤"] },
  halloween: { items: particles(20, "glyph"), glyphs: ["🎃", "🦇", "👻", "🦇"] },
};

/** Decorative CSS-only particles for the active season; hidden when motion is reduced. */
export async function Snowfall() {
  const season = await seasonNow();
  if (!season) return null;
  const { items, glyphs } = LAYOUT[season];
  return (
    <div aria-hidden className={`seasonal-snow seasonal-snow--${season}`}>
      {items.map((f, i) => (
        <span
          key={i}
          style={{
            left: `${f.left}%`,
            width: f.width,
            height: f.height,
            fontSize: f.fontSize,
            opacity: f.opacity,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
            ["--drift" as string]: `${f.drift}px`,
          }}
        >
          {glyphs?.[i % glyphs.length]}
        </span>
      ))}
    </div>
  );
}
