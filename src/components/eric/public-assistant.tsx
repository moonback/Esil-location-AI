"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUp, Loader2, Plus, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { EricMarkdown } from "@/components/eric/eric-markdown";
import { EricMessageList } from "@/components/eric/eric-message-list";
import { useEricChat } from "@/components/eric/use-eric-chat";
import { useProductMention } from "@/components/eric/use-product-mention";

/** Visitors' written chat with the assistant: catalogue help only, nothing stored, no voice and no actions. */
// The emblem comes from the server page: logo.tsx imports server-only settings.
export function PublicAssistant({ name, emblem, greeting, suggestions }: { name: string; emblem: ReactNode; greeting: string; suggestions: string[] }) {
  const chat = useEricChat(true);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const started = chat.messages.length > 0 || chat.live !== null;

  useEffect(() => {
    if (started) endRef.current?.scrollIntoView({ block: "end" });
  }, [started, chat.messages, chat.live]);

  const mention = useProductMention(draft, setDraft, inputRef);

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
      {name} peut se tromper : vérifiez les informations importantes. Les conversations ne sont pas enregistrées. Pour un prix définitif, faites une{" "}
      <Link href="/demande-de-devis" className="hover:text-ink underline underline-offset-2">demande de devis</Link>.
    </p>
  );

  if (!started) {
    return (
      <section className="mx-auto flex min-h-[calc(100dvh-4.5rem)] max-w-3xl flex-col justify-center px-4 py-12 sm:px-6">
        <h1 className="flex items-center justify-center gap-3 text-center text-3xl tracking-tight sm:text-4xl">
          <span className="size-9 shrink-0 sm:size-11 [&>svg]:size-full">{emblem}</span>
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
        {notice}
      </section>
    );
  }

  return (
    <section className="mx-auto flex min-h-[calc(100dvh-4.5rem)] max-w-3xl flex-col px-4 sm:px-6">
      <div className="flex items-center gap-3 border-b py-3">
        <span className="size-7 shrink-0 [&>svg]:size-full">{emblem}</span>
        <h1 className="flex-1 text-lg">{name} <span className="text-muted-foreground font-sans text-sm">· Assistant</span></h1>
        <Button type="button" variant="ghost" size="sm" onClick={() => { chat.newChat(); setDraft(""); }} disabled={chat.sending}><Plus aria-hidden /> Nouvelle conversation</Button>
      </div>

      <div className="flex-1 py-6">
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

      <div className="from-background via-background sticky bottom-0 bg-gradient-to-t from-60% pt-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
        {composer}
        {notice}
      </div>
    </section>
  );
}
