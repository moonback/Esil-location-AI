import type { Metadata } from "next";
import { ArrowUpRight, Clock, Mail, MapPin, Phone } from "lucide-react";
import { PageHero } from "@/components/site/page-hero";
import { DAY_LABELS, isOpenNow } from "@/lib/cms/menu";
import { getFloatingContact } from "@/lib/data/navigation";
import { companyAddress, getSettings } from "@/lib/data/settings";
import { ContactForm } from "./contact-form";

export const metadata: Metadata = {
  title: "Contact",
  description: "Une question, un projet ? Contactez ESIL-LOCATION pour la location de votre matériel événementiel.",
  alternates: { canonical: "/contact" },
};

const card = "rounded-2xl border border-border/70 bg-white shadow-[0_8px_30px_-24px_rgba(0,0,0,0.28)]";

export default async function ContactPage() {
  const [s, hours] = await Promise.all([getSettings(), getFloatingContact()]);
  const address = companyAddress(s);
  const rows = [
    s.phone && { icon: Phone, title: "Téléphone", label: s.phone, href: `tel:${s.phone.replace(/[^+\d]/g, "")}` },
    s.email && { icon: Mail, title: "Email", label: s.email, href: `mailto:${s.email}` },
    address && { icon: MapPin, title: "Adresse", label: address, href: null },
  ].filter(Boolean) as { icon: typeof Phone; title: string; label: string; href: string | null }[];
  const days = hours && (hours.days.length === 7 ? "Tous les jours" : hours.days.map((d) => DAY_LABELS[d - 1]).join(", "));
  const open = hours ? isOpenNow(hours) : false;

  return (
    <>
      <PageHero title="Contactez-nous" subtitle="Une question ? Un projet ? Notre équipe est à votre écoute." crumbs={[{ href: "/contact", label: "Contact" }]} />
      <div className="mx-auto grid max-w-6xl items-start gap-6 px-4 py-12 sm:px-6 md:py-16 lg:grid-cols-[minmax(18rem,0.85fr)_minmax(0,1.4fr)] lg:gap-10 lg:py-20">
        <aside aria-labelledby="coords-title" className="space-y-4 lg:sticky lg:top-28">
          <div className={`${card} p-6 sm:p-7`}>
            <p className="text-brass-deep text-xs font-semibold tracking-[0.18em] uppercase">Nos coordonnées</p>
            <h2 id="coords-title" className="mt-2 text-2xl">{s.company_name}</h2>
            {rows.length > 0 ? (
              <ul className="mt-6 space-y-2">
                {rows.map(({ icon: Icon, title, label, href }) => {
                  const body = (
                    <>
                      <span className="bg-ink text-brass grid size-10 shrink-0 place-items-center rounded-xl"><Icon className="size-4" aria-hidden /></span>
                      <span className="min-w-0 flex-1">
                        <span className="text-muted-foreground block text-xs">{title}</span>
                        <span className="block text-sm font-medium break-words">{label}</span>
                      </span>
                      {href && <ArrowUpRight className="text-muted-foreground group-hover:text-brass-deep size-4 shrink-0 transition-[color,translate] duration-200 ease-out motion-safe:[@media(hover:hover)]:group-hover:translate-x-0.5 motion-safe:[@media(hover:hover)]:group-hover:-translate-y-0.5" aria-hidden />}
                    </>
                  );
                  return (
                    <li key={title}>
                      {href ? (
                        <a href={href} className="group hover:bg-linen focus-visible:ring-ring/50 -mx-3 flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors outline-none focus-visible:ring-3">{body}</a>
                      ) : (
                        <div className="-mx-3 flex items-center gap-3 px-3 py-2.5">{body}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-muted-foreground mt-4 text-sm">Écrivez-nous via le formulaire : nous vous répondons par email.</p>
            )}
          </div>
          {hours && (
            <div className={`${card} p-6 sm:p-7`}>
              <div className="flex items-center justify-between gap-3">
                <h3 className="flex items-center gap-2 text-base font-semibold"><Clock className="text-brass-deep size-4" aria-hidden /> Horaires</h3>
                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${open ? "bg-emerald-50 text-emerald-700" : "bg-muted text-muted-foreground"}`}>
                  <span className={`size-1.5 rounded-full ${open ? "bg-emerald-500" : "bg-muted-foreground/60"}`} aria-hidden />
                  {open ? "Ouvert" : "Fermé"}
                </span>
              </div>
              <p className="mt-3 text-sm">{days}</p>
              <p className="text-muted-foreground text-sm">De {hours.start} à {hours.end}</p>
            </div>
          )}
        </aside>
        <section aria-labelledby="form-title" className={`${card} p-6 sm:p-8 lg:p-10`}>
          <p className="text-brass-deep text-xs font-semibold tracking-[0.18em] uppercase">Écrivez-nous</p>
          <h2 id="form-title" className="mt-2 text-2xl sm:text-3xl">Formulaire de contact</h2>
          <p className="text-muted-foreground mt-2 mb-7 text-sm">Décrivez votre projet ou votre question, nous revenons vers vous par email. Tous les champs sont obligatoires sauf mention contraire.</p>
          <ContactForm />
        </section>
      </div>
    </>
  );
}
