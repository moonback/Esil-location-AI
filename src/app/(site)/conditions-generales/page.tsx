import type { Metadata } from "next";
import { getSettings } from "@/lib/data/settings";

export const metadata: Metadata = {
  title: "Conditions générales de location",
  alternates: { canonical: "/conditions-generales" },
};

export default async function TermsPage() {
  const s = await getSettings();
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="mb-8 text-4xl">Conditions générales de location</h1>
      {s.rental_terms ? (
        <div className="text-muted-foreground leading-relaxed whitespace-pre-line">{s.rental_terms}</div>
      ) : (
        <p className="text-muted-foreground">
          Les conditions générales de location seront publiées prochainement. Les conditions applicables figurent sur chaque devis.
        </p>
      )}
    </article>
  );
}
