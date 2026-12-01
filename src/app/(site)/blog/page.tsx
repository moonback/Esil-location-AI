import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PageHero } from "@/components/site/page-hero";
import { frDay, getBlogCategories, listPublishedPosts } from "@/lib/data/cms";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Blog",
  description: "Idées, conseils et inspirations pour réussir vos mariages, séminaires et réceptions.",
  alternates: { canonical: "/blog" },
};

export default async function BlogPage({ searchParams }: PageProps<"/blog">) {
  const raw = (await searchParams).categorie;
  const current = typeof raw === "string" ? raw : undefined;
  const [posts, categories] = await Promise.all([listPublishedPosts(current), getBlogCategories()]);

  return (
    <>
      <PageHero title="Blog" subtitle="Idées, conseils et inspirations pour vos événements." crumbs={[{ href: "/blog", label: "Blog" }]} />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        {categories.length > 0 && (
          <nav aria-label="Catégories du blog" className="mb-8 flex flex-wrap gap-2 text-sm">
            {[{ slug: undefined, name: "Tous les articles" }, ...categories].map((c) => (
              <Link
                key={c.slug ?? "all"}
                href={c.slug ? `/blog?categorie=${c.slug}` : "/blog"}
                aria-current={current === c.slug ? "page" : undefined}
                className={cn("rounded-full border px-4 py-1.5", current === c.slug ? "bg-ink text-paper border-ink" : "bg-white hover:border-ink")}
              >
                {c.name}
              </Link>
            ))}
          </nav>
        )}
        {posts.length === 0 ? (
          <p className="text-muted-foreground py-16 text-center">Aucun article pour le moment.</p>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((p) => (
              <li key={p.id}>
                <article className="group relative flex h-full flex-col overflow-hidden rounded-lg border bg-white">
                  <div className="bg-linen relative aspect-[16/10] overflow-hidden">
                    {p.content.image && <Image src={p.content.image.url} alt="" fill sizes="(min-width: 1024px) 33vw, 50vw" className="object-cover transition-transform duration-500 group-hover:scale-105" style={{ objectPosition: p.content.image.focus }} />}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-muted-foreground text-xs">{[p.category_name, frDay(p.published_at)].filter(Boolean).join(" · ")}</p>
                    <h2 className="mt-2 text-xl"><Link href={`/blog/${p.slug}`} className="group-hover:text-brass-deep after:absolute after:inset-0">{p.content.title}</Link></h2>
                    {p.content.excerpt && <p className="text-muted-foreground mt-2 line-clamp-3 text-sm">{p.content.excerpt}</p>}
                  </div>
                </article>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
