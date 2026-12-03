"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Headset, History, Loader2, MessageSquareText, Mic, MicOff, Minus, PhoneOff, Plus, RotateCcw, SendHorizontal, Wrench, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useEricSession, type EricStatus } from "@/components/eric/use-live-session";
import { useEricChat } from "@/components/eric/use-eric-chat";
import { useProductMention } from "@/components/eric/use-product-mention";
import { EricApprovalDialog } from "@/components/eric/eric-approval-dialog";
import { EricChatHistory } from "@/components/eric/eric-chat-history";
import { EricMarkdown } from "@/components/eric/eric-markdown";
import { EricMessageList } from "@/components/eric/eric-message-list";

const STATUS_LABEL: Record<EricStatus, string> = {
  idle: "Conversation terminée",
  connecting: "Connexion…",
  listening: "À l'écoute",
  speaking: "parle",
  error: "Problème de connexion",
};

type Mode = "voice" | "text";
const MODE_KEY = "eric-mode";

const SUGGESTIONS = [
  "Résume l'activité du jour",
  "Quelles demandes de devis sont en attente ?",
  "Quelles locations sont prévues cette semaine ?",
  "Comment va le SEO du site ?",
];

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.max(0, seconds) % 60).padStart(2, "0")}`;

/** Mounted once by the root layout so the call and the chat survive navigation; the launcher is portaled into the current header. */
export function EricButton({ showOnSite = false, name = "Eric", staff = false }: { showOnSite?: boolean; name?: string; staff?: boolean }) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");
  const eric = useEricSession();
  const chat = useEricChat();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("voice");
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const mention = useProductMention(draft, setDraft, inputRef);
  const transcriptRef = useRef<HTMLOListElement>(null);
  const chatRef = useRef<HTMLOListElement>(null);
  const liveEndRef = useRef<HTMLDivElement>(null);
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

  const switchMode = (next: Mode) => {
    setMode(next);
    try { localStorage.setItem(MODE_KEY, next); } catch { /* private mode */ }
    if (next === "text") chat.ensureLoaded();
  };

  useEffect(() => {
    if (open) wasOpenRef.current = true;
    else if (wasOpenRef.current) launcherRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (mode === "text") inputRef.current?.focus();
    else panelRef.current?.focus();
    // Escape only minimises: the call keeps running while the admin browses.
    const onKey = (event: KeyboardEvent) => {
      // Escape belongs to the authorisation dialog while it is open.
      if (event.key === "Escape" && !document.querySelector("[data-slot=dialog-content], [data-slot=sheet-content]")) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, mode]);

  useEffect(() => {
    transcriptRef.current?.lastElementChild?.scrollIntoView({ block: "nearest" });
  }, [eric.lines]);

  useEffect(() => {
    // While streaming, follow the growing answer; otherwise the last stored message.
    (liveEndRef.current ?? chatRef.current?.lastElementChild)?.scrollIntoView({ block: "nearest" });
  }, [chat.messages, chat.live, open, mode]);

  // Keep the session mounted at the root, but respect the public-site visibility setting.
  if (!isAdmin && !showOnSite) return null;
  // Visitors get the written chat only, on its own page; voice and actions stay with administrators (also enforced by the API routes).
  if (!staff) {
    return slot && pathname !== "/assistant" ? createPortal(
      <Link
        href="/assistant"
        className="focus-visible:ring-brass flex h-10 shrink-0 items-center gap-2 rounded-full border border-white/15 px-3 text-sm font-medium text-white/80 transition-[background-color,transform] duration-150 active:scale-[0.97] focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none [@media(hover:hover)]:hover:bg-white/10 [@media(hover:hover)]:hover:text-white"
        aria-label={`Discuter avec ${name}, l'assistant`}
      >
        <MessageSquareText className="text-brass size-[18px]" aria-hidden />
        <span className="hidden sm:inline">{name}</span>
      </Link>,
      slot,
    ) : null;
  }

  const submit = (text = draft) => {
    if (chat.sending || !text.trim()) return;
    // Clear at once: send() resolves only after the whole streamed answer, and the message already shows in the list.
    setDraft("");
    void chat.send(mention.expand(text));
    mention.reset();
  };

  const editMessage = (text: string) => {
    setDraft(mention.load(text));
    inputRef.current?.focus();
  };

  const launcher = (
    <button
      ref={launcherRef}
      type="button"
      onClick={() => {
        if (open) return setOpen(false);
        let saved: Mode = mode;
        try { saved = localStorage.getItem(MODE_KEY) === "text" ? "text" : "voice"; } catch { /* private mode */ }
        setMode(saved);
        setOpen(true);
        if (saved === "text") chat.ensureLoaded();
        // Voice must start inside the click so iOS Safari allows audio output.
        else if (!active) void eric.start();
      }}
      aria-expanded={open}
      aria-controls={open ? "eric-panel" : undefined}
      className={cn("focus-visible:ring-brass flex h-10 shrink-0 items-center gap-2 rounded-full border px-3 text-sm font-medium transition-[background-color,border-color,transform] duration-150 active:scale-[0.97] focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none", active || open ? "border-[#c7a45b]/60 bg-white/10 text-white" : "border-white/15 text-white/80 [@media(hover:hover)]:hover:bg-white/10 [@media(hover:hover)]:hover:text-white")}
      aria-label={active ? `Afficher l'appel en cours avec ${name}` : eric.status === "error" ? `${name} : l'appel a été interrompu, rouvrir` : `Ouvrir ${name}, l'assistant (vocal ou écrit)`}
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

  const proposalId = eric.proposalId ?? chat.proposalId;
  const tab = (value: Mode, label: string, Icon: typeof Headset) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === value}
      onClick={() => switchMode(value)}
      className={cn("focus-visible:ring-brass flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-[background-color,color] duration-150 focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none", mode === value ? "text-foreground bg-white shadow-sm" : "text-muted-foreground [@media(hover:hover)]:hover:text-foreground")}
    >
      <Icon className="size-3.5" aria-hidden /> {label}
    </button>
  );

  // shortcut: pages without a header (auth) show no launcher; an open call keeps its panel.
  return (
    <>
      {slot ? createPortal(launcher, slot) : null}
      {proposalId ? (
        <EricApprovalDialog
          key={proposalId}
          proposalId={proposalId}
          name={name}
          onClose={eric.proposalId ? eric.clearProposal : chat.clearProposal}
          onDecision={eric.proposalId ? eric.reportDecision : chat.reportDecision}
        />
      ) : null}
      {open ? (
        <div
          id="eric-panel"
          ref={panelRef}
          role="dialog"
          aria-modal="false"
          aria-labelledby="eric-title"
          tabIndex={-1}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-2xl border bg-white shadow-2xl outline-none sm:inset-x-auto sm:top-[4.75rem] sm:right-4 sm:bottom-auto sm:max-h-[calc(100dvh-6rem)] sm:w-[26rem] sm:rounded-2xl"
        >
          <div className="flex items-center gap-3 border-b px-4 py-3">
            <span className={cn("bg-ink relative flex size-10 shrink-0 items-center justify-center rounded-full", eric.status === "speaking" && "ring-brass ring-4 ring-offset-2 transition-shadow")}>
              <Headset className="text-brass size-5" aria-hidden />
              {eric.status === "listening" ? <span className="absolute -right-0.5 -bottom-0.5 size-3 animate-pulse rounded-full border-2 border-white bg-emerald-500" aria-hidden /> : null}
            </span>
            <div className="min-w-0 flex-1">
              <p id="eric-title" className="font-semibold leading-tight">{name} <span className="text-muted-foreground text-xs font-normal">· Assistant</span></p>
              <p className="text-muted-foreground flex items-center gap-1.5 text-xs" role="status" aria-live="polite">
                {mode === "text" ? (
                  chat.sending ? <><Loader2 className="size-3 animate-spin" aria-hidden /> {name} rédige…</> : "Chat écrit"
                ) : (
                  <>
                    {eric.status === "connecting" ? <Loader2 className="size-3 animate-spin" aria-hidden /> : null}
                    {eric.muted && active ? "Micro coupé" : eric.status === "speaking" ? `${name} ${STATUS_LABEL.speaking}` : STATUS_LABEL[eric.status]}
                    {eric.remaining !== null ? <span className={cn("tabular-nums", eric.remaining <= 60 && "font-semibold text-amber-800")}> · {clock(eric.remaining)}</span> : null}
                  </>
                )}
              </p>
            </div>
            <Button type="button" variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label={active ? "Réduire (l'appel continue)" : "Réduire"}><Minus /></Button>
            <Button type="button" variant="ghost" size="icon" onClick={close} aria-label={active ? "Fermer et raccrocher" : "Fermer"}><X /></Button>
          </div>

          <div className="border-b px-4 py-2">
            <div role="tablist" aria-label="Mode de conversation" className="bg-muted flex gap-1 rounded-lg p-1">
              {tab("voice", "Vocal", Headset)}
              {tab("text", "Écrit", MessageSquareText)}
            </div>
          </div>

          {mode === "voice" ? (
            <>
              <div className="min-h-24 flex-1 overflow-y-auto px-4 py-3 text-sm">
                {eric.error ? (
                  <p className="text-red-700">{eric.error.replace(/\bEric\b/g, name) /* session messages are written for "Eric" */}</p>
                ) : eric.showTranscript && eric.lines.length ? (
                  <ol ref={transcriptRef} className="space-y-2" aria-label="Transcription de la conversation">
                    {eric.lines.map((line, index) => line.role === "tool" ? (
                      <li key={index} className="text-muted-foreground text-xs"><span className="sr-only">Action : </span>⚙ {line.text}</li>
                    ) : (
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
                        ? `Appelez ${name} pour lui parler, ou passez en mode Écrit.`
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
                    <Button type="button" size="sm" onClick={() => void eric.start()}>{eric.error ? <><RotateCcw /> Réessayer</> : <><Headset /> Appeler {name}</>}</Button>
                    <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={close}>Fermer</Button>
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1 border-b px-2 py-1">
                {chat.history ? (
                  <Button type="button" variant="ghost" size="sm" onClick={chat.hideHistory}><ArrowLeft /> Retour</Button>
                ) : (
                  <Button type="button" variant="ghost" size="sm" onClick={() => void chat.showHistory()}><History /> Historique</Button>
                )}
                <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={() => { chat.newChat(); inputRef.current?.focus(); }} disabled={chat.sending}><Plus /> Nouvelle conversation</Button>
              </div>

              <div className="min-h-40 flex-1 overflow-y-auto px-4 py-3">
                {chat.history ? (
                  <EricChatHistory chat={chat} />
                ) : chat.messages.length || chat.live ? (
                  <>
                    <EricMessageList messages={chat.messages} name={name} listRef={chatRef} onEdit={chat.sending ? undefined : editMessage} />
                    {chat.live ? (
                      <div className="mt-2 space-y-2">
                        {chat.live.tools.map((label, index) => (
                          <p key={index} className="text-muted-foreground flex items-center gap-2 rounded-lg border border-dashed px-3 py-1.5 text-xs"><Wrench className="text-brass size-3.5" aria-hidden /> {label}</p>
                        ))}
                        {chat.live.text ? (
                          <div className="bg-muted/60 mr-6 rounded-lg px-3 py-2 text-sm leading-5 break-words"><EricMarkdown text={chat.live.text} /></div>
                        ) : (
                          <p className="text-muted-foreground flex items-center gap-1.5 text-xs"><Loader2 className="size-3 animate-spin" aria-hidden /> {name} réfléchit…</p>
                        )}
                        <div ref={liveEndRef} />
                      </div>
                    ) : null}
                  </>
                ) : (
                  <>
                    <p className="text-muted-foreground text-sm">Écrivez à {name} : il consulte le catalogue, les demandes, devis et locations, et prépare des actions que vous validez. Chaque action s&apos;affiche ici et reste dans l&apos;historique.</p>
                    <ul className="mt-3 flex flex-wrap gap-2" aria-label="Suggestions">
                      {SUGGESTIONS.map((suggestion) => (
                        <li key={suggestion}>
                          <button
                            type="button"
                            onClick={() => submit(suggestion)}
                            disabled={chat.sending}
                            className="focus-visible:ring-brass rounded-full border px-3 py-1.5 text-left text-xs transition-[background-color,transform] duration-150 active:scale-[0.97] focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50 motion-reduce:transition-none [@media(hover:hover)]:hover:bg-muted"
                          >
                            {suggestion}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {chat.error ? <p className="mt-2 text-sm text-red-700" role="alert">{chat.error}</p> : null}
              </div>

              <form
                className="relative flex items-end gap-2 border-t px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:pb-3"
                onSubmit={(event) => { event.preventDefault(); void submit(); }}
              >
                {mention.menu}
                <Textarea
                  ref={inputRef}
                  {...mention.inputProps}
                  value={draft}
                  onChange={(event) => mention.onChange(event.target.value, event.target.selectionStart)}
                  onKeyDown={(event) => {
                    if (mention.onKeyDown(event)) return;
                    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      void submit();
                    }
                  }}
                  placeholder={`Votre message à ${name}… (@ pour citer un produit)`}
                  aria-label={`Message à ${name}`}
                  maxLength={4000}
                  rows={1}
                  className="max-h-32 min-h-10 resize-none text-base sm:text-sm"
                />
                <Button type="submit" size="icon" disabled={chat.sending || !draft.trim()} aria-label="Envoyer"><SendHorizontal /></Button>
              </form>
            </>
          )}
        </div>
      ) : null}
    </>
  );
}
