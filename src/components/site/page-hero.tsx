import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { publicEnv } from "@/lib/env";

export const HERO_IMAGES = {
  reception: "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=2000&q=75",
  table: "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?w=2000&q=75",
  drapes: "https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?w=2000&q=75",
};

/** Visible breadcrumb plus its schema.org BreadcrumbList, so search engines show the same path. */
export function Breadcrumbs({ crumbs, className, linkClassName }: { crumbs: { href: string; label: string }[]; className?: string; linkClassName?: string }) {
  const all = [{ href: "/", label: "Accueil" }, ...crumbs];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: all.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.label, item: `${publicEnv.siteUrl}${c.href}` })),
  };
  return (
    <nav aria-label="Fil d'Ariane" className={`text-xs ${className ?? ""}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <ol className="flex flex-wrap gap-1.5">
        {all.map((c, i) => (
          <li key={c.href} className={i ? "before:mr-1.5 before:content-['/']" : undefined}>
            {i === all.length - 1 && i > 0 ? <span aria-current="page">{c.label}</span> : <Link href={c.href} className={linkClassName}>{c.label}</Link>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Dark banner with a photo, breadcrumb and title, used at the top of inner pages. */
export function PageHero({
  title,
  subtitle,
  crumbs = [],
  image = HERO_IMAGES.reception,
  children,
}: {
  title: string;
  subtitle?: string;
  crumbs?: { href: string; label: string }[];
  image?: string;
  children?: ReactNode;
}) {
  return (
    <section className="bg-ink relative isolate min-h-[17rem] overflow-hidden sm:min-h-[21rem]">
      <Image src={image} alt="" fill priority sizes="100vw" className="-z-10 object-cover opacity-45" />
      <div className="from-ink via-ink/70 absolute inset-0 -z-10 bg-gradient-to-r to-transparent" aria-hidden />
      <div className="text-paper mx-auto flex min-h-[17rem] max-w-7xl flex-col justify-center px-4 py-12 sm:min-h-[21rem] sm:px-6 sm:py-16">
        <Breadcrumbs crumbs={crumbs} className="text-paper/70 mb-4" linkClassName="hover:text-brass" />
        <h1 className="max-w-3xl text-[2.35rem] leading-[1.04] sm:text-6xl">{title}</h1>
        {subtitle && <p className="text-paper/80 mt-4 max-w-2xl text-sm leading-7 sm:text-base">{subtitle}</p>}
        {children}
      </div>
    </section>
  );
}
