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
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-20">
        {categories.length > 0 && (
          <nav aria-label="Catégories du blog" className="mb-10 flex flex-wrap gap-2.5 text-sm">
            {[{ slug: undefined, name: "Tous les articles" }, ...categories].map((c) => (
              <Link
                key={c.slug ?? "all"}
                href={c.slug ? `/blog?categorie=${c.slug}` : "/blog"}
                aria-current={current === c.slug ? "page" : undefined}
                className={cn("rounded-full border px-4 py-2 font-medium transition-colors duration-200", current === c.slug ? "bg-ink text-paper border-ink shadow-sm" : "border-border/80 bg-white/80 text-muted-foreground hover:border-brass hover:text-ink")}
              >
                {c.name}
              </Link>
            ))}
          </nav>
        )}
        {posts.length === 0 ? (
          <p className="text-muted-foreground py-16 text-center">Aucun article pour le moment.</p>
        ) : (
          <ul className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
            {posts.map((p) => (
              <li key={p.id}>
                <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border/70 bg-white shadow-[0_8px_30px_-20px_rgba(0,0,0,0.28)] transition-all duration-300 hover:-translate-y-1 hover:border-brass/50 hover:shadow-[0_22px_48px_-28px_rgba(0,0,0,0.35)]">
                  <div className="bg-linen relative aspect-[16/10] overflow-hidden">
                    {p.content.image && <Image src={p.content.image.url} alt="" fill sizes="(min-width: 1024px) 33vw, 50vw" className="object-cover transition-transform duration-500 group-hover:scale-105" style={{ objectPosition: p.content.image.focus }} />}
                  </div>
                  <div className="flex flex-1 flex-col p-6 sm:p-7">
                    <p className="text-muted-foreground text-[11px] font-semibold uppercase tracking-[0.14em]">{[p.category_name, frDay(p.published_at)].filter(Boolean).join(" · ")}</p>
                    <h2 className="mt-3 text-xl leading-snug tracking-tight sm:text-2xl"><Link href={`/blog/${p.slug}`} className="group-hover:text-brass-deep after:absolute after:inset-0">{p.content.title}</Link></h2>
                    {p.content.excerpt && <p className="text-muted-foreground mt-3 line-clamp-3 text-sm leading-6">{p.content.excerpt}</p>}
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
