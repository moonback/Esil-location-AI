"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUp, History, Loader2, Plus, Trash2, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { deleteVisitorChat, readVisitorChats, saveVisitorChat, type VisitorChat } from "@/components/eric/visitor-chats";
import { cn } from "@/lib/utils";
import { EricMarkdown } from "@/components/eric/eric-markdown";
import { EricMessageList } from "@/components/eric/eric-message-list";
import { EricQuestionCard } from "@/components/eric/eric-question-card";
import { ERIC_QUESTION_TOOL, ericQuestionSchema } from "@/lib/eric/config";
import { useEricChat } from "@/components/eric/use-eric-chat";
import { useProductMention } from "@/components/eric/use-product-mention";

/** Visitors' written chat with the assistant: catalogue help only, nothing stored, no voice and no actions. */
// The emblem comes from the server page: logo.tsx imports server-only settings.
export function PublicAssistant({ name, emblem, greeting, suggestions }: { name: string; emblem: ReactNode; greeting: string; suggestions: string[] }) {
  const chat = useEricChat(true);
  const { restore } = chat;
  const [draft, setDraft] = useState("");
  const [chatId, setChatId] = useState(() => crypto.randomUUID());
  const [historyOpen, setHistoryOpen] = useState(false);
  const [chats, setChats] = useState<VisitorChat[]>([]);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const mention = useProductMention(draft, setDraft, inputRef);
  const started = chat.messages.length > 0 || chat.live !== null;
  // Only the last message can hold an open question; re-validated since saved chats come from localStorage.
  const lastMessage = chat.messages.at(-1);
  const pendingQuestion = !chat.sending && lastMessage?.kind === "eric" && lastMessage.tool_name === ERIC_QUESTION_TOOL.name
    ? ericQuestionSchema.safeParse(lastMessage.tool_args).data ?? null
    : null;

  useEffect(() => {
    if (started) endRef.current?.scrollIntoView({ block: "end" });
  }, [started, chat.messages, chat.live]);

  // Coming back (e.g. from a product page) within 30 minutes resumes the last conversation.
  useEffect(() => {
    const latest = readVisitorChats()[0];
    if (!latest || Date.now() - Date.parse(latest.updatedAt) > 30 * 60_000) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after mount.
    setChatId(latest.id);
    restore(latest.messages);
  }, [restore]);

  // Saved once each answer is complete (not on every streamed chunk).
  useEffect(() => {
    if (!chat.sending && chat.messages.length) saveVisitorChat(chatId, chat.messages);
  }, [chat.sending, chat.messages, chatId]);

  const startNew = () => {
    chat.newChat();
    setChatId(crypto.randomUUID());
    setDraft("");
    mention.reset();
    inputRef.current?.focus();
  };

  const showHistory = () => {
    setChats(readVisitorChats());
    setHistoryOpen(true);
  };

  const history = (
    <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
      <SheetContent side="left" className="w-full gap-0 p-0 sm:max-w-sm">
        <div className="border-b px-5 py-4 pr-12">
          <SheetTitle className="text-lg">Vos conversations</SheetTitle>
          <SheetDescription className="text-xs">Gardées uniquement dans ce navigateur.</SheetDescription>
        </div>
        {chats.length ? (
          <ul className="flex-1 divide-y overflow-y-auto">
            {chats.map((saved) => (
              <li key={saved.id} className={cn("group flex items-center gap-1 pr-2", saved.id === chatId && "bg-muted/60")}>
                <button
                  type="button"
                  className="focus-visible:ring-brass min-w-0 flex-1 px-5 py-3 text-left focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
                  onClick={() => { setChatId(saved.id); restore(saved.messages); setHistoryOpen(false); }}
                  aria-current={saved.id === chatId ? "true" : undefined}
                >
                  <span className="block truncate text-sm font-medium">{saved.title}</span>
                  <span className="text-muted-foreground block text-xs">{new Date(saved.updatedAt).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}</span>
                </button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground shrink-0"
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
        )}
      </SheetContent>
    </Sheet>
  );

  const submit = (text = draft) => {
    if (chat.sending || !text.trim()) return;
    setDraft("");
    void chat.send(mention.expand(text));
    mention.reset();
    inputRef.current?.focus();
  };

  const composer = (
    <form
      onSubmit={(event) => { event.preventDefault(); submit(); }}
      className="focus-within:border-brass/60 relative rounded-2xl border bg-white shadow-[0_10px_40px_-18px_rgba(0,0,0,0.25)] transition-[border-color] duration-150 motion-reduce:transition-none"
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
        <p className="text-muted-foreground hidden text-xs sm:block">@ pour citer un produit · Entrée pour envoyer · Maj + Entrée pour aller à la ligne</p>
        <Button type="submit" size="icon" className="ml-auto rounded-full" disabled={chat.sending || !draft.trim()} aria-label="Envoyer">
          {chat.sending ? <Loader2 className="animate-spin" aria-hidden /> : <ArrowUp aria-hidden />}
        </Button>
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
    return (
      <section data-app-page className="relative mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col overflow-y-auto overscroll-contain px-4 py-12 sm:px-6">
        <Button type="button" variant="ghost" size="sm" className="absolute top-4 left-2 sm:left-4" onClick={showHistory}><History aria-hidden /> Historique</Button>
        {history}
        {/* Auto margins centre the block without clipping its top when the screen is short. */}
        <h1 className="mt-auto flex items-center justify-center gap-3 text-center text-3xl tracking-tight sm:text-4xl">
          {/* <span className="size-9 shrink-0 sm:size-11 [&>svg]:size-full">{emblem}</span> */}
          {greeting}
        </h1>
        <p className="text-muted-foreground mt-3 text-center">Je suis {name}, je vous aide à trouver le bon matériel et à vérifier sa disponibilité.</p>
        <div className="mt-8">{composer}</div>
        <ul className="mt-4 flex flex-wrap justify-center gap-2" aria-label="Suggestions">
          {suggestions.map((suggestion) => (
            <li key={suggestion}>
              <button
                type="button"
                onClick={() => submit(suggestion)}
                className="focus-visible:ring-brass text-muted-foreground rounded-full border bg-white px-3.5 py-1.5 text-sm transition-[background-color,color,transform] duration-150 active:scale-[0.97] focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none [@media(hover:hover)]:hover:text-ink [@media(hover:hover)]:hover:bg-muted"
              >
                {suggestion}
              </button>
            </li>
          ))}
        </ul>
        {chat.error ? <p className="mt-4 text-center text-sm text-red-700" role="alert">{chat.error}</p> : null}
        <div className="mb-auto">{notice}</div>
      </section>
    );
  }

  return (
    <section data-app-page className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col px-4 sm:px-6">
      <div className="flex shrink-0 items-center gap-3 border-b py-3">
        {/* <span className="size-7 shrink-0 [&>svg]:size-full">{emblem}</span> */}
        <h1 className="flex-1 text-lg">{name} <span className="text-muted-foreground font-sans text-sm">· Assistant</span></h1>
        <Button type="button" variant="ghost" size="sm" onClick={showHistory}><History aria-hidden /> <span className="hidden sm:inline">Historique</span></Button>
        <Button type="button" variant="ghost" size="sm" onClick={startNew} disabled={chat.sending}><Plus aria-hidden /> <span className="hidden sm:inline">Nouvelle conversation</span></Button>
        {history}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-6">
        <EricMessageList messages={chat.messages} name={name} onEdit={chat.sending ? undefined : (text) => { setDraft(mention.load(text)); inputRef.current?.focus(); }} />
        {chat.live ? (
          <div className="mt-2 space-y-2" aria-live="polite">
            {chat.live.tools.map((label, index) => (
              <p key={index} className="text-muted-foreground flex items-center gap-2 rounded-lg border border-dashed px-3 py-1.5 text-xs"><Wrench className="text-brass size-3.5" aria-hidden /> {label}</p>
            ))}
            {chat.live.text ? (
              <div className="bg-muted/60 mr-6 rounded-lg px-3 py-2 text-sm leading-5 break-words"><EricMarkdown text={chat.live.text} /></div>
            ) : (
              <p className="text-muted-foreground flex items-center gap-1.5 text-xs"><Loader2 className="size-3 animate-spin" aria-hidden /> {name} réfléchit…</p>
            )}
          </div>
        ) : null}
        {chat.error ? <p className="mt-3 text-sm text-red-700" role="alert">{chat.error}</p> : null}
        <div ref={endRef} />
      </div>

      <div className="shrink-0 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
        {pendingQuestion ? <EricQuestionCard key={lastMessage!.id} question={pendingQuestion} disabled={chat.sending} onAnswer={submit} /> : null}
        {composer}
        {notice}
      </div>
    </section>
  );
}
