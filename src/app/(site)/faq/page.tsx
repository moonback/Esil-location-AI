import type { Metadata } from "next";
import { FaqList } from "@/components/cms/blocks";
import { PageHero } from "@/components/site/page-hero";
import { getFaq } from "@/lib/data/cms";

export const metadata: Metadata = {
  title: "Questions fréquentes",
  description: "Réservation, livraison, devis, caution : les réponses aux questions les plus fréquentes sur la location de matériel.",
  alternates: { canonical: "/faq" },
};

export default async function FaqPage() {
  const items = await getFaq();
  const themes = [...new Set(items.map((i) => i.theme))];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((q) => ({ "@type": "Question", name: q.question, acceptedAnswer: { "@type": "Answer", text: q.answer } })),
  };

  return (
    <>
      {items.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />}
      <PageHero title="Questions fréquentes" subtitle="Tout ce qu'il faut savoir avant de louer." crumbs={[{ href: "/faq", label: "FAQ" }]} />
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-14 sm:px-6 lg:py-20">
        {themes.length === 0 && <p className="text-muted-foreground text-center">Aucune question pour le moment.</p>}
        {themes.length > 1 && (
          <nav aria-label="Thèmes" className="flex flex-wrap gap-2.5 text-sm rounded-2xl border border-border/70 bg-white/70 p-4">
            {themes.map((t, i) => <a key={t} href={`#theme-${i}`} className="rounded-full border border-border/80 bg-white px-4 py-2 font-medium text-muted-foreground transition-colors hover:border-brass hover:text-ink">{t}</a>)}
          </nav>
        )}
        {themes.map((theme, i) => (
          <section key={theme} id={`theme-${i}`} aria-labelledby={`theme-${i}-title`} className="scroll-mt-24 rounded-2xl border border-border/70 bg-white p-5 shadow-[0_8px_30px_-24px_rgba(0,0,0,0.28)] sm:p-7">
            <h2 id={`theme-${i}-title`} className="mb-5 text-2xl tracking-tight sm:text-3xl">{theme}</h2>
            <FaqList items={items.filter((q) => q.theme === theme)} />
          </section>
        ))}
      </div>
    </>
  );
}
