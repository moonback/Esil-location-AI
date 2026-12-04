import Link from "next/link";
import { ArrowUpRight, Mail, Phone, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CartLink } from "@/components/cart/cart-link";
import { getCurrentUser } from "@/lib/auth";
import { getNavigation } from "@/lib/data/navigation";
import { getSettings } from "@/lib/data/settings";
import { readHeaderVariant } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { InstantSearch } from "./instant-search";
import { Logo } from "./logo";
import { MegaMenu } from "./mega-menu";
import { MobileMenu } from "./mobile-menu";

/** Public header; its layout is the variant chosen in Admin › Apparence (theme.header). */
export async function SiteHeader() {
  const [session, nav, settings] = await Promise.all([getCurrentUser(), getNavigation(), getSettings()]);
  const isAdmin = session?.profile.role === "admin";
  const variant = readHeaderVariant(settings.theme);
  const centred = variant === "centre";
  const compact = variant === "compact";
  const showContact = variant === "contact" && !!(settings.phone || settings.email);

  const mobileMenu = <MobileMenu items={nav.main} signedIn={!!session} isAdmin={isAdmin} companyName={settings.company_name} logoUrl={settings.logo_url} />;
  const logo = <Logo variant="header" className="shrink-0" />;
  const search = <InstantSearch collapsible className={cn("hidden shrink-0 lg:block", !centred && "ml-auto xl:ml-0")} />;
  const actions = (
    <div className={cn("ml-auto flex shrink-0 items-center gap-1 sm:gap-2", centred ? "lg:justify-self-end" : "xl:ml-0")}>
      {isAdmin && (
        <Button asChild variant="ghost" size="sm" className="hidden rounded-full text-white/65 hover:bg-white/10 hover:text-white lg:inline-flex">
          <Link href="/admin">Administration</Link>
        </Button>
      )}
      {/* Below sm the account link lives in the mobile menu, freeing room for the cart and quote CTA. */}
      <Button asChild variant="ghost" size="icon" className="hidden size-10 rounded-full text-white/80 sm:inline-flex hover:bg-white/10 hover:text-white" aria-label={session ? "Mon compte" : "Se connecter"}>
        <Link href={session ? "/compte" : "/connexion"}><UserRound className="size-[18px]" /></Link>
      </Button>
      {/* Portal target for the voice assistant launcher (EricButton, root layout): must stay unique. */}
      <span id="eric-header-slot" className="contents" />
      <CartLink />
      <Button
        asChild
        size="lg"
        className={cn(
          "rounded-full font-semibold sm:ml-1",
          compact
            ? "h-9 border border-[#c7a45b]/55 bg-transparent px-3.5 text-[#e2c98e] hover:bg-[#c7a45b] hover:text-[#17140e] sm:px-4"
            : "h-10 border border-[#e2c98e]/40 bg-[#c7a45b] px-4 text-[#17140e] shadow-[0_3px_14px_rgba(199,164,91,0.16)] transition-all hover:-translate-y-0.5 hover:bg-[#d2b574] hover:shadow-[0_7px_20px_rgba(199,164,91,0.23)] motion-reduce:hover:translate-y-0 sm:px-5",
        )}
      >
        <Link href="/demande-de-devis">
          <span className="hidden sm:inline">Demander un devis</span>
          <span className="sm:hidden">Devis</span>
          <ArrowUpRight className="hidden size-4 min-[380px]:block" />
        </Link>
      </Button>
    </div>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.05] bg-[#11100e]/95 text-[#fffefa] shadow-[0_8px_32px_rgba(0,0,0,0.16)] backdrop-blur-2xl">
      {showContact && (
        <div className="hidden border-b border-white/[0.06] bg-black/25 text-xs text-white/60 md:block">
          <div className="mx-auto flex h-8 max-w-[1480px] items-center justify-between gap-6 px-6 xl:px-9">
            <p className="truncate">Location de matériel événementiel{settings.city ? ` · ${settings.city}` : ""}</p>
            <div className="flex shrink-0 items-center gap-5">
              {settings.phone && (
                <a href={`tel:${settings.phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1.5 transition-colors hover:text-[#e2c98e]">
                  <Phone className="size-3.5" aria-hidden /> {settings.phone}
                </a>
              )}
              {settings.email && (
                <a href={`mailto:${settings.email}`} className="inline-flex items-center gap-1.5 transition-colors hover:text-[#e2c98e]">
                  <Mail className="size-3.5" aria-hidden /> {settings.email}
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {centred ? (
        <>
          <div className="mx-auto flex h-[4.5rem] max-w-[1480px] items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:gap-7 xl:px-9">
            <div className="flex items-center gap-2">
              {mobileMenu}
              {search}
            </div>
            {logo}
            {actions}
          </div>
          {/* No positioned wrapper here: full-width mega panels anchor to the sticky <header>. */}
          <div className="hidden border-t border-white/[0.06] xl:block">
            <div className="mx-auto flex max-w-[1480px] justify-center px-9 [&_nav>ul>li]:h-12 [&_nav>ul>li>button]:h-12">
              <MegaMenu items={nav.main} />
            </div>
          </div>
        </>
      ) : (
        <div className={cn("mx-auto flex max-w-[1480px] items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:gap-7 xl:px-9", compact ? "h-14 [&_nav>ul>li]:h-14 [&_nav>ul>li>button]:h-14" : "h-[4.5rem]")}>
          {mobileMenu}
          {logo}
          <div className="hidden min-w-0 flex-1 xl:block">
            <MegaMenu items={nav.main} />
          </div>
          {search}
          {actions}
        </div>
      )}
    </header>
  );
}
