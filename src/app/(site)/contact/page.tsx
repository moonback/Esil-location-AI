import type { Metadata } from "next";
import { Mail, MapPin, Phone } from "lucide-react";
import { PageHero } from "@/components/site/page-hero";
import { companyAddress, getSettings } from "@/lib/data/settings";
import { ContactForm } from "./contact-form";

export const metadata: Metadata = {
  title: "Contact",
  description: "Une question, un projet ? Contactez ESIL-LOCATION pour la location de votre matériel événementiel.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const s = await getSettings();
  const address = companyAddress(s);
  const rows = [
    s.phone && { icon: Phone, label: s.phone, href: `tel:${s.phone.replace(/\s/g, "")}` },
    s.email && { icon: Mail, label: s.email, href: `mailto:${s.email}` },
    address && { icon: MapPin, label: address, href: null },
  ].filter(Boolean) as { icon: typeof Phone; label: string; href: string | null }[];

  return (
    <>
      <PageHero title="Contactez-nous" subtitle="Une question ? Un projet ? Notre équipe est à votre écoute." crumbs={[{ href: "/contact", label: "Contact" }]} />
      <div className="mx-auto grid max-w-6xl items-start gap-6 px-4 py-14 sm:px-6 lg:grid-cols-[minmax(17rem,0.85fr)_minmax(0,1.4fr)] lg:gap-8 lg:py-20">
        <section aria-labelledby="coords-title" className="h-fit rounded-2xl border border-border/70 bg-white p-6 shadow-[0_8px_30px_-24px_rgba(0,0,0,0.28)] sm:p-7">
          <h2 id="coords-title" className="mb-5 text-2xl">{s.company_name}</h2>
          {rows.length > 0 ? (
            <ul className="space-y-4 text-sm">
              {rows.map(({ icon: Icon, label, href }) => (
                <li key={label} className="flex gap-3">
                  <span className="bg-ink text-brass grid size-10 shrink-0 place-items-center rounded-xl"><Icon className="size-4" aria-hidden /></span>
                  <span className="self-center">{href ? <a href={href} className="hover:text-brass-deep">{label}</a> : label}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground text-sm">Écrivez-nous via le formulaire : nous vous répondons par email.</p>
          )}
        </section>
        <section aria-labelledby="form-title" className="rounded-2xl border border-border/70 bg-white p-6 shadow-[0_8px_30px_-24px_rgba(0,0,0,0.28)] sm:p-8">
          <h2 id="form-title" className="mb-5 text-2xl">Formulaire de contact</h2>
          <ContactForm />
        </section>
      </div>
    </>
  );
}
