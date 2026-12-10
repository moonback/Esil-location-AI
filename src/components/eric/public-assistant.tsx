"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpRight, Balloon, Building2, CalendarDays, Check, Clock, CornerDownRight, Dices, Disc3, Flower2, Gamepad2, Headphones, History, ImageOff, Lightbulb, MapPin, Mic, MicVocal, Music, SlidersVertical, Speaker, Spotlight, type LucideIcon, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen,PartyPopper, Plus, RotateCcw, ShoppingBag, Sparkles, Square, ThumbsDown, ThumbsUp, Trash2, TriangleAlert, Users, Wallet, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { deleteVisitorChat, readFeedback, readVisitorChats, saveFeedback, saveVisitorChat, type AnswerFeedback, type VisitorChat } from "@/components/eric/visitor-chats";
import { followUps } from "@/lib/eric/follow-ups";
import { mergedEventBrief } from "@/lib/eric/event-brief";
import { briefPhrase, eventChecklist } from "@/lib/eric/event-checklist";
import { useDictation } from "@/components/eric/use-dictation";
import { cn } from "@/lib/utils";
import { EricMarkdown } from "@/components/eric/eric-markdown";
import { EricMessageList } from "@/components/eric/eric-message-list";
import { EricQuestionCard } from "@/components/eric/eric-question-card";
import { ERIC_QUESTION_TOOL, ericQuestionSchema, type EricSuggestion } from "@/lib/eric/config";
import { useEricChat, visitorChatId } from "@/components/eric/use-eric-chat";
import { useProductMention } from "@/components/eric/use-product-mention";
import { useCart } from "@/components/cart/use-cart";
import { trackQuoteClick, useTrackCartAdds } from "@/components/eric/assistant-tracking";
import { formatEuros } from "@/lib/pricing";

// The rental catalogue around the edges (sound, light, games, decor), clear of the centred content.
// [icon, left %, top %, size px, tilt deg, shown on phones]
const STAGE_GEAR: [LucideIcon, number, number, number, number, boolean][] = [
  [Speaker, 5, 16, 64, -6, true],
  [Spotlight, 13, 38, 52, 12, false],
  [MicVocal, 6, 60, 48, -12, true],
  [Gamepad2, 13, 80, 46, 8, false],
  [Balloon, 5, 92, 50, -8, false],
  [Disc3, 24, 7, 40, 0, false],
  [Flower2, 24, 94, 40, 10, false],
  [Spotlight, 88, 11, 56, -14, true],
  [SlidersVertical, 94, 33, 46, 6, false],
  [Speaker, 86, 54, 60, 5, false],
  [Dices, 94, 74, 44, -14, true],
  [Balloon, 86, 91, 52, 8, false],
  [Headphones, 75, 6, 40, -6, false],
  [Lightbulb, 74, 95, 38, 12, false],
];

/** Faint line drawings of the rented gear; they take the assistant's state colour and motion from .assistant-stage. */
function StageGear() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {STAGE_GEAR.map(([Icon, left, top, size, tilt, phone], i) => (
        <span
          key={i}
          className={cn("stage-gear absolute", !phone && "max-sm:hidden")}
          style={{ left: `${left}%`, top: `${top}%`, "--i": i, "--tilt": `${tilt}deg` } as CSSProperties}
        >
          <Icon style={{ width: size, height: size }} strokeWidth={1.25} />
        </span>
      ))}
    </div>
  );
}

/** Visitors' written chat with the assistant: catalogue help only, nothing stored, no voice and no actions. */
// The emblem comes from the server page: logo.tsx imports server-only settings.
export function PublicAssistant({ name, emblem, greeting, suggestions }: { name: string; emblem: ReactNode; greeting: string; suggestions: EricSuggestion[] }) {
  const chat = useEricChat(true);
  const { restore, chatId, setChatId } = chat;
  const [draft, setDraft] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [eventOpen, setEventOpen] = useState(false);
  // lg+ sidebar: folded state remembered in this browser.
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const toggleSidebar = () => {
    const next = !sidebarOpen;
    setSidebarOpen(next);
    localStorage.setItem("eric:sidebar", next ? "open" : "closed");
  };
  const [asideOpen, setAsideOpen] = useState(true);
  const toggleAside = () => {
    const next = !asideOpen;
    setAsideOpen(next);
    localStorage.setItem("eric:aside", next ? "open" : "closed");
  };
  const [chats, setChats] = useState<VisitorChat[]>([]);
  // Last conversation older than the 30-minute auto-resume: offered on the welcome screen instead.
  const [resume, setResume] = useState<VisitorChat | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  // Auto-scroll follows the answer only while the visitor is at the bottom; scrolling up to read stops it.
  const atBottomRef = useRef(true);
  const [atBottom, setAtBottom] = useState(true);
  const [feedback, setFeedback] = useState<Record<string, AnswerFeedback>>({});
  const mention = useProductMention(draft, setDraft, inputRef);
  useTrackCartAdds(true);
  // Dictated words are appended to what was typed before the microphone was turned on.
  const dictationBaseRef = useRef("");
  const dictation = useDictation((text) => {
    const base = dictationBaseRef.current;
    setDraft(`${base}${base && text.trim() ? " " : ""}${text.trim()}`);
  });
  const started = chat.messages.length > 0 || chat.live !== null;
  // Only the last message can hold an open question; re-validated since saved chats come from localStorage.
  const lastMessage = chat.messages.at(-1);
  const pendingQuestion = !chat.sending && lastMessage?.kind === "eric" && lastMessage.tool_name === ERIC_QUESTION_TOOL.name
    ? ericQuestionSchema.safeParse(lastMessage.tool_args).data ?? null
    : null;

  useEffect(() => {
    if (started && atBottomRef.current) endRef.current?.scrollIntoView({ block: "end" });
  }, [started, chat.messages, chat.live]);

  const follow = () => {
    atBottomRef.current = true;
    setAtBottom(true);
  };

  const scrollToEnd = () => {
    follow();
    endRef.current?.scrollIntoView({ block: "end", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  // Coming back (e.g. from a product page) within 30 minutes resumes the last conversation.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after mount.
    setFeedback(readFeedback());
    setSidebarOpen(localStorage.getItem("eric:sidebar") !== "closed");
    setAsideOpen(localStorage.getItem("eric:aside") !== "closed");
    const saved = readVisitorChats();
    setChats(saved);
    // Already open in this tab (an answer may still be streaming since the visitor left): kept as is.
    if (visitorChatId()) return;
    const latest = saved[0];
    if (!latest || Date.now() - Date.parse(latest.updatedAt) > 30 * 60_000) {
      setChatId(crypto.randomUUID());
      if (latest) setResume(latest);
      return;
    }
    setChatId(latest.id);
    restore(latest.messages);
  }, [restore, setChatId]);

  // Saved once each answer is complete (not on every streamed chunk).
  useEffect(() => {
    if (chatId && !chat.sending && chat.messages.length) {
      saveVisitorChat(chatId, chat.messages);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- keeps the always-visible sidebar in step with localStorage.
      setChats(readVisitorChats());
    }
  }, [chat.sending, chat.messages, chatId]);

  const startNew = () => {
    chat.newChat();
    setChatId(crypto.randomUUID());
    setResume(null);
    setDraft("");
    mention.reset();
    follow();
    inputRef.current?.focus();
  };

  const showHistory = () => {
    setChats(readVisitorChats());
    setHistoryOpen(true);
  };

  const historyList = chats.length ? (
          <ul className="flex-1 space-y-0.5 overflow-y-auto p-2 [scrollbar-width:thin]">
            {chats.map((saved) => (
              <li key={saved.id} className={cn("group relative flex items-center gap-1 rounded-xl pr-1.5 transition-colors duration-150 ease-out motion-reduce:transition-none [@media(hover:hover)]:hover:bg-black/[0.035]", saved.id === chatId && "bg-white shadow-[0_1px_2px_rgba(0,0,0,0.05)] ring-1 ring-black/[0.06] [@media(hover:hover)]:hover:bg-white")}>
                {saved.id === chatId ? <span aria-hidden className="bg-brass absolute top-3 bottom-3 left-0 w-0.5 rounded-full" /> : null}
                <button
                  type="button"
                  className="focus-visible:ring-brass min-w-0 flex-1 rounded-xl px-3.5 py-2.5 text-left focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
                  onClick={() => { setChatId(saved.id); restore(saved.messages); follow(); setHistoryOpen(false); }}
                  aria-current={saved.id === chatId ? "true" : undefined}
                >
                  <span className="block truncate text-sm font-medium">{saved.title}</span>
                  <span className="text-muted-foreground mt-0.5 block text-xs">{new Date(saved.updatedAt).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}</span>
                </button>
                {/* Hover-capable screens show delete on hover or focus; touch screens always show it. */}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground shrink-0 rounded-lg transition-opacity duration-150 focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:hover:text-red-700"
                  aria-label={`Supprimer « ${saved.title} »`}
                  onClick={() => {
                    setChats(deleteVisitorChat(saved.id));
                    if (saved.id === chatId) startNew();
                  }}
                >
                  <Trash2 aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground px-5 py-6 text-sm">Aucune conversation pour le moment.</p>
        );

  // Below lg the history stays in a drawer opened by the "Historique" button.
  const history = (
    <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
      <SheetContent side="left" className="w-full gap-0 p-0 sm:max-w-sm">
        <div className="border-b px-5 py-4 pr-12">
          <SheetTitle className="text-lg">Vos conversations</SheetTitle>
          <SheetDescription className="text-xs">Gardées uniquement dans ce navigateur.</SheetDescription>
        </div>
        {historyList}
      </SheetContent>
    </Sheet>
  );

  // lg+: the history is always visible as a left sidebar beside the chat.
  const withSidebar = (page: ReactNode) => (
    <div className="flex min-h-0 w-full flex-1">
      <aside
        aria-label="Vos conversations"
        className={cn("hidden shrink-0 flex-col overflow-hidden border-r border-black/[0.06] bg-linen/70 transition-[width] duration-200 ease-out motion-reduce:transition-none lg:flex", sidebarOpen ? "w-72" : "w-14")}
      >
        {sidebarOpen ? (
          <>
            <div className="flex items-start gap-1 py-4 pr-2 pl-5">
              <div className="min-w-0 flex-1">
                <h2 className="font-sans text-sm font-semibold whitespace-nowrap">Vos conversations</h2>
                <p className="text-muted-foreground text-xs">Gardées uniquement dans ce navigateur.</p>
              </div>
              <Button type="button" variant="outline" size="icon-sm" className="shrink-0 rounded-full" onClick={startNew} disabled={chat.sending} aria-label="Nouvelle conversation"><Plus aria-hidden /></Button>
              <Button type="button" variant="ghost" size="icon-sm" className="text-muted-foreground shrink-0 rounded-full" onClick={toggleSidebar} aria-label="Replier l’historique" aria-expanded="true"><PanelLeftClose aria-hidden /></Button>
            </div>
            <div className="min-w-72 flex-1 overflow-y-auto">{historyList}</div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-2 py-4">
            <Button type="button" variant="ghost" size="icon-sm" className="text-muted-foreground rounded-full" onClick={toggleSidebar} aria-label="Déplier l’historique" aria-expanded="false"><PanelLeftOpen aria-hidden /></Button>
            <Button type="button" variant="outline" size="icon-sm" className="rounded-full" onClick={startNew} disabled={chat.sending} aria-label="Nouvelle conversation"><Plus aria-hidden /></Button>
          </div>
        )}
      </aside>
      <div className="assistant-stage flex min-h-0 min-w-0 flex-1" data-state={dictation.listening ? "listening" : chat.error ? "error" : chat.sending ? (chat.live?.text ? "answering" : "thinking") : "idle"}>
        <StageGear />
        {page}
      </div>
    </div>
  );

  const submit = (text = draft) => {
    if (chat.sending || !text.trim()) return;
    dictation.cancel();
    setDraft("");
    follow();
    void chat.send(mention.expand(text));
    mention.reset();
    inputRef.current?.focus();
  };

  const vote = (message: { id: string; content: string }, value: AnswerFeedback) => {
    const next = feedback[message.id] === value ? null : value;
    setFeedback(saveFeedback(message.id, next));
    // Best-effort copy for the team; the vote stays in the browser even if this fails. Interrupted answers have no server id: not sent.
    if (/^[0-9a-f-]{36}$/i.test(message.id)) {
      void fetch("/api/eric/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({ messageId: message.id, vote: next, answer: message.content.slice(0, 8000), pathname: window.location.pathname }),
      }).catch(() => undefined);
    }
  };

  const answerActions = (message: { id: string; content: string }, isLast: boolean) => (
    <>
      {(["up", "down"] as const).map((value) => {
        const Icon = value === "up" ? ThumbsUp : ThumbsDown;
        const active = feedback[message.id] === value;
        return (
          <Button
            key={value}
            type="button"
            variant="ghost"
            size="icon-xs"
            className={cn("text-muted-foreground transition-transform duration-150 ease-out active:scale-[0.9] motion-reduce:transition-none", active && "text-brass-deep bg-brass/10")}
            aria-label={value === "up" ? "Réponse utile" : "Réponse peu utile"}
            aria-pressed={active}
            onClick={() => vote(message, value)}
          >
            <Icon className={cn(active && "fill-current")} aria-hidden />
          </Button>
        );
      })}
      {isLast && !chat.sending ? (
        <Button type="button" variant="ghost" size="xs" className="text-muted-foreground" onClick={() => { follow(); chat.regenerate(); }}>
          <RotateCcw aria-hidden /> {feedback[message.id] === "down" ? "Essayer une autre réponse" : "Régénérer"}
        </Button>
      ) : null}
    </>
  );

  const lastAnswer = lastMessage?.kind === "eric" && !chat.sending && !pendingQuestion ? followUps(lastMessage.content) : [];

  const brief = mergedEventBrief(chat.messages);
  const briefItems = [
    brief.type && { icon: PartyPopper, label: brief.type },
    brief.guests && { icon: Users, label: `${brief.guests} invités` },
    brief.date && { icon: CalendarDays, label: brief.date },
    brief.place && { icon: MapPin, label: brief.place },
    brief.venue && { icon: Building2, label: brief.venue },
    brief.schedule && { icon: Clock, label: brief.schedule },
    brief.mood && { icon: Sparkles, label: `Ambiance ${brief.mood}` },
    brief.moments && { icon: Music, label: brief.moments },
    brief.constraints && { icon: TriangleAlert, label: brief.constraints },
    brief.budget && { icon: Wallet, label: `Budget ${brief.budget}` },
  ].filter((item) => !!item);
  const cart = useCart();
  const checklist = eventChecklist(brief.type, cart.items.map((item) => item.name));
  // xl+: messages et saisie laissent la place aux colonnes (largeur + 1.5rem d'écart)
  // dès qu'une colonne est affichée, w-auto laisse la largeur suivre les marges (w-full + marge débordait de la page)
  // Le bouton événement et le panier partagent la colonne de droite (w-80).
  const hasAside = briefItems.length > 0 || cart.count > 0;
  const sideOffset = cn(hasAside && asideOpen && "xl:mr-[21.5rem] xl:w-auto");

  const composer = (
    <form
      onSubmit={(event) => { event.preventDefault(); submit(); }}
      className="focus-within:border-brass/60 focus-within:shadow-[0_0_0_4px_color-mix(in_srgb,var(--brass)_14%,transparent),0_18px_50px_-20px_rgba(0,0,0,0.3)] relative rounded-3xl border border-black/10 bg-white shadow-[0_18px_50px_-24px_rgba(0,0,0,0.28)] transition-[border-color,box-shadow] duration-200 ease-out motion-reduce:transition-none"
    >
      {mention.menu}
      <Textarea
        ref={inputRef}
        autoFocus
        {...mention.inputProps}
        value={draft}
        onChange={(event) => mention.onChange(event.target.value, event.target.selectionStart)}
        onKeyDown={(event) => {
          if (mention.onKeyDown(event)) return;
          if (event.key === "Escape" && chat.sending) {
            event.preventDefault();
            chat.stop();
            return;
          }
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            submit();
          }
        }}
        placeholder="Décrivez votre événement, ou tapez @ pour citer un produit…"
        aria-label={`Message à ${name}`}
        maxLength={4000}
        rows={2}
        className="max-h-48 min-h-16 resize-none border-0 bg-transparent px-5 pt-4 text-base shadow-none focus-visible:ring-0"
      />
      <div className="flex items-center gap-3 px-4 pb-3">
        {dictation.error ? (
          <p className="text-xs text-red-700" role="alert">{dictation.error}</p>
        ) : (
          <p className={cn("text-muted-foreground text-xs", !dictation.listening && "hidden sm:block")} aria-live="polite">
            {dictation.listening ? "Je vous écoute… touchez le micro pour terminer" : chat.sending ? "Échap pour arrêter la réponse" : "@ pour citer un produit · Entrée pour envoyer · Maj + Entrée pour aller à la ligne"}
          </p>
        )}
        {dictation.supported ? (
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className={cn("relative ml-auto rounded-full transition-[background-color,transform] duration-150 ease-out active:scale-[0.94] motion-reduce:transition-none", dictation.listening && "bg-red-50 text-red-600 [@media(hover:hover)]:hover:bg-red-100")}
            onClick={() => {
              if (dictation.listening) return dictation.stop();
              dictationBaseRef.current = draft.trim();
              dictation.start();
              inputRef.current?.focus();
            }}
            aria-label={dictation.listening ? "Terminer la dictée" : "Dicter un message"}
            aria-pressed={dictation.listening}
          >
            {dictation.listening ? <span aria-hidden className="absolute inset-0 rounded-full border-2 border-red-400 motion-safe:animate-ping" /> : null}
            <Mic aria-hidden />
          </Button>
        ) : null}
        {chat.sending ? (
          <Button type="button" size="icon" variant="outline" className={cn("rounded-full transition-transform duration-150 ease-out active:scale-[0.94] motion-reduce:transition-none", !dictation.supported && "ml-auto")} onClick={chat.stop} aria-label="Arrêter la réponse">
            <Square className="fill-current" aria-hidden />
          </Button>
        ) : (
          <Button type="submit" size="icon" className={cn("rounded-full shadow-sm transition-[transform,opacity] duration-150 ease-out active:scale-[0.94] motion-reduce:transition-none", !dictation.supported && "ml-auto")} disabled={!draft.trim()} aria-label="Envoyer">
            <ArrowUp aria-hidden />
          </Button>
        )}
      </div>
    </form>
  );

  const notice = (
    <p className="text-muted-foreground mt-3 text-center text-xs">
      {name} peut se tromper : vérifiez les informations importantes. Vos conversations restent dans ce navigateur. Pour un prix définitif, faites une{" "}
      <Link href="/demande-de-devis" className="hover:text-ink underline underline-offset-2">demande de devis</Link>.
    </p>
  );

  if (!started) {
    return withSidebar(
      <section data-app-page onClickCapture={trackQuoteClick} className="relative isolate mx-auto flex min-h-0 w-full min-w-0 max-w-12xl flex-1 flex-col overflow-y-auto overscroll-contain px-4 py-12 sm:px-6">
        {/* Decorative brass halo behind the greeting. */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[28rem] bg-[radial-gradient(ellipse_at_50%_30%,color-mix(in_srgb,var(--brass)_16%,transparent),transparent_65%)]" />
        {/* Faint dot grid fading out from the top. */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[34rem] bg-[radial-gradient(color-mix(in_srgb,var(--ink)_9%,transparent)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_50%_25%,black,transparent_70%)]" />
        <Button type="button" variant="ghost" size="sm" className="absolute top-4 left-2 rounded-full sm:left-4 lg:hidden" onClick={showHistory}><History aria-hidden /> Historique</Button>
        {history}
        {/* Auto margins centre the block without clipping its top when the screen is short. */}
        <div className="mx-auto mt-auto w-full max-w-3xl motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500 motion-safe:ease-out">
          {/* <span aria-hidden className="bg-ink text-brass font-heading relative mx-auto mb-5 grid size-14 place-items-center rounded-2xl text-2xl shadow-[0_14px_34px_-14px_rgba(0,0,0,0.55)] ring-1 ring-white/10">
            {name.charAt(0)}
            <span className="border-paper absolute -right-1 -bottom-1 size-3.5 rounded-full border-2 bg-emerald-500" />
          </span> */}
          <p className="border-brass/30 text-brass-deep mx-auto flex w-fit items-center gap-2 rounded-full border bg-white/70 px-3 py-1 text-xs font-medium backdrop-blur">
            <span className="relative flex size-2">
              <span className="bg-brass absolute inline-flex size-full rounded-full opacity-60 motion-safe:animate-ping" />
              <span className="bg-brass relative inline-flex size-2 rounded-full" />
            </span>
            {name} · Conseiller disponible
          </p>
          <h1 className="font-heading mt-5 text-center text-4xl tracking-tight text-balance sm:text-5xl">
            {/* <span className="size-9 shrink-0 sm:size-11 [&>svg]:size-full">{emblem}</span> */}
            {greeting}
          </h1>
          <p className="text-muted-foreground mx-auto mt-4 max-w-xl text-center text-pretty">Trouvez le matériel adapté à votre événement et vérifiez sa disponibilité.</p>
          {resume ? (
            <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-white/90 px-4 py-3 text-sm shadow-[0_10px_30px_-18px_rgba(0,0,0,0.3)] ring-1 ring-black/[0.06] motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300">
              <span className="bg-brass/10 text-brass-deep grid size-8 shrink-0 place-items-center rounded-xl"><History className="size-4" aria-hidden /></span>
              <p className="min-w-0 flex-1">
                Bon retour ! On reprend{" "}
                {briefPhrase(mergedEventBrief(resume.messages)) ?? <>« {resume.title} »</>} ?
              </p>
              <Button type="button" size="sm" className="rounded-full" onClick={() => { setChatId(resume.id); restore(resume.messages); setResume(null); follow(); }}>Reprendre</Button>
              <Button type="button" variant="ghost" size="sm" className="text-muted-foreground rounded-full" onClick={() => setResume(null)}>Non merci</Button>
            </div>
          ) : null}
          <div className={resume ? "mt-4" : "mt-8"}>{composer}</div>
        </div>
        {suggestions.length ? <ul className="mx-auto mt-5 grid w-full max-w-3xl gap-2 sm:grid-cols-2" aria-label="Suggestions">
          {suggestions.map((suggestion, index) => (
            <li
              key={suggestion.label}
              className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 motion-safe:[animation-fill-mode:both] motion-safe:duration-300 motion-safe:ease-out sm:odd:last:col-span-2"
              style={{ animationDelay: `${200 + index * 50}ms` }}
            >
              <button
                type="button"
                onClick={() => submit(suggestion.prompt)}
                className="focus-visible:ring-brass text-ink/80 group flex h-full w-full items-center gap-3 rounded-2xl bg-white/75 px-3.5 py-3 text-left text-sm ring-1 ring-black/[0.06] backdrop-blur transition-[background-color,box-shadow,color,transform] duration-150 ease-out active:scale-[0.98] focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none [@media(hover:hover)]:hover:bg-white [@media(hover:hover)]:hover:text-ink [@media(hover:hover)]:hover:shadow-[0_10px_28px_-18px_rgba(0,0,0,0.35)] [@media(hover:hover)]:hover:ring-brass/40"
              >
                <span className="bg-brass/10 text-brass-deep grid size-8 shrink-0 place-items-center rounded-xl"><Sparkles className="size-4" aria-hidden /></span>
                <span className="min-w-0 flex-1 leading-snug">{suggestion.label}</span>
                <ArrowUpRight className="text-brass size-4 shrink-0 opacity-0 transition-[opacity,transform] duration-150 ease-out group-focus-visible:opacity-100 motion-reduce:transition-none [@media(hover:hover)]:group-hover:translate-x-0.5 [@media(hover:hover)]:group-hover:-translate-y-0.5 [@media(hover:hover)]:group-hover:opacity-100" aria-hidden />
              </button>
            </li>
          ))}
        </ul> : null}
        {chat.error ? <p className="mt-4 text-center text-sm text-red-700" role="alert">{chat.error}</p> : null}
        <div className="mx-auto mb-auto max-w-3xl">{notice}</div>
      </section>
    );
  }

  return withSidebar(
    <section data-app-page onClickCapture={trackQuoteClick} className="relative mx-auto flex min-h-0 w-full min-w-0 max-w-12xl flex-1 flex-col px-4 sm:px-6">
      <div className="flex shrink-0 items-center gap-3 border-b border-black/5 py-3">
        {/* <span className="size-7 shrink-0 [&>svg]:size-full">{emblem}</span> */}
        {/* <span aria-hidden className="bg-ink text-brass relative grid size-9 shrink-0 place-items-center rounded-full font-heading text-base">
          {name.charAt(0)}
          <span className={cn("absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-white", chat.sending ? "bg-brass motion-safe:animate-pulse" : "bg-emerald-500")} />
        </span> */}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg leading-tight">{name}</h1>
          <p className="text-muted-foreground text-xs" aria-live="polite">{chat.sending ? "Rédige une réponse…" : "Assistant · en ligne"}</p>
        </div>
        <Button type="button" variant="ghost" size="sm" className="rounded-full lg:hidden" onClick={showHistory}><History aria-hidden /> <span className="hidden sm:inline">Historique</span></Button>
        <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={startNew} disabled={chat.sending}><Plus aria-hidden /> <span className="hidden sm:inline">Nouvelle conversation</span></Button>
        {hasAside ? (
          <Button type="button" variant="ghost" size="icon-sm" className="text-muted-foreground hidden rounded-full xl:inline-flex" onClick={toggleAside} aria-label={asideOpen ? "Masquer le panneau de droite" : "Afficher le panneau de droite"} aria-expanded={asideOpen}>
            {asideOpen ? <PanelRightClose aria-hidden /> : <PanelRightOpen aria-hidden />}
          </Button>
        ) : null}
        {history}
      </div>

      {/* xl+: colonne de droite, de sous l'en-tête jusqu'en bas (le champ de saisie lui laisse la place) ;
          sous xl, le panier reste accessible par l'icône de l'en-tête */}
      {hasAside && asideOpen ? (
        <div className="absolute top-[5.35rem] right-4 bottom-4 z-10 hidden w-80 flex-col gap-3 sm:right-6 xl:flex">
        {briefItems.length ? (
          <button
            type="button"
            onClick={() => setEventOpen(true)}
            className="focus-visible:ring-brass flex w-full shrink-0 items-center gap-3 rounded-3xl bg-white px-3 py-3 text-left shadow-[0_24px_60px_-34px_rgba(0,0,0,0.4)] ring-1 ring-black/[0.06] transition-[box-shadow,transform] duration-150 ease-out active:scale-[0.98] focus-visible:ring-2 focus-visible:outline-none motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-right-1 motion-safe:duration-300 motion-reduce:transition-none [@media(hover:hover)]:hover:ring-brass/40"
          >
            <span className="bg-ink text-brass grid size-9 shrink-0 place-items-center rounded-xl"><PartyPopper className="size-4" aria-hidden /></span>
            <span className="min-w-0 flex-1">
              <span className="text-brass-deep block text-[0.65rem] font-semibold tracking-[0.16em] uppercase">Votre événement</span>
              <span className="text-ink block truncate text-sm font-medium">{brief.type ?? "Votre projet"}</span>
            </span>
            {checklist.length ? <span className="text-muted-foreground shrink-0 text-xs tabular-nums">{checklist.filter((station) => station.covered).length}/{checklist.length}</span> : null}
            <ArrowUp className="text-brass size-4 shrink-0" aria-hidden />
          </button>
        ) : null}
        {cart.count ? (
          <aside aria-label="Votre panier" className="flex min-h-0 flex-col overflow-hidden rounded-3xl bg-white shadow-[0_24px_60px_-34px_rgba(0,0,0,0.4)] ring-1 ring-black/[0.06] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-right-1 motion-safe:duration-300">
            <header className="flex shrink-0 items-center justify-between gap-2 px-4 pt-4 pb-2">
              <p className="text-ink flex items-center gap-2.5 text-sm font-semibold">
                <span className="bg-ink text-brass grid size-8 place-items-center rounded-xl"><ShoppingBag className="size-4" aria-hidden /></span>
                Votre panier
              </p>
              <span className="bg-linen text-ink/70 rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums">{cart.count} article{cart.count > 1 ? "s" : ""}</span>
            </header>
            {/* Au moins un article reste visible sur les écrans bas */}
            <ul className="min-h-18 flex-1 space-y-1 overflow-y-auto overscroll-contain px-2 py-1 [scrollbar-width:thin]">
              {cart.items.map((item) => (
                <li key={item.productId} className="flex items-center gap-3 rounded-2xl px-2 py-2 transition-colors duration-150 motion-reduce:transition-none [@media(hover:hover)]:hover:bg-linen/60">
                  <span className="bg-linen relative size-12 shrink-0 overflow-hidden rounded-xl ring-1 ring-black/[0.05]">
                    {item.imageUrl ? (
                      <Image src={item.imageUrl} alt="" fill sizes="48px" className="object-cover" />
                    ) : (
                      <ImageOff className="text-sand absolute inset-0 m-auto size-4" aria-hidden />
                    )}
                    {item.quantity > 1 ? <span className="bg-ink text-paper absolute right-0.5 bottom-0.5 rounded-full px-1.5 text-[0.65rem] leading-4 font-medium tabular-nums">×{item.quantity}</span> : null}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-ink line-clamp-2 text-sm leading-snug" title={item.name}>{item.name}</p>
                    <p className="text-muted-foreground mt-0.5 text-xs tabular-nums">Quantité : {item.quantity}</p>
                  </div>
                  <span className="text-ink shrink-0 text-sm font-medium whitespace-nowrap tabular-nums">{formatEuros(cart.itemTotalCents(item))}</span>
                </li>
              ))}
            </ul>
            <div className="m-2 mt-1 shrink-0 rounded-2xl bg-linen/70 p-3">
              <p className="flex items-baseline justify-between gap-3">
                <span className="text-muted-foreground text-xs">{cart.estimateCents !== null ? `Estimation · ${cart.days} j` : "Total par jour"}</span>
                <span className="font-heading text-ink text-xl leading-tight tabular-nums">{formatEuros(cart.estimateCents ?? cart.dailyTotalCents)}</span>
              </p>
              <Button asChild size="sm" className="mt-2.5 w-full rounded-full transition-transform duration-150 ease-out active:scale-[0.98] motion-reduce:transition-none"><Link href="/panier">Voir le panier <ArrowUpRight aria-hidden /></Link></Button>
            </div>
          </aside>
        ) : null}
        </div>
      ) : null}

      <div className="relative flex min-h-0 flex-1 flex-col">
        {briefItems.length ? (
          <Sheet open={eventOpen} onOpenChange={setEventOpen}>
            <SheetContent side="bottom" className="mx-auto max-h-[85dvh] w-full max-w-md gap-0 overflow-hidden rounded-t-2xl border-x border-black/10 p-0 [&>[data-slot=sheet-close]]:text-paper [&>[data-slot=sheet-close]]:hover:bg-white/10">
            <header className="bg-ink text-paper relative shrink-0 overflow-hidden px-4 pt-3.5 pb-4">
              <span aria-hidden className="bg-brass/25 pointer-events-none absolute -top-10 -right-8 size-28 rounded-full blur-2xl" />
              <p className="text-brass text-[0.65rem] font-semibold tracking-[0.16em] uppercase">Votre événement</p>
              <SheetTitle className="text-paper mt-1 text-xl leading-tight font-normal">{brief.type ?? "Votre projet"}</SheetTitle>
              <SheetDescription className="sr-only">Récapitulatif de votre événement et postes à prévoir.</SheetDescription>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {briefItems.some(({ label }) => label !== brief.type) ? (
                <ul className="space-y-2.5 border-b border-black/5 px-4 py-3.5">
                  {briefItems.filter(({ label }) => label !== brief.type).map(({ icon: Icon, label }) => (
                    <li key={label} className="text-ink flex items-center gap-2.5 text-sm">
                      <span className="bg-brass/10 text-brass-deep grid size-7 shrink-0 place-items-center rounded-lg"><Icon className="size-3.5" aria-hidden /></span>
                      <span className="min-w-0 leading-snug first-letter:uppercase">{label}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {checklist.length ? (
                <div className="px-4 py-3.5">
                  <p className="flex items-baseline justify-between text-xs">
                    <span className="text-ink font-semibold">À prévoir</span>
                    <span className="text-muted-foreground tabular-nums">{checklist.filter((station) => station.covered).length}/{checklist.length} prêts</span>
                  </p>
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-black/5" aria-hidden>
                    <div className="bg-brass h-full origin-left rounded-full transition-transform duration-300 ease-out motion-reduce:transition-none" style={{ transform: `scaleX(${checklist.filter((station) => station.covered).length / checklist.length})` }} />
                  </div>
                  <ul className="mt-3 space-y-0.5" aria-label="Postes de votre événement">
                    {checklist.map((station) => (
                      <li key={station.label}>
                        {station.covered ? (
                          <span className="text-muted-foreground flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-sm">
                            <span className="grid size-5 shrink-0 place-items-center rounded-full bg-emerald-500 text-white"><Check className="size-3" aria-hidden /></span>
                            {station.label}<span className="sr-only"> : dans votre panier</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={chat.sending}
                            onClick={() => { setEventOpen(false); submit(station.ask); }}
                            className="group/station focus-visible:ring-brass text-ink flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-left text-sm transition-[background-color,transform] duration-150 ease-out active:scale-[0.98] focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50 motion-reduce:transition-none [@media(hover:hover)]:hover:bg-linen"
                          >
                            <span className="border-brass/50 text-brass grid size-5 shrink-0 place-items-center rounded-full border border-dashed"><Plus className="size-3" aria-hidden /></span>
                            <span className="flex-1">{station.label}</span>
                            <span className="text-brass-deep text-xs opacity-0 transition-opacity duration-150 group-focus-visible/station:opacity-100 [@media(hover:hover)]:group-hover/station:opacity-100" aria-hidden>Conseil</span>
                            <span className="sr-only"> : demander conseil</span>
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
            <div className="shrink-0 border-t border-black/5 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <Button asChild size="sm" className="w-full rounded-full"><Link href="/demande-de-devis">Demander un devis <ArrowUpRight aria-hidden /></Link></Button>
            </div>
            </SheetContent>
          </Sheet>
        ) : null}
        {/* Sous xl : bande compacte au-dessus des messages. */}
        {briefItems.length ? (
          <section aria-label="Votre événement" className="mx-auto mt-3 flex w-full max-w-3xl shrink-0 flex-wrap items-center gap-1.5 rounded-2xl border border-brass/25 bg-brass/5 px-3 py-2 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300 xl:hidden">
            <span className="text-brass-deep mr-1 text-xs font-medium">Votre événement</span>
            {briefItems.map(({ icon: Icon, label }) => (
              <span key={label} title={label} className="text-ink flex max-w-full items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs shadow-xs">
                <Icon className="text-brass size-3.5 shrink-0" aria-hidden /> <span className="truncate">{label}</span>
              </span>
            ))}
            {checklist.length ? (
              <div className="flex w-full flex-wrap items-center gap-1.5">
                <span className="text-brass-deep text-xs font-medium">À prévoir</span>
                <ul className="flex flex-wrap gap-1.5" aria-label="Postes de votre événement">
                  {checklist.map((station) => (
                    <li key={station.label}>
                      {station.covered ? (
                        <span className="flex items-center gap-1 rounded-full px-2 py-0.5 text-xs text-emerald-700">
                          <Check className="size-3.5" aria-hidden /> {station.label}<span className="sr-only"> : dans votre panier</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={chat.sending}
                          onClick={() => submit(station.ask)}
                          className="focus-visible:ring-brass text-ink flex items-center gap-1 rounded-full border border-dashed border-brass/40 px-2 py-0.5 text-xs transition-[background-color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50 motion-reduce:transition-none [@media(hover:hover)]:hover:bg-white"
                        >
                          <Plus className="text-brass size-3.5" aria-hidden /> {station.label}<span className="sr-only"> : demander conseil</span>
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <Link href="/demande-de-devis" className="text-brass-deep focus-visible:ring-brass ml-auto flex items-center gap-0.5 rounded-full px-1.5 text-xs font-medium underline-offset-2 focus-visible:ring-2 focus-visible:outline-none [@media(hover:hover)]:hover:underline">
              Demander un devis <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          </section>
        ) : null}

        <div
          className={cn("mx-auto min-h-0 w-full max-w-12xl flex-1 overflow-x-hidden overflow-y-auto overscroll-contain py-8 [scrollbar-width:thin]", sideOffset, hasAside && asideOpen && "xl:max-w-[calc(100%-21.5rem)]")}
          onScroll={(event) => {
            const element = event.currentTarget;
            const bottom = element.scrollHeight - element.scrollTop - element.clientHeight < 80;
            atBottomRef.current = bottom;
            if (bottom !== atBottom) setAtBottom(bottom);
          }}
        >
          {/* Reading column: the scroll area stays full width, the text keeps a comfortable line length. */}
          <div className="mx-auto w-full max-w-3xl">
          <EricMessageList chat messages={chat.messages} name={name} actions={answerActions} cart onEdit={chat.sending ? undefined : (text) => { setDraft(mention.load(text)); inputRef.current?.focus(); }} />
          {lastAnswer.length ? (
            <ul className="mt-4 flex flex-wrap gap-2 pl-10" aria-label="Pour continuer">
              {lastAnswer.map((prompt, index) => (
                <li
                  key={prompt}
                  className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-300 motion-safe:ease-out motion-safe:[animation-fill-mode:both]"
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  <button
                    type="button"
                    onClick={() => submit(prompt)}
                    className="focus-visible:ring-brass text-ink/80 flex min-h-9 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/80 px-3.5 py-1.5 text-left text-sm backdrop-blur transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none [@media(hover:hover)]:hover:border-brass/40 [@media(hover:hover)]:hover:bg-white [@media(hover:hover)]:hover:text-ink"
                  >
                    <CornerDownRight className="text-brass size-3.5 shrink-0" aria-hidden />
                    {prompt}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {chat.live ? (
            <div className="mt-6 flex gap-3" aria-live="polite">
              <span aria-hidden className="bg-ink text-brass font-heading relative mt-0.5 grid size-7 shrink-0 place-items-center rounded-full text-sm">
                {name.charAt(0)}
                <span className="border-brass/60 absolute inset-0 rounded-full border motion-safe:animate-ping" />
              </span>
              <div className="min-w-0 flex-1 space-y-2">
                {chat.live.tools.map((label, index) => (
                  <p key={index} className="text-muted-foreground flex w-fit items-center gap-2 rounded-full bg-white/80 px-3 py-1 text-xs ring-1 ring-black/[0.06] motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200"><Wrench className="text-brass size-3.5" aria-hidden /> {label}</p>
                ))}
                {chat.live.text ? (
                  <div className="text-[0.94rem] leading-relaxed break-words"><EricMarkdown text={chat.live.text} /></div>
                ) : (
                  <p className="text-muted-foreground flex w-fit items-center gap-2 py-1 text-sm">
                    <span className="flex gap-1" aria-hidden>
                      {[0, 150, 300].map((delay) => (
                        <span key={delay} className="bg-brass size-1.5 rounded-full motion-safe:animate-bounce" style={{ animationDelay: `${delay}ms` }} />
                      ))}
                    </span>
                    {name} réfléchit…
                  </p>
                )}
              </div>
            </div>
          ) : null}
          {chat.error ? <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-200" role="alert">{chat.error}</p> : null}
          </div>
          <div ref={endRef} />
        </div>
      </div>

      <div className={cn("relative mx-auto w-full max-w-3xl shrink-0 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]", sideOffset)}>
        {atBottom ? null : (
          <Button
            type="button"
            size="icon-sm"
            variant="outline"
            className="absolute -top-11 left-1/2 z-10 -translate-x-1/2 rounded-full bg-white shadow-md motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:duration-150"
            onClick={scrollToEnd}
            aria-label="Aller au dernier message"
          >
            <ArrowDown aria-hidden />
          </Button>
        )}
        {pendingQuestion ? <EricQuestionCard key={lastMessage!.id} question={pendingQuestion} disabled={chat.sending} onAnswer={submit} /> : null}
        {composer}
        {notice}
      </div>
    </section>
  );
}
