import { useId } from "react";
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

/** True between December 10 and January 5 (inclusive), when the Christmas logo is shown. */
export function isChristmasLogoPeriod(date = new Date()) {
  const month = date.getMonth();
  const day = date.getDate();
  return (month === 11 && day >= 10) || (month === 0 && day <= 5);
}

/** Animated vector recreation of the ESIL-LOCATIONS brand mark. */
export function EsilAnimatedLogo({ className, tone = "paper" }: { className?: string; tone?: "ink" | "paper" }) {
  const uid = useId().replace(/:/g, "");
  const silverGrad = `${uid}-silver`;
  const goldGrad = `${uid}-gold`;
  const lineLeftGrad = `${uid}-line-l`;
  const lineRightGrad = `${uid}-line-r`;
  const shimmerGrad = `${uid}-shimmer`;
  const wordmarkMask = `${uid}-mask`;
  const shadowId = `${uid}-shadow`;

  return (
    <svg
      viewBox="0 0 380 72"
      role="img"
      aria-label="ESIL-LOCATIONS — Location de matériel événementiel"
      className={cn("h-full w-full select-none transition-transform duration-300 ease-out group-hover:scale-[1.015]", className)}
    >
      <defs>
        <linearGradient id={silverGrad} x1="0%" y1="0%" x2="0%" y2="100%">
          {tone === "paper" ? (
            <>
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="52%" stopColor="#e8eaee" />
              <stop offset="100%" stopColor="#b5bac4" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#2a2723" />
              <stop offset="55%" stopColor="#171512" />
              <stop offset="100%" stopColor="#46413b" />
            </>
          )}
        </linearGradient>

        <linearGradient id={goldGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f4e0a3" />
          <stop offset="38%" stopColor="#d2ae5e" />
          <stop offset="70%" stopColor="#9d772e" />
          <stop offset="100%" stopColor="#e5c77c" />
        </linearGradient>

        <linearGradient id={lineLeftGrad} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#c7a45b" stopOpacity="0" />
          <stop offset="100%" stopColor="#d8b86f" stopOpacity="0.95" />
        </linearGradient>

        <linearGradient id={lineRightGrad} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#d8b86f" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#c7a45b" stopOpacity="0" />
        </linearGradient>

        <linearGradient id={shimmerGrad} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="50%" stopColor="#fff8e1" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>

        <filter id={shadowId} x="-5%" y="-10%" width="110%" height="130%">
          <feDropShadow dx="0" dy="1.2" stdDeviation="1.2" floodColor="#000000" floodOpacity="0.38" />
        </filter>

        <mask id={wordmarkMask}>
          <rect width="380" height="72" fill="#000000" />
          <text
            x="190"
            y="40"
            textAnchor="middle"
            fontFamily="var(--font-sans), ui-sans-serif, system-ui, sans-serif"
            fontSize="35"
            fontWeight="800"
            letterSpacing="1.6"
            fill="#ffffff"
          >
            ESIL-LOCATIONS
          </text>
        </mask>
      </defs>

      <g className="logo-svg-wordmark" filter={`url(#${shadowId})`}>
        <text
          x="190"
          y="40"
          textAnchor="middle"
          fontFamily="var(--font-sans), ui-sans-serif, system-ui, sans-serif"
          fontSize="35"
          fontWeight="800"
          letterSpacing="1.6"
        >
          <tspan fill={`url(#${silverGrad})`}>ESIL-</tspan>
          <tspan fill={`url(#${goldGrad})`}>LOCATIONS</tspan>
        </text>
      </g>

      <g mask={`url(#${wordmarkMask})`} pointerEvents="none">
        <rect className="logo-svg-shimmer" x="0" y="6" width="84" height="42" fill={`url(#${shimmerGrad})`} />
      </g>

      <line
        x1="6"
        y1="54.5"
        x2="48"
        y2="54.5"
        stroke={`url(#${lineLeftGrad})`}
        strokeWidth="1.5"
        strokeLinecap="round"
        className="logo-svg-line-left"
      />
      <text
        x="190"
        y="58"
        textAnchor="middle"
        fontFamily="var(--font-sans), ui-sans-serif, system-ui, sans-serif"
        fontSize="8.8"
        fontWeight="500"
        letterSpacing="2.35"
        fill={tone === "paper" ? "#d6d2c9" : "#5c564e"}
        className="logo-svg-tagline"
      >
        LOCATION DE MATÉRIEL ÉVÉNEMENTIEL
      </text>
      <line
        x1="332"
        y1="54.5"
        x2="374"
        y2="54.5"
        stroke={`url(#${lineRightGrad})`}
        strokeWidth="1.5"
        strokeLinecap="round"
        className="logo-svg-line-right"
      />
    </svg>
  );
}

/** Displays the logo configured in Admin › Paramètres, with an animated SVG mode for the site header. */
export async function Logo({
  className,
  tone = "paper",
  compact = false,
  variant = "default",
}: {
  className?: string;
  tone?: "ink" | "paper";
  compact?: boolean;
  variant?: "default" | "header";
}) {
  const settings = await getSettings();
  const companyName = settings.company_name || "ESIL-LOCATION";

  if (variant === "header") {
    return (
      <Link href="/" aria-label={`${companyName}, accueil`} className={cn("group inline-flex min-w-0 items-center", className)}>
        <span className="relative block aspect-[380/72] w-[clamp(7.5rem,38vw,10.5rem)] shrink-0 sm:w-[187px]">
          {isChristmasLogoPeriod() ? (
            <Image
              src="/logo-noel.png"
              alt="ESIL-LOCATIONS — Location de matériel événementiel"
              fill
              sizes="(max-width: 640px) 38vw, 200px"
              className="object-contain select-none transition-transform duration-300 ease-out group-hover:scale-[1.015]"
              priority
            />
          ) : (
            <EsilAnimatedLogo tone={tone} />
          )}
        </span>
      </Link>
    );
  }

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
