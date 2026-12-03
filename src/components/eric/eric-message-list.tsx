"use client";

import { useState, type ReactNode, type Ref } from "react";
import { Check, Copy, Pencil, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EricMarkdown } from "@/components/eric/eric-markdown";
import { MentionText } from "@/components/eric/use-product-mention";
import { EricProductCards } from "@/components/eric/eric-product-cards";
import { ERIC_TOOLS, isEricToolName } from "@/lib/eric/config";
import { cn } from "@/lib/utils";
import type { Json } from "@/types/database";

type Message = { id: string; kind: string; content: string; tool_name: string | null; tool_args: Json | null; tool_result: Json | null; created_at: string };

const time = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const pretty = (value: Json | null) => JSON.stringify(value, null, 2);
const failed = (result: Json | null) => typeof result === "object" && result !== null && !Array.isArray(result) && "erreur" in result;

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="ghost"
      size="xs"
      className="text-muted-foreground"
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
    >
      {copied ? <><Check aria-hidden /> Copié</> : <><Copy aria-hidden /> Copier</>}
    </Button>
  );
}

/** Conversation with every tool call shown inline and expandable (arguments and result). onEdit adds "Modifier" to the admin's last message; actions adds buttons beside "Copier" on Eric's answers. */
// chat: roomy public layout (answers without a bubble beside an avatar, visitor messages as right-aligned bubbles).
export function EricMessageList({ messages, name, listRef, onEdit, actions, cart, chat = false }: { messages: Message[]; name: string; listRef?: Ref<HTMLOListElement>; onEdit?: (text: string) => void; actions?: (message: Message, isLast: boolean) => ReactNode; cart?: boolean; chat?: boolean }) {
  const lastEricId = messages.findLast((message) => message.kind === "eric")?.id;
  const lastAdminId = messages.findLast((message) => message.kind === "admin" && !message.content.startsWith("(Information de l'interface"))?.id;
  return (
    <ol ref={listRef} className={chat ? "space-y-6" : "space-y-2"} aria-label="Conversation">
      {messages.map((message) => {
        if (message.kind === "tool") {
          const label = message.tool_name && isEricToolName(message.tool_name) ? ERIC_TOOLS[message.tool_name].label : message.content || message.tool_name;
          return (
            <li key={message.id} className="text-xs">
              <details className="group rounded-lg border border-dashed px-3 py-1.5">
                <summary className="text-muted-foreground flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden">
                  <Wrench className="text-brass size-3.5 shrink-0" aria-hidden />
                  <span className="min-w-0 flex-1 truncate"><span className="sr-only">Action : </span>{label}</span>
                  {failed(message.tool_result) ? <span className="font-medium text-red-700">échec</span> : null}
                  <span className="tabular-nums">{time(message.created_at)}</span>
                </summary>
                <div className="mt-2 space-y-2">
                  <div><p className="font-medium">Paramètres</p><pre className="bg-muted/60 mt-1 max-h-40 overflow-auto rounded p-2 whitespace-pre-wrap break-words">{pretty(message.tool_args)}</pre></div>
                  <div><p className="font-medium">Résultat</p><pre className="bg-muted/60 mt-1 max-h-60 overflow-auto rounded p-2 whitespace-pre-wrap break-words">{pretty(message.tool_result)}</pre></div>
                </div>
              </details>
            </li>
          );
        }
        const fromEric = message.kind === "eric";
        const note = message.content.startsWith("(Information de l'interface");
        if (chat && !note) {
          return (
            <li key={message.id} className={cn("flex gap-3 text-[0.94rem] leading-relaxed break-words motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-300 motion-safe:ease-out", !fromEric && "flex-col items-end")}>
              <span className="sr-only">{fromEric ? `${name} : ` : "Vous : "}</span>
              {fromEric ? (
                <>
                  <span aria-hidden className="bg-ink text-brass font-heading mt-0.5 grid size-7 shrink-0 place-items-center rounded-full text-sm">{name.charAt(0)}</span>
                  <div className="min-w-0 flex-1">
                    <EricMarkdown text={message.content} />
                    <EricProductCards text={message.content} cart={cart} className="mt-3" />
                    <div className="-ml-2 mt-1.5 flex flex-wrap items-center gap-0.5"><CopyButton text={message.content} />{actions?.(message, message.id === lastEricId)}</div>
                  </div>
                </>
              ) : (
                <>
                  <div className="text-ink max-w-[85%] rounded-3xl rounded-br-lg bg-white px-4 py-2.5 whitespace-pre-wrap shadow-[0_1px_2px_rgba(0,0,0,0.04)] ring-1 ring-black/[0.06]">
                    <MentionText text={message.content} />
                    <EricProductCards text={message.content} cart={cart} className="mt-2 whitespace-normal" />
                  </div>
                  {onEdit && message.id === lastAdminId ? (
                    <Button type="button" variant="ghost" size="xs" className="text-muted-foreground" onClick={() => onEdit(message.content)}><Pencil aria-hidden /> Modifier</Button>
                  ) : null}
                </>
              )}
            </li>
          );
        }
        return (
          <li key={message.id} className={cn("rounded-lg px-3 py-2 text-sm leading-5 break-words", note ? "text-muted-foreground text-center text-xs italic" : fromEric ? "bg-muted/60 mr-6" : "bg-brass/10 ml-6 whitespace-pre-wrap")}>
            <span className="sr-only">{fromEric ? `${name} : ` : "Vous : "}</span>
            {fromEric ? <EricMarkdown text={message.content} /> : <MentionText text={message.content} />}
            {note ? null : <EricProductCards text={message.content} cart={cart} className="mt-2 whitespace-normal" />}
            {fromEric && !note ? <div className="-mb-1 -ml-2 mt-1 flex flex-wrap items-center gap-0.5"><CopyButton text={message.content} />{actions?.(message, message.id === lastEricId)}</div> : null}
            {onEdit && message.id === lastAdminId ? (
              <div className="-mr-2 -mb-1 mt-1 flex justify-end">
                <Button type="button" variant="ghost" size="xs" className="text-muted-foreground" onClick={() => onEdit(message.content)}><Pencil aria-hidden /> Modifier</Button>
              </div>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
