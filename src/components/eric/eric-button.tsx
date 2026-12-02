"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { Headset, Loader2, Mic, MicOff, Minus, PhoneOff, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useEricSession, type EricStatus } from "@/components/eric/use-live-session";
import { EricApprovalDialog } from "@/components/eric/eric-approval-dialog";

const STATUS_LABEL: Record<EricStatus, string> = {
  idle: "Conversation terminée",
  connecting: "Connexion…",
  listening: "À l'écoute",
  speaking: "parle",
  error: "Problème de connexion",
};

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.max(0, seconds) % 60).padStart(2, "0")}`;

/** Mounted once by the root layout so the call survives navigation; the launcher is portaled into the current header. */
export function EricButton({ showOnSite = false, name = "Eric" }: { showOnSite?: boolean; name?: string }) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");
  const eric = useEricSession();
  const [open, setOpen] = useState(false);
  const transcriptRef = useRef<HTMLOListElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // Both headers render <span id="eric-header-slot">; look it up again after each navigation (layout swap).
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- syncs with a DOM node owned by the layout, only known after commit.
  useEffect(() => setSlot(document.getElementById("eric-header-slot")), [pathname]);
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
      // Escape belongs to the authorisation dialog while it is open.
      if (event.key === "Escape" && !document.querySelector("[data-slot=dialog-content]")) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    transcriptRef.current?.lastElementChild?.scrollIntoView({ block: "nearest" });
  }, [eric.lines]);

  // Keep the session mounted at the root, but respect the public-site visibility setting.
  if (!isAdmin && !showOnSite) return null;

  const launcher = (
      <button
        ref={launcherRef}
        type="button"
        onClick={() => {
          if (open) return setOpen(false);
          setOpen(true);
          if (!active) void eric.start();
        }}
        aria-expanded={open}
        aria-controls={open ? "eric-panel" : undefined}
        className={cn("focus-visible:ring-brass flex h-10 shrink-0 items-center gap-2 rounded-full border px-3 text-sm font-medium transition-[background-color,border-color,transform] duration-150 active:scale-[0.97] focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none", active || open ? "border-[#c7a45b]/60 bg-white/10 text-white" : "border-white/15 text-white/80 [@media(hover:hover)]:hover:bg-white/10 [@media(hover:hover)]:hover:text-white")}
        aria-label={active ? `Afficher l'appel en cours avec ${name}` : eric.status === "error" ? `${name} : l'appel a été interrompu, rappeler` : `Appeler ${name}, le technicien vocal`}
      >
        <span className="relative">
          <Headset className="text-brass size-[18px]" aria-hidden />
          {active ? <span className="border-ink absolute -right-1 -bottom-1 size-2.5 rounded-full border-2 bg-emerald-500 motion-safe:animate-pulse" aria-hidden /> : null}
          {/* A call that fails while minimised must not fail silently. */}
          {eric.status === "error" ? <span className="border-ink absolute -right-1 -bottom-1 size-2.5 rounded-full border-2 bg-red-500" aria-hidden /> : null}
        </span>
        <span className="hidden sm:inline">{name}</span>
        {active && eric.remaining !== null ? <span className={cn("text-white/60 tabular-nums", eric.remaining <= 60 && "text-amber-300")}>{clock(eric.remaining)}</span> : null}
      </button>
  );

  // shortcut: pages without a header (auth) show no launcher; an open call keeps its panel.
  return (
    <>
    {slot ? createPortal(launcher, slot) : null}
    {eric.proposalId ? (
      <EricApprovalDialog key={eric.proposalId} proposalId={eric.proposalId} name={name} onClose={eric.clearProposal} onDecision={eric.reportDecision} />
    ) : null}
    {open ? (
    <div
      id="eric-panel"
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby="eric-title"
      tabIndex={-1}
      className="fixed inset-x-0 bottom-0 z-50 flex max-h-[80dvh] flex-col rounded-t-2xl border bg-white shadow-2xl outline-none sm:inset-x-auto sm:top-[4.75rem] sm:right-4 sm:bottom-auto sm:max-h-[calc(100dvh-6rem)] sm:w-96 sm:rounded-2xl"
    >
      <div className="flex items-center gap-3 border-b px-4 py-3">
        <span className={cn("bg-ink relative flex size-10 shrink-0 items-center justify-center rounded-full", eric.status === "speaking" && "ring-brass ring-4 ring-offset-2 transition-shadow")}>
          <Headset className="text-brass size-5" aria-hidden />
          {eric.status === "listening" ? <span className="absolute -right-0.5 -bottom-0.5 size-3 animate-pulse rounded-full border-2 border-white bg-emerald-500" aria-hidden /> : null}
        </span>
        <div className="min-w-0 flex-1">
          <p id="eric-title" className="font-semibold leading-tight">{name} <span className="text-muted-foreground text-xs font-normal">· technicien</span></p>
          <p className="text-muted-foreground flex items-center gap-1.5 text-xs" role="status" aria-live="polite">
            {eric.status === "connecting" ? <Loader2 className="size-3 animate-spin" aria-hidden /> : null}
            {eric.muted && active ? "Micro coupé" : eric.status === "speaking" ? `${name} ${STATUS_LABEL.speaking}` : STATUS_LABEL[eric.status]}
            {eric.remaining !== null ? <span className={cn("tabular-nums", eric.remaining <= 60 && "font-semibold text-amber-800")}> · {clock(eric.remaining)}</span> : null}
          </p>
        </div>
        {active ? <Button type="button" variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="Réduire (l'appel continue)"><Minus /></Button> : null}
        <Button type="button" variant="ghost" size="icon" onClick={close} aria-label={active ? "Fermer et raccrocher" : "Fermer"}><X /></Button>
      </div>

      <div className="min-h-24 flex-1 overflow-y-auto px-4 py-3 text-sm">
        {eric.error ? (
          <p className="text-red-700">{eric.error.replace(/\bEric\b/g, name) /* session messages are written for "Eric" */}</p>
        ) : eric.showTranscript && eric.lines.length ? (
          <ol ref={transcriptRef} className="space-y-2" aria-label="Transcription de la conversation">
            {eric.lines.map((line, index) => (
              <li key={index} className={cn("rounded-lg px-3 py-2 leading-5", line.role === "eric" ? "bg-muted/60 mr-6" : "bg-brass/10 ml-6 text-right")}>
                <span className="sr-only">{line.role === "eric" ? `${name} : ` : "Vous : "}</span>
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
                : `Parlez naturellement : vous pouvez interrompre ${name} à tout moment.`}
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
            <Button type="button" size="sm" onClick={() => void eric.start()}>{eric.error ? <><RotateCcw /> Réessayer</> : <><Headset /> Rappeler {name}</>}</Button>
            <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={close}>Fermer</Button>
          </>
        )}
      </div>
    </div>
    ) : null}
    </>
  );
}
