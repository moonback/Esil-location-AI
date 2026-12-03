"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUp, Loader2, Maximize2, Plus, Wrench, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { EricMarkdown } from "@/components/eric/eric-markdown";
import { EricMessageList } from "@/components/eric/eric-message-list";
import { EricQuestionCard } from "@/components/eric/eric-question-card";
import { trackQuoteClick, useTrackCartAdds } from "@/components/eric/assistant-tracking";
import { useEricChat } from "@/components/eric/use-eric-chat";
import { useProductMention } from "@/components/eric/use-product-mention";
import { readVisitorChats, saveVisitorChat } from "@/components/eric/visitor-chats";
import { ERIC_QUESTION_TOOL, ericQuestionSchema } from "@/lib/eric/config";

/** Fired by AskAssistantButton (product pages) to open the panel with that product already mentioned. */
export const ASK_PRODUCT_EVENT = "eric:ask-product";
export type AskProductDetail = { name: string; href: string };

/** Visitors' floating chat, opened from a product page. Same conversations as /assistant (kept in this browser only). */
export function VisitorChatPanel({ name }: { name: string }) {
  const pathname = usePathname();
  const chat = useEricChat(true);
  // Same conversation as /assistant (shared in this tab), so an answer started there is shown here.
  const { restore, chatId, setChatId } = chat;
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const mention = useProductMention(draft, setDraft, inputRef);
  const { load } = mention;

  const lastMessage = chat.messages.at(-1);
  const pendingQuestion = !chat.sending && lastMessage?.kind === "eric" && lastMessage.tool_name === ERIC_QUESTION_TOOL.name
    ? ericQuestionSchema.safeParse(lastMessage.tool_args).data ?? null
    : null;

  // First opening resumes the latest conversation if it is recent, as /assistant does.
  const resume = useCallback(() => {
    if (chatId) return;
    const latest = readVisitorChats()[0];
    if (latest && Date.now() - Date.parse(latest.updatedAt) < 30 * 60_000) {
      setChatId(latest.id);
      restore(latest.messages);
    } else setChatId(crypto.randomUUID());
  }, [chatId, restore, setChatId]);

  useEffect(() => {
    const onAsk = (event: Event) => {
      // Without detail (CMS "assistant" block): just open. preventDefault tells the caller the panel handled it.
      event.preventDefault();
      const detail = (event as CustomEvent<AskProductDetail | null>).detail;
      resume();
      if (detail) setDraft(load(`@[${detail.name}](${detail.href}) `));
      setOpen(true);
      // After the panel has rendered: caret after the mention, so the visitor just types the question.
      requestAnimationFrame(() => {
        const input = inputRef.current;
        input?.focus();
        input?.setSelectionRange(input.value.length, input.value.length);
      });
    };
    window.addEventListener(ASK_PRODUCT_EVENT, onAsk);
    return () => window.removeEventListener(ASK_PRODUCT_EVENT, onAsk);
  }, [resume, load]);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ block: "end" });
  }, [open, chat.messages, chat.live]);

  useEffect(() => {
    if (chatId && !chat.sending && chat.messages.length) saveVisitorChat(chatId, chat.messages);
  }, [chat.sending, chat.messages, chatId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("[data-slot=dialog-content], [data-slot=sheet-content]")) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Counted only while the panel is open (an add made on the product page behind it counts too).
  useTrackCartAdds(open && pathname !== "/assistant");

  // The full page has its own chat; the panel stays closed there.
  if (!open || pathname === "/assistant") return null;

  const submit = (text = draft) => {
    if (chat.sending || !text.trim()) return;
    setDraft("");
    void chat.send(mention.expand(text));
    mention.reset();
    inputRef.current?.focus();
  };

  const startNew = () => {
    chat.newChat();
    setChatId(crypto.randomUUID());
    setDraft("");
    mention.reset();
    inputRef.current?.focus();
  };

  return (
    <section
      role="dialog"
      onClickCapture={trackQuoteClick}
      aria-label={`Discussion avec ${name}`}
      className="fixed inset-0 z-40 flex origin-bottom-right flex-col bg-white transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:translate-y-2 starting:scale-[0.98] starting:opacity-0 motion-reduce:transition-[opacity] motion-reduce:starting:translate-y-0 motion-reduce:starting:scale-100 sm:inset-auto sm:right-4 sm:bottom-4 sm:h-[min(640px,calc(100dvh-6rem))] sm:w-[400px] sm:rounded-2xl sm:border sm:shadow-[0_20px_60px_-20px_rgba(0,0,0,0.35)]"
    >
      <header className="flex shrink-0 items-center gap-1 border-b py-2 pr-2 pl-4 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <h2 className="flex-1 truncate text-base">{name} <span className="text-muted-foreground font-sans text-xs">· Assistant</span></h2>
        <Button type="button" variant="ghost" size="icon-sm" onClick={startNew} disabled={chat.sending} aria-label="Nouvelle conversation"><Plus aria-hidden /></Button>
        <Button asChild variant="ghost" size="icon-sm"><Link href="/assistant" aria-label="Ouvrir en plein écran" onClick={() => setOpen(false)}><Maximize2 aria-hidden /></Link></Button>
        <Button type="button" variant="ghost" size="icon-sm" onClick={() => setOpen(false)} aria-label="Fermer"><X aria-hidden /></Button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4">
        {chat.messages.length || chat.live ? (
          <EricMessageList messages={chat.messages} name={name} />
        ) : (
          <p className="text-muted-foreground px-1 text-sm">Posez votre question sur ce produit : utilisation, caractéristiques, disponibilité…</p>
        )}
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

      <div className="shrink-0 px-3 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {pendingQuestion ? <EricQuestionCard key={lastMessage!.id} question={pendingQuestion} disabled={chat.sending} onAnswer={submit} /> : null}
        <form
          onSubmit={(event) => { event.preventDefault(); submit(); }}
          className="focus-within:border-brass/60 relative flex items-end gap-2 rounded-2xl border bg-white p-2 transition-[border-color] duration-150 motion-reduce:transition-none"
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
                submit();
              }
            }}
            placeholder="Votre question…"
            aria-label={`Message à ${name}`}
            maxLength={4000}
            rows={1}
            className="max-h-32 min-h-10 resize-none border-0 bg-transparent px-2 py-2 text-base shadow-none focus-visible:ring-0"
          />
          <Button type="submit" size="icon" className="shrink-0 rounded-full" disabled={chat.sending || !draft.trim()} aria-label="Envoyer">
            {chat.sending ? <Loader2 className="animate-spin" aria-hidden /> : <ArrowUp aria-hidden />}
          </Button>
        </form>
        <p className="text-muted-foreground mt-2 text-center text-[11px]">{name} peut se tromper. Prix définitif sur <Link href="/demande-de-devis" className="hover:text-ink underline underline-offset-2">demande de devis</Link>.</p>
      </div>
    </section>
  );
}
