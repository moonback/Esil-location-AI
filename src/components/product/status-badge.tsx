import { cn } from "@/lib/utils";
import { quoteStatus, rentalStatus, requestStatus, toneClasses } from "@/lib/labels";

const maps = { request: requestStatus, quote: quoteStatus, rental: rentalStatus };

export function StatusBadge<K extends keyof typeof maps>({ kind, status }: { kind: K; status: keyof (typeof maps)[K] & string }) {
  const entry = (maps[kind] as Record<string, { label: string; tone: keyof typeof toneClasses }>)[status];
  return (
    <span className={cn("inline-flex items-center rounded-sm border px-2 py-0.5 text-xs whitespace-nowrap", toneClasses[entry.tone])}>
      {entry.label}
    </span>
  );
}
