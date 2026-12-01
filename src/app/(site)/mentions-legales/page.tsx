import type { Metadata } from "next";
import { companyAddress, getSettings } from "@/lib/data/settings";

export const metadata: Metadata = { title: "Mentions légales", alternates: { canonical: "/mentions-legales" } };

export default async function LegalPage() {
  const s = await getSettings();
  const address = companyAddress(s);
  return (
    <article className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:py-20">
      <h1 className="mb-9 border-b border-border/70 pb-5 text-4xl tracking-tight sm:text-5xl">Mentions légales</h1>
      <dl className="mb-10 grid gap-x-6 gap-y-3 rounded-2xl border border-border/70 bg-white p-5 text-sm shadow-[0_8px_30px_-24px_rgba(0,0,0,0.28)] sm:grid-cols-[10rem_1fr] sm:p-7">
        <dt className="text-muted-foreground">Entreprise</dt><dd>{s.company_name}</dd>
        {address && (<><dt className="text-muted-foreground">Adresse</dt><dd>{address}</dd></>)}
        {s.siret && (<><dt className="text-muted-foreground">SIRET</dt><dd>{s.siret}</dd></>)}
        {s.vat_number && (<><dt className="text-muted-foreground">TVA intracommunautaire</dt><dd>{s.vat_number}</dd></>)}
        {s.phone && (<><dt className="text-muted-foreground">Téléphone</dt><dd>{s.phone}</dd></>)}
        {s.email && (<><dt className="text-muted-foreground">Email</dt><dd>{s.email}</dd></>)}
      </dl>
      {s.legal_notice ? (
        <div className="text-muted-foreground whitespace-pre-line text-[0.95rem] leading-7">{s.legal_notice}</div>
      ) : (
        <p className="text-muted-foreground">Les mentions légales détaillées seront publiées prochainement.</p>
      )}
    </article>
  );
}
