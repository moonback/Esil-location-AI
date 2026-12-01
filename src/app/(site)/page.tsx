import type { Metadata } from "next";
import { Blocks } from "@/components/cms/blocks";
import { HOME_SLUG } from "@/lib/cms/schema";
import { getPublishedPage } from "@/lib/data/cms";
import { getSettings } from "@/lib/data/settings";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPublishedPage("page", HOME_SLUG);
  // The root layout already holds the brand title; the home page only overrides description and share image.
  return page?.content.description
    ? { description: page.content.description, openGraph: page.content.image ? { images: [{ url: page.content.image.url, alt: page.content.image.alt }] } : undefined }
    : {};
}

export default async function HomePage() {
  const page = await getPublishedPage("page", HOME_SLUG);
  if (page) return <Blocks blocks={page.content.blocks} home />;
  // Fallback if the home page was taken offline or never published: never show an empty site.
  const settings = await getSettings();
  return (
    <Blocks
      home
      blocks={[
        { id: "fallback", type: "hero", anchor: "", hidden: false, eyebrow: "Location événementielle", title: `*${settings.company_name}*`, text: "", image: null, primary_label: "Découvrir notre catalogue", primary_href: "/catalogue", secondary_label: "Demander un devis", secondary_href: "/demande-de-devis" },
      ]}
    />
  );
}
