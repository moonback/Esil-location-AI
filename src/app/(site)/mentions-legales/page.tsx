import type { Metadata } from "next";
import { companyAddress, getSettings } from "@/lib/data/settings";

export const metadata: Metadata = { title: "Mentions légales", alternates: { canonical: "/mentions-legales" } };

export default async function LegalPage() {
  const s = await getSettings();
  const address = companyAddress(s);
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="mb-8 text-4xl">Mentions légales</h1>
      <dl className="mb-10 grid gap-3 text-sm sm:grid-cols-[10rem_1fr]">
        <dt className="text-muted-foreground">Entreprise</dt><dd>{s.company_name}</dd>
        {address && (<><dt className="text-muted-foreground">Adresse</dt><dd>{address}</dd></>)}
        {s.siret && (<><dt className="text-muted-foreground">SIRET</dt><dd>{s.siret}</dd></>)}
        {s.vat_number && (<><dt className="text-muted-foreground">TVA intracommunautaire</dt><dd>{s.vat_number}</dd></>)}
        {s.phone && (<><dt className="text-muted-foreground">Téléphone</dt><dd>{s.phone}</dd></>)}
        {s.email && (<><dt className="text-muted-foreground">Email</dt><dd>{s.email}</dd></>)}
      </dl>
      {s.legal_notice ? (
        <div className="text-muted-foreground leading-relaxed whitespace-pre-line">{s.legal_notice}</div>
      ) : (
        <p className="text-muted-foreground">Les mentions légales détaillées seront publiées prochainement.</p>
      )}
    </article>
  );
}
