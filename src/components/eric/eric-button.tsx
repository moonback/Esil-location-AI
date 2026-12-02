"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Headset, Loader2, Mic, MicOff, Minus, PhoneOff, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useEricSession, type EricStatus } from "@/components/eric/use-live-session";

const STATUS_LABEL: Record<EricStatus, string> = {
  idle: "Conversation terminée",
  connecting: "Connexion…",
  listening: "À l'écoute",
  speaking: "Eric parle",
  error: "Problème de connexion",
};

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.max(0, seconds) % 60).padStart(2, "0")}`;

/** One persistent launcher mounted by the root layout; it survives all in-app navigation. */
export function EricButton({ showOnSite = false }: { showOnSite?: boolean }) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");
  // Back-office: right, clear of the sidebar's sign-out. Public site: left, clear of the "Nous contacter" bubble.
  const side = isAdmin ? "right-4" : "left-4";
  const eric = useEricSession();
  const [open, setOpen] = useState(false);
  const transcriptRef = useRef<HTMLOListElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const active = eric.status === "connecting" || eric.status === "listening" || eric.status === "speaking";

  const wasOpenRef = useRef(false);
  const close = () => {
    eric.stop();
    setOpen(false);
  };

  useEffect(() => {
    if (open) wasOpenRef.current = true;
    else if (wasOpenRef.current) launcherRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus();
    // Escape only minimises: the call keeps running while the admin browses.
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    transcriptRef.current?.lastElementChild?.scrollIntoView({ block: "nearest" });
  }, [eric.lines]);

  // Keep the session mounted at the root, but respect the public-site visibility setting.
  if (!isAdmin && !showOnSite) return null;

  if (!open) {
    return (
      <button
        ref={launcherRef}
        type="button"
        onClick={() => {
          setOpen(true);
          if (!active) void eric.start();
        }}
        className={cn(side, "bg-ink text-paper [@media(hover:hover)]:hover:bg-ink/90 focus-visible:ring-brass fixed bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] z-40 flex h-12 items-center gap-2 rounded-full px-4 text-sm font-medium shadow-lg transition-[background-color,transform] duration-150 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none motion-reduce:transition-none")}
        aria-label={active ? "Afficher l'appel en cours avec Eric" : eric.status === "error" ? "Eric : l'appel a été interrompu, rappeler" : "Appeler Eric, le technicien vocal"}
      >
        <span className="relative">
          <Headset className="text-brass size-5" aria-hidden />
          {active ? <span className="border-ink absolute -right-1 -bottom-1 size-2.5 rounded-full border-2 bg-emerald-500 motion-safe:animate-pulse" aria-hidden /> : null}
          {/* A call that fails while minimised must not fail silently. */}
          {eric.status === "error" ? <span className="border-ink absolute -right-1 -bottom-1 size-2.5 rounded-full border-2 bg-red-500" aria-hidden /> : null}
        </span>
        Eric
        {active && eric.remaining !== null ? <span className={cn("text-paper/70 tabular-nums", eric.remaining <= 60 && "text-amber-300")}>{clock(eric.remaining)}</span> : null}
      </button>
    );
  }

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby="eric-title"
      tabIndex={-1}
      className={cn(isAdmin ? "sm:right-4" : "sm:left-4", "fixed inset-x-0 bottom-0 z-40 flex max-h-[80dvh] flex-col rounded-t-2xl border bg-white shadow-2xl outline-none sm:inset-x-auto sm:bottom-4 sm:w-96 sm:rounded-2xl")}
    >
      <div className="flex items-center gap-3 border-b px-4 py-3">
        <span className={cn("bg-ink relative flex size-10 shrink-0 items-center justify-center rounded-full", eric.status === "speaking" && "ring-brass ring-4 ring-offset-2 transition-shadow")}>
          <Headset className="text-brass size-5" aria-hidden />
          {eric.status === "listening" ? <span className="absolute -right-0.5 -bottom-0.5 size-3 animate-pulse rounded-full border-2 border-white bg-emerald-500" aria-hidden /> : null}
        </span>
        <div className="min-w-0 flex-1">
          <p id="eric-title" className="font-semibold leading-tight">Eric <span className="text-muted-foreground text-xs font-normal">· technicien</span></p>
          <p className="text-muted-foreground flex items-center gap-1.5 text-xs" role="status" aria-live="polite">
            {eric.status === "connecting" ? <Loader2 className="size-3 animate-spin" aria-hidden /> : null}
            {eric.muted && active ? "Micro coupé" : STATUS_LABEL[eric.status]}
            {eric.remaining !== null ? <span className={cn("tabular-nums", eric.remaining <= 60 && "font-semibold text-amber-800")}> · {clock(eric.remaining)}</span> : null}
          </p>
        </div>
        {active ? <Button type="button" variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="Réduire (l'appel continue)"><Minus /></Button> : null}
        <Button type="button" variant="ghost" size="icon" onClick={close} aria-label={active ? "Fermer et raccrocher" : "Fermer"}><X /></Button>
      </div>

      <div className="min-h-24 flex-1 overflow-y-auto px-4 py-3 text-sm">
        {eric.error ? (
          <p className="text-red-700">{eric.error}</p>
        ) : eric.showTranscript && eric.lines.length ? (
          <ol ref={transcriptRef} className="space-y-2" aria-label="Transcription de la conversation">
            {eric.lines.map((line, index) => (
              <li key={index} className={cn("rounded-lg px-3 py-2 leading-5", line.role === "eric" ? "bg-muted/60 mr-6" : "bg-brass/10 ml-6 text-right")}>
                <span className="sr-only">{line.role === "eric" ? "Eric : " : "Vous : "}</span>
                {line.text}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-muted-foreground">
            {eric.status === "connecting"
              ? "Autorisez le micro si votre navigateur le demande."
              : eric.status === "idle"
                ? "La conversation est terminée."
                : "Parlez naturellement : vous pouvez interrompre Eric à tout moment."}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2 border-t px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:pb-3">
        {active ? (
          <>
            <Button type="button" variant="outline" size="sm" onClick={eric.toggleMute} aria-pressed={eric.muted} disabled={eric.status === "connecting"}>
              {eric.muted ? <MicOff /> : <Mic />} {eric.muted ? "Réactiver le micro" : "Couper le micro"}
            </Button>
            <Button type="button" variant="destructive" size="sm" className="ml-auto" onClick={eric.stop}><PhoneOff /> Terminer</Button>
          </>
        ) : (
          <>
            <Button type="button" size="sm" onClick={() => void eric.start()}>{eric.error ? <><RotateCcw /> Réessayer</> : <><Headset /> Rappeler Eric</>}</Button>
            <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={close}>Fermer</Button>
          </>
        )}
      </div>
    </div>
  );
}
