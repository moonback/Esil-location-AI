import Link from "next/link";
import { DurationGridProvider } from "@/components/cart/duration-grid";
import { CompareBar } from "@/components/product/compare";
import { FloatingContact } from "@/components/site/floating-contact";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { SeasonalBanner, Snowfall } from "@/components/site/seasonal";
import { activeAnnouncement } from "@/lib/data/cms";
import { getSettings } from "@/lib/data/settings";
import { publicEnv } from "@/lib/env";

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const settings = await getSettings();
  const announcement = activeAnnouncement(settings);
  const site = publicEnv.siteUrl;
  // Local SEO: business identity (NAP) + sitelinks search box, from Admin › Paramètres only.
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "LocalBusiness",
      "@id": `${site}/#entreprise`,
      name: settings.company_name,
      url: site,
      description: "Location de matériel événementiel : mobilier, sonorisation, éclairage, décoration. Devis personnalisé.",
      logo: settings.logo_url ?? undefined,
      image: settings.logo_url ?? undefined,
      telephone: settings.phone ?? undefined,
      email: settings.email ?? undefined,
      address: settings.city ? {
        "@type": "PostalAddress",
        streetAddress: settings.address ?? undefined,
        postalCode: settings.postal_code ?? undefined,
        addressLocality: settings.city,
        addressCountry: "FR",
      } : undefined,
      areaServed: settings.city ?? undefined,
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${site}/#site`,
      name: settings.company_name,
      url: site,
      inLanguage: "fr-FR",
      publisher: { "@id": `${site}/#entreprise` },
      potentialAction: {
        "@type": "SearchAction",
        target: { "@type": "EntryPoint", urlTemplate: `${site}/catalogue?q={search_term_string}` },
        "query-input": "required name=search_term_string",
      },
    },
  ];
  return (
    <DurationGridProvider grid={settings.duration_coefficients ?? [] /* column missing until migration 029 */}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <a href="#contenu" className="bg-ink text-paper sr-only z-50 px-4 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Aller au contenu
      </a>
      {!announcement && <SeasonalBanner />}
      <Snowfall />
      {announcement && (() => {
        const styles = {
          classic: "bg-[#c7a45b] text-[#17140e] px-4 py-2 text-center text-sm font-medium",
          elegant: "bg-[#17140e] text-[#f8f3e8] border-b border-[#c7a45b]/50 px-4 py-3 text-center text-sm font-medium tracking-wide",
          promo: "bg-[#7d2d26] text-white px-4 py-3 text-center text-sm font-semibold shadow-inner",
          info: "bg-[#f1f5f9] text-[#24364b] border-y border-[#d8e2ec] px-4 py-2.5 text-center text-sm font-medium",
          gradient: "bg-gradient-to-r from-[#17140e] via-[#806334] to-[#17140e] text-white px-4 py-3 text-center text-sm font-semibold tracking-wide",
        } as const;
        const content = announcement.variant === "promo" ? <><span className="mr-2 inline-flex rounded-full bg-white/15 px-2 py-0.5 text-[0.65rem] uppercase tracking-wider">Offre</span>{announcement.text}</> : announcement.variant === "info" ? <><span aria-hidden className="mr-2">ⓘ</span>{announcement.text}</> : announcement.text;
        return <aside aria-label="Annonce" className={styles[announcement.variant as keyof typeof styles] ?? styles.classic}>
          {announcement.link ? <Link href={announcement.link} className="underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">{content}</Link> : content}
        </aside>;
      })()}
      <SiteHeader />
      <main id="contenu" className="flex-1">
        {children}
      </main>
      <SiteFooter />
      <CompareBar />
      <FloatingContact />
    </DurationGridProvider>
  );
}
