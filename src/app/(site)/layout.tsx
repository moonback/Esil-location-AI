import Link from "next/link";
import { CompareBar } from "@/components/product/compare";
import { FloatingContact } from "@/components/site/floating-contact";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { activeAnnouncement } from "@/lib/data/cms";
import { EricButton } from "@/components/eric/eric-button";
import { getSettings } from "@/lib/data/settings";
import { getEricSettings } from "@/lib/eric/server";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const [settings, eric] = await Promise.all([
    getSettings(),
    // RLS returns no row unless the visitor is an admin: visitors never get the button nor its code.
    createClient().then(getEricSettings),
  ]);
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
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <a href="#contenu" className="bg-ink text-paper sr-only z-50 px-4 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Aller au contenu
      </a>
      {announcement && (
        <aside aria-label="Annonce" className="bg-brass text-ink px-4 py-2 text-center text-sm font-medium">
          {announcement.link ? <Link href={announcement.link} className="underline-offset-2 hover:underline">{announcement.text}</Link> : announcement.text}
        </aside>
      )}
      <SiteHeader />
      <main id="contenu" className="flex-1">
        {children}
      </main>
      <SiteFooter />
      <CompareBar />
      <FloatingContact />
      {eric?.enabled && eric.show_on_site ? <EricButton /> : null}
    </>
  );
}
