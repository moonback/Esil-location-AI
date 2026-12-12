import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, DM_Serif_Display, Inter, Instrument_Sans, Lato, Playfair_Display } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { EricButton } from "@/components/eric/eric-button";
import { VisitorChatPanel } from "@/components/eric/visitor-chat-panel";
import { WebVitalsReporter } from "@/components/seo/web-vitals-reporter";
import { getSettings } from "@/lib/data/settings";
import { getEricSettings } from "@/lib/eric/server";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { readProductCard, readTheme, themeCss } from "@/lib/theme";
import "./globals.css";

// Font pairs offered in Admin › Apparence (src/lib/theme.ts). next/font needs static declarations;
// only the default pair is preloaded so pages never download fonts they don't use.
const classiqueDisplay = Playfair_Display({ variable: "--font-classique-display", weight: ["600", "700"], subsets: ["latin"] });
const classiqueBody = Instrument_Sans({ variable: "--font-classique-body", subsets: ["latin"] });
const moderneDisplay = DM_Serif_Display({ variable: "--font-moderne-display", weight: "400", subsets: ["latin"], preload: false });
const moderneBody = Inter({ variable: "--font-moderne-body", subsets: ["latin"], preload: false });
const elegantDisplay = Cormorant_Garamond({ variable: "--font-elegant-display", weight: ["600", "700"], subsets: ["latin"], preload: false });
const elegantBody = Lato({ variable: "--font-elegant-body", weight: ["400", "700"], subsets: ["latin"], preload: false });
const fontVariables = [classiqueDisplay, classiqueBody, moderneDisplay, moderneBody, elegantDisplay, elegantBody].map((f) => f.variable).join(" ");

const description =
  "Location de matériel événementiel : mobilier, tables et chaises, sonorisation, éclairage, chapiteaux, vaisselle et décoration. Devis personnalisé.";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return {
    metadataBase: new URL(publicEnv.siteUrl),
    title: { default: "ESIL-LOCATION — Location de matériel événementiel", template: "%s | ESIL-LOCATION" },
    description,
    // An icon uploaded in Admin › Paramètres wins; otherwise the brand icon (public/icon.svg + its PNG/ICO renders).
    icons: {
      icon: settings.favicon_url ?? [{ url: "/favicon.ico", sizes: "48x48" }, { url: "/icon.svg", type: "image/svg+xml" }],
      apple: "/apple-touch-icon.png",
    },
    openGraph: {
      type: "website",
      locale: "fr_FR",
      siteName: "ESIL-LOCATION",
      title: "ESIL-LOCATION — Location de matériel événementiel",
      description,
    },
    twitter: { card: "summary_large_image" },
  };
}

export async function generateViewport(): Promise<Viewport> {
  return { themeColor: readTheme((await getSettings()).theme).ink };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [settings, eric, current] = await Promise.all([
    getSettings(),
    // RLS exposes Eric settings only to administrators; the service role reads them so visitors get the public chat (only enabled, show_on_site and the name reach the page).
    (async () => getEricSettings(createAdminClient() ?? await createClient()))(),
    getCurrentUser(),
  ]);
  return (
    // data-card: product card style from Admin › Apparence, read by ProductCard's `in-data-[card=…]` classes (no prop drilling through CMS blocks).
    <html lang="fr" className={`${fontVariables} h-full`} data-card={readProductCard(settings.theme)}>
      <head>
        {/* Theme from Admin › Apparence: validated colours and numbers only (see themeCss). */}
        <style dangerouslySetInnerHTML={{ __html: themeCss(settings.theme) }} />
      </head>
      <body className="flex min-h-full flex-col">
        <WebVitalsReporter />
        {children}
        {/* A single root-level instance survives client-side navigation between admin and public pages. */}
        {eric?.enabled ? <EricButton
            // Remount on sign-in/out: drops an admin's loaded conversation and hangs up a call.
            key={current?.profile.role === "admin" ? "staff" : "visitor"}
            showOnSite={eric.show_on_site}
            name={eric.assistant_name}
            staff={current?.profile.role === "admin"}
          /> : null}
        {/* Root level too, so the floating chat stays open while visiting other product pages. */}
        {eric?.enabled && eric.show_on_site ? <VisitorChatPanel name={eric.assistant_name} /> : null}
        <Toaster position="bottom-right" />
      </body>
    </html>
  );
}
