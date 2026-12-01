import Link from "next/link";
import { ArrowUpRight, Mail, MapPin, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getCategoryTree } from "@/lib/data/catalog";
import { categoryHref, getNavigation } from "@/lib/data/navigation";
import { companyAddress, getSettings } from "@/lib/data/settings";
import { Logo } from "./logo";

export async function SiteFooter() {
  const [settings, tree, nav] = await Promise.all([getSettings(), getCategoryTree(), getNavigation()]);
  const address = companyAddress(settings);

  return (
    <footer className="relative mt-24 overflow-hidden bg-ink text-paper/75">
      <div aria-hidden className="pointer-events-none absolute -right-32 -top-40 size-[28rem] rounded-full border border-brass/10" />
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-24 size-80 rounded-full border border-brass/10" />
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 xl:px-8">
        <div className="grid gap-12 border-b border-white/10 py-14 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1.2fr] lg:gap-8 lg:py-16">
          <div className="space-y-5">
            <Logo />
            <p className="max-w-xs text-sm leading-7 text-paper/60">
              Rendez vos événements inoubliables avec notre matériel de qualité : mobilier, sonorisation, éclairage,
              chapiteaux et arts de la table.
            </p>
            <Button asChild className="h-10 rounded-full bg-brass px-5 font-semibold text-ink hover:bg-brass/90">
              <Link href="/demande-de-devis">Demander un devis <ArrowUpRight className="size-4" /></Link>
            </Button>
          </div>

          {nav.footer.map((col) => (
            <nav key={col.id} aria-label={col.title}>
              <h2 className="mb-5 text-xs font-semibold tracking-[0.16em] text-paper uppercase">{col.title}</h2>
              <ul className="space-y-3 text-sm text-paper/60">
                {col.links.map((l) => <li key={l.href + l.label}><Link href={l.href} className="transition-colors hover:text-brass">{l.label}</Link></li>)}
              </ul>
            </nav>
          ))}

          <nav aria-label="Nos catégories">
            <h2 className="mb-5 text-xs font-semibold tracking-[0.16em] text-paper uppercase">Nos catégories</h2>
            <ul className="space-y-3 text-sm text-paper/60">
              {tree.top.map((c) => (
                <li key={c.id}><Link href={categoryHref(c.slug)} className="transition-colors hover:text-brass">{c.name}</Link></li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="mb-5 text-xs font-semibold tracking-[0.16em] text-paper uppercase">Parlons de votre projet</h2>
            <p className="mb-5 text-sm leading-6 text-paper/60">Une question ou un besoin particulier ? Notre équipe est à votre écoute.</p>
            <address className="space-y-4 text-sm not-italic">
              {settings.phone && (
                <p className="flex items-start gap-3"><Phone className="mt-0.5 size-4 shrink-0 text-brass" aria-hidden /><a href={`tel:${settings.phone.replace(/\\s/g, "")}`} className="transition-colors hover:text-brass">{settings.phone}</a></p>
              )}
              {settings.email && (
                <p className="flex items-start gap-3"><Mail className="mt-0.5 size-4 shrink-0 text-brass" aria-hidden /><a href={`mailto:${settings.email}`} className="break-all transition-colors hover:text-brass">{settings.email}</a></p>
              )}
              {address && <p className="flex items-start gap-3"><MapPin className="mt-0.5 size-4 shrink-0 text-brass" aria-hidden /><span>{address}</span></p>}
            </address>
            <Link href="/contact" className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-brass transition-colors hover:text-paper">
              Nous contacter <ArrowUpRight className="size-4" />
            </Link>
          </div>
        </div>

        <div className="flex flex-col gap-4 py-6 text-xs text-paper/45 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {settings.company_name}. Tous droits réservés.</p>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/mentions-legales" className="transition-colors hover:text-paper">Mentions légales</Link>
            <Link href="/conditions-generales" className="transition-colors hover:text-paper">Conditions générales de location</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
