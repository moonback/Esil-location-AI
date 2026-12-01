import Link from "next/link";
import { cn } from "@/lib/utils";

type EmblemProps = { className?: string };

export function Emblem({ className }: EmblemProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      aria-hidden="true"
      className={cn("esil-brand-mark text-brass", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
    >
      <circle cx="20" cy="20" r="18.5" />
      <path d="M9 27 L20 11 L31 27" strokeLinejoin="round" />
      <path d="M12.5 22 Q20 18 27.5 22" />
      <path d="M9 27 H31" />
      <path d="M20 11 V8.5" strokeLinecap="round" />
      <path d="M17 27 V22.5 M23 27 V22.5" />
    </svg>
  );
}

export function AnimatedBrand({
  name = "ESIL-LOCATION",
  className,
  markClassName,
  size = "small",
  stacked = false,
  onClick,
}: {
  name?: string;
  className?: string;
  markClassName?: string;
  size?: "small" | "large";
  stacked?: boolean;
  onClick?: () => void;
}) {
  const large = size === "large";

  return (
    <Link
      href="/"
      onClick={onClick}
      aria-label={name + ", accueil"}
      className={cn(
        "esil-brand inline-flex min-w-0 items-center",
        stacked ? "flex-col text-center" : "flex-row",
        large ? "gap-4" : "gap-2.5",
        className,
      )}
    >
      <Emblem className={cn(large ? "size-16 sm:size-20" : "size-9", markClassName)} />
      <span
        className={cn(
          "esil-brand-name font-heading font-semibold tracking-[0.12em] whitespace-nowrap",
          large ? "text-2xl sm:text-3xl" : "text-[0.78rem] sm:text-sm",
          "text-current",
        )}
      >
        {name}
      </span>
    </Link>
  );
}
