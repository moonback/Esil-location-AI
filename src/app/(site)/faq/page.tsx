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
      <div className="mx-auto max-w-3xl space-y-10 px-4 py-12 sm:px-6">
        {themes.length === 0 && <p className="text-muted-foreground text-center">Aucune question pour le moment.</p>}
        {themes.length > 1 && (
          <nav aria-label="Thèmes" className="flex flex-wrap gap-2 text-sm">
            {themes.map((t, i) => <a key={t} href={`#theme-${i}`} className="rounded-full border bg-white px-4 py-1.5 hover:border-ink">{t}</a>)}
          </nav>
        )}
        {themes.map((theme, i) => (
          <section key={theme} id={`theme-${i}`} aria-labelledby={`theme-${i}-title`} className="scroll-mt-20">
            <h2 id={`theme-${i}-title`} className="mb-4 text-2xl">{theme}</h2>
            <FaqList items={items.filter((q) => q.theme === theme)} />
          </section>
        ))}
      </div>
    </>
  );
}
