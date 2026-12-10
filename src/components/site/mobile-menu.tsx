"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ChevronDown, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { NavItem } from "@/lib/data/navigation";
import { InstantSearch } from "./instant-search";

/** Mobile navigation, keeping the same navigation tree and configured site branding. */
export function MobileMenu({ items, signedIn, isAdmin, companyName, logoUrl }: { items: NavItem[]; signedIn: boolean; isAdmin: boolean; companyName: string; logoUrl: string | null }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const extra = [
    { href: "/panier", label: "Panier" },
    { href: "/demande-de-devis", label: "Demander un devis" },
    signedIn ? { href: "/compte", label: "Mon compte" } : { href: "/connexion", label: "Se connecter" },
    ...(isAdmin ? [{ href: "/admin", label: "Administration" }] : []),
  ];

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="size-10 rounded-full border border-white/10 bg-white/5 text-paper hover:bg-white/10 hover:text-paper xl:hidden" aria-label="Ouvrir le menu">
          <Menu className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-[min(22rem,88vw)] overflow-y-auto border-r-0 bg-paper p-0 [&>[data-slot=sheet-close]]:top-6 [&>[data-slot=sheet-close]]:right-4 [&>[data-slot=sheet-close]]:text-paper [&>[data-slot=sheet-close]]:hover:bg-white/10 [&>[data-slot=sheet-close]]:hover:text-paper">
        {/* Dark band: the logo is drawn for the dark site header and vanishes on paper. */}
        <SheetHeader className="bg-ink px-6 py-5 text-left">
          <SheetTitle className="flex items-center gap-3 text-lg">
            <Link href="/" onClick={close} aria-label={companyName + ", accueil"} className="flex min-h-10 items-center">
              {logoUrl ? <Image src={logoUrl} alt={"Logo " + companyName} width={144} height={48} className="h-10 w-36 object-contain object-left" /> : companyName}
            </Link>
          </SheetTitle>
        </SheetHeader>
        <div className="px-5 py-4">
          <InstantSearch tone="light" onNavigate={close} />
        </div>
        <nav aria-label="Navigation mobile" className="px-5 pb-8">
          <ul className="divide-y divide-border/70">
            {items.map((item) =>
              item.columns.length || item.featured.length ? (
                <li key={item.id}>
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-[15px] font-medium [&::-webkit-details-marker]:hidden">
                      {item.label}
                      <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
                    </summary>
                    <div className="space-y-4 pb-4 pl-3">
                      {item.href && <Link href={item.href} onClick={close} className="text-brass-deep block text-sm font-medium underline underline-offset-4">Voir tout</Link>}
                      {item.columns.map((col, i) => (
                        <div key={i}>
                          {col.title && <p className="text-muted-foreground mb-2 text-[11px] font-semibold tracking-wider uppercase">{col.title}</p>}
                          <ul className="space-y-1.5">
                            {col.links.map((l) => <li key={l.href + l.label}><Link href={l.href} onClick={close} className="hover:text-brass-deep block py-1 text-sm">{l.label}</Link></li>)}
                          </ul>
                        </div>
                      ))}
                      {item.featured.length > 0 && (
                        <ul className="space-y-1.5">
                          {item.featured.map((p) => <li key={p.id}><Link href={p.href} onClick={close} className="block py-1 text-sm">★ {p.name}</Link></li>)}
                        </ul>
                      )}
                    </div>
                  </details>
                </li>
              ) : (
                <li key={item.id}><Link href={item.href || "/"} onClick={close} className="hover:text-brass-deep block py-4 text-[15px] font-medium">{item.label}</Link></li>
              ),
            )}
            {extra.map((link) => (
              <li key={link.href}><Link href={link.href} onClick={close} className="hover:text-brass-deep block py-4 text-[15px] font-medium">{link.label}</Link></li>
            ))}
          </ul>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
