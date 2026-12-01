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
    <header className="sticky top-0 z-40 border-b border-white/10 bg-ink/95 text-paper shadow-[0_8px_30px_rgba(0,0,0,0.12)] backdrop-blur-xl">
      <div className="mx-auto flex h-20 max-w-[1440px] items-center gap-3 px-4 sm:px-6 lg:gap-6 xl:px-8">
        <MobileMenu items={nav.main} signedIn={!!session} isAdmin={isAdmin} companyName={settings.company_name} logoUrl={settings.logo_url} />
        <Logo className="shrink-0" />
        <div className="hidden min-w-0 flex-1 xl:block">
          <MegaMenu items={nav.main} />
        </div>
        <InstantSearch className="ml-auto hidden w-52 shrink-0 lg:block xl:ml-0 2xl:w-64" />
        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2 xl:ml-0">
          {isAdmin && (
            <Button asChild variant="ghost" size="sm" className="hidden rounded-full text-paper/75 hover:bg-white/10 hover:text-paper 2xl:inline-flex">
              <Link href="/admin">Administration</Link>
            </Button>
          )}
          <Button asChild variant="ghost" size="icon" className="size-10 rounded-full text-paper/85 hover:bg-white/10 hover:text-paper" aria-label={session ? "Mon compte" : "Se connecter"}>
            <Link href={session ? "/compte" : "/connexion"}><UserRound className="size-[18px]" /></Link>
          </Button>
          <CartLink />
          <Button asChild size="lg" className="ml-1 h-10 rounded-full bg-brass px-4 font-semibold text-ink shadow-sm transition-all hover:-translate-y-0.5 hover:bg-brass/90 hover:shadow-md sm:px-5">
            <Link href="/demande-de-devis">
              <span className="hidden sm:inline">Demander un devis</span>
              <span className="sm:hidden">Devis</span>
              <ArrowUpRight className="size-4" />
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
