import Image from "next/image";
import Link from "next/link";
import { getSettings } from "@/lib/data/settings";
import { cn } from "@/lib/utils";

/** Gold emblem used on standalone system pages such as the 404 page. */
export function Emblem({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden className={cn("text-brass", className)} fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="20" cy="20" r="18.5" />
      <path d="M9 27 L20 11 L31 27" strokeLinejoin="round" />
      <path d="M12.5 22 Q20 18 27.5 22" />
      <path d="M9 27 H31" />
      <path d="M20 11 V8.5" strokeLinecap="round" />
      <path d="M17 27 V22.5 M23 27 V22.5" />
    </svg>
  );
}

/** Displays the logo configured in Admin › Paramètres, with a text fallback. */
export async function Logo({ className, tone = "paper", compact = false }: { className?: string; tone?: "ink" | "paper"; compact?: boolean }) {
  const settings = await getSettings();
  const companyName = settings.company_name || "ESIL-LOCATION";

  return (
    <Link href="/" aria-label={`${companyName}, accueil`} className={cn("inline-flex min-w-0 items-center gap-2.5", className)}>
      {settings.logo_url ? (
        <span className="relative block h-11 w-36 shrink-0">
          <Image
            src={settings.logo_url}
            alt={`Logo ${companyName}`}
            fill
            sizes="144px"
            className="object-contain"
            priority
          />
        </span>
      ) : (
        <span className={cn("font-heading text-lg font-bold tracking-wide whitespace-nowrap", tone === "paper" ? "text-paper" : "text-ink")}>
          {companyName}
        </span>
      )}
      {settings.logo_url && !compact && (
        <span className={cn("hidden flex-col leading-none sm:flex", tone === "paper" ? "text-paper/60" : "text-muted-foreground")}>
          {/* <span className="text-[10px] whitespace-nowrap">Location de matériel événementiel</span> */}
        </span>
      )}
    </Link>
  );
}
