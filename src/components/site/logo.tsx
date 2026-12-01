import Image from "next/image";
import Link from "next/link";
import { getSettings } from "@/lib/data/settings";
import { cn } from "@/lib/utils";

export { Emblem } from "./animated-brand";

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
