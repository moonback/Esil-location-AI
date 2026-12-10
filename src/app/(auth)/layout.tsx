import Image from "next/image";
import { EsilAnimatedLogo, Logo } from "@/components/site/logo";
import { Snowfall, seasonNow } from "@/components/site/seasonal";
import { AuthTabs } from "./auth-tabs";

/** Mockup layout: a dark brand panel beside a white card with Connexion / Inscription tabs. */
export default async function AuthLayout({ children }: LayoutProps<"/">) {
  const festive = (await seasonNow()) === "festive";
  return (
    <div className="bg-ink flex min-h-screen flex-col">
      <Snowfall />
      <header className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6">
        <Logo variant="header" />
      </header>
      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center px-4 pb-12 sm:px-6">
        <div className="grid overflow-hidden rounded-[1.5rem] border border-white/10 bg-[#fffefa] shadow-[0_28px_90px_rgba(0,0,0,0.28)] lg:grid-cols-2">
          <div className="bg-ink relative isolate hidden min-h-[38rem] flex-col items-center justify-center p-12 text-center lg:flex">
            <Image src="https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?w=1400&q=75" alt="" fill sizes="50vw" className="-z-10 object-cover opacity-40" />
            <span className="block aspect-[380/72] w-full max-w-sm">
              {festive ? (
                <Image
                  src="/logo-noel.png"
                  alt="ESIL-LOCATIONS — Location de matériel événementiel"
                  fill
                  sizes="(max-width: 1024px) 0px, 24rem"
                  className="object-contain"
                />
              ) : (
                <EsilAnimatedLogo />
              )}
            </span>
            <p className="text-paper/85 mt-10 max-w-xs">Connectez-vous pour accéder à votre espace client : demandes, devis et suivi.</p>
          </div>
          <div className="p-6 sm:p-12">
            <AuthTabs />
            <div className="mt-8">{children}</div>
          </div>
        </div>
      </main>
    </div>
  );
}
