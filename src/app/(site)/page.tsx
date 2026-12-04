import type { Metadata } from "next";
import { Blocks } from "@/components/cms/blocks";
import { HOME_SLUG } from "@/lib/cms/schema";
import { getPublishedPage } from "@/lib/data/cms";
import { getSettings } from "@/lib/data/settings";
import { siteOpenGraph } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPublishedPage("page", HOME_SLUG);
  // The root layout already holds the brand title; the home page only overrides description and share image.
  // Canonical lives here, never in a layout: every child page would inherit it.
  const content = page?.content;
  const seoTitle = content?.seo_title?.trim();
  return {
    alternates: { canonical: "/" },
    ...(seoTitle ? { title: { absolute: seoTitle } } : {}),
    ...(content?.description ? { description: content.description } : {}),
    ...(content?.description || content?.image || seoTitle
      ? {
          openGraph: {
            ...siteOpenGraph,
            type: "website",
            url: "/",
            title: seoTitle || "ESIL-LOCATION — Location de matériel événementiel",
            description: content?.description || undefined,
            images: content?.image ? [{ url: content.image.url, alt: content.image.alt }] : undefined,
          },
        }
      : {}),
  };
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
        { id: "fallback", type: "hero", variant: "overlay", anchor: "", hidden: false, effect: "auto", title_size: "auto", text_size: "auto", eyebrow: "Location événementielle", title: `*${settings.company_name}*`, text: "", media_mode: "image", image: null, images: [], video: null, autoplay: true, interval: 5, overlay_opacity: 100, primary_label: "Découvrir notre catalogue", primary_href: "/catalogue", secondary_label: "Demander un devis", secondary_href: "/demande-de-devis" },
      ]}
    />
  );
}
