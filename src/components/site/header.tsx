import Link from "next/link";
import { ArrowUpRight, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CartLink } from "@/components/cart/cart-link";
import { getCurrentUser } from "@/lib/auth";
import { getNavigation } from "@/lib/data/navigation";
import { getSettings } from "@/lib/data/settings";
import { InstantSearch } from "./instant-search";
import { Logo } from "./logo";
import { MegaMenu } from "./mega-menu";
import { MobileMenu } from "./mobile-menu";

export async function SiteHeader() {
  const [session, nav, settings] = await Promise.all([getCurrentUser(), getNavigation(), getSettings()]);
  const isAdmin = session?.profile.role === "admin";

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.05] bg-[#11100e]/95 text-[#fffefa] shadow-[0_8px_32px_rgba(0,0,0,0.16)] backdrop-blur-2xl">
      <div className="mx-auto flex h-[4.5rem] max-w-[1480px] items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:gap-7 xl:px-9">
        <MobileMenu items={nav.main} signedIn={!!session} isAdmin={isAdmin} companyName={settings.company_name} logoUrl={settings.logo_url} />
        <Logo variant="header" className="shrink-0" />
        <div className="hidden min-w-0 flex-1 xl:block">
          <MegaMenu items={nav.main} />
        </div>
        <InstantSearch collapsible className="ml-auto hidden shrink-0 lg:block xl:ml-0" />
        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2 xl:ml-0">
          {isAdmin && (
            <Button asChild variant="ghost" size="sm" className="hidden rounded-full text-white/65 hover:bg-white/10 hover:text-white lg:inline-flex">
              <Link href="/admin">Administration</Link>
            </Button>
          )}
          {/* Below sm the account link lives in the mobile menu, freeing room for the cart and quote CTA. */}
          <Button asChild variant="ghost" size="icon" className="hidden size-10 rounded-full text-white/80 sm:inline-flex hover:bg-white/10 hover:text-white" aria-label={session ? "Mon compte" : "Se connecter"}>
            <Link href={session ? "/compte" : "/connexion"}><UserRound className="size-[18px]" /></Link>
          </Button>
          {/* Portal target for the voice assistant launcher (EricButton, root layout). */}
          {isAdmin && <span id="eric-header-slot" className="contents" />}
          <CartLink />
          <Button asChild size="lg" className="h-10 rounded-full border border-[#e2c98e]/40 bg-[#c7a45b] px-4 font-semibold sm:ml-1 text-[#17140e] shadow-[0_3px_14px_rgba(199,164,91,0.16)] transition-all hover:-translate-y-0.5 hover:bg-[#d2b574] hover:shadow-[0_7px_20px_rgba(199,164,91,0.23)] sm:px-5">
            <Link href="/demande-de-devis">
              <span className="hidden sm:inline">Demander un devis</span>
              <span className="sm:hidden">Devis</span>
              <ArrowUpRight className="hidden size-4 min-[380px]:block" />
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}