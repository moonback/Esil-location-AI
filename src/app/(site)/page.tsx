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
  if (page) {\n    // The public homepage follows the approved reference layout; additional CMS blocks remain\n    // available in the editor and on other pages, but are not rendered on this landing page.\n    const homeBlocks = page.content.blocks.filter((block) =>\n      block.type === "hero" || block.type === "categories" || block.type === "text" || block.type === "features"\n    );\n    return <Blocks blocks={homeBlocks} home />;\n  }
  // Fallback if the home page was taken offline or never published: never show an empty site.
  const settings = await getSettings();
  return (
    <Blocks
      home
      blocks={[
        { id: "fallback", type: "hero", anchor: "", eyebrow: "Location événementielle", title: `*${settings.company_name}*`, text: "", image: null, primary_label: "Découvrir notre catalogue", primary_href: "/catalogue", secondary_label: "Demander un devis", secondary_href: "/demande-de-devis" },
      ]}
    />
  );
}
