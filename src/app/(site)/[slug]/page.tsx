import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Blocks } from "@/components/cms/blocks";
import { HOME_SLUG } from "@/lib/cms/schema";
import { cmsMetadata, getPublishedPage } from "@/lib/data/cms";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPublishedPage("page", slug);
  return page ? cmsMetadata(page.content, `/${slug}`) : { title: "Page introuvable" };
}

export default async function FreePage({ params }: { params: Params }) {
  const { slug } = await params;
  if (slug === HOME_SLUG) redirect("/");
  const page = await getPublishedPage("page", slug);
  if (!page) notFound();
  return <Blocks blocks={page.content.blocks} title={page.content.title} />;
}
