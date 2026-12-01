import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Blocks } from "@/components/cms/blocks";
import { PageHero } from "@/components/site/page-hero";
import { publicEnv } from "@/lib/env";
import { cmsMetadata, frDay, getPublishedPage } from "@/lib/data/cms";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublishedPage("post", slug);
  return post ? cmsMetadata(post.content, `/blog/${slug}`, "article") : { title: "Article introuvable" };
}

export default async function BlogPostPage({ params }: { params: Params }) {
  const { slug } = await params;
  const post = await getPublishedPage("post", slug);
  if (!post) notFound();
  const { content } = post;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: content.title,
    description: content.description || content.excerpt || undefined,
    image: content.image?.url,
    datePublished: post.published_at,
    dateModified: post.updated_at,
    author: post.author_name ? { "@type": "Person", name: post.author_name } : undefined,
    // The business entity is declared once by the site layout (LocalBusiness #entreprise).
    publisher: { "@id": `${publicEnv.siteUrl}/#entreprise` },
    mainEntityOfPage: `${publicEnv.siteUrl}/blog/${post.slug}`,
    inLanguage: "fr-FR",
    url: `${publicEnv.siteUrl}/blog/${post.slug}`,
  };

  return (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <PageHero
        title={content.title}
        subtitle={[post.category_name, frDay(post.published_at), post.author_name && `par ${post.author_name}`].filter(Boolean).join(" · ")}
        crumbs={[{ href: "/blog", label: "Blog" }, ...(post.category_slug ? [{ href: `/blog?categorie=${post.category_slug}`, label: post.category_name ?? "" }] : [])]}
        image={content.image?.url}
      />
      {content.excerpt && <p className="mx-auto max-w-3xl px-4 pt-14 text-xl leading-[1.8] text-muted-foreground sm:px-6 lg:pt-16">{content.excerpt}</p>}
      <Blocks blocks={content.blocks} />
    </article>
  );
}
