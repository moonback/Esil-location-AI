import type { Ref } from "react";
import { Wrench } from "lucide-react";
import { EricMarkdown } from "@/components/eric/eric-markdown";
import { ERIC_TOOLS, isEricToolName } from "@/lib/eric/config";
import { cn } from "@/lib/utils";
import type { Json } from "@/types/database";

type Message = { id: string; kind: string; content: string; tool_name: string | null; tool_args: Json | null; tool_result: Json | null; created_at: string };

const time = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const pretty = (value: Json | null) => JSON.stringify(value, null, 2);
const failed = (result: Json | null) => typeof result === "object" && result !== null && !Array.isArray(result) && "erreur" in result;

/** Conversation with every tool call shown inline and expandable (arguments and result). Used by the panel and the history page. */
export function EricMessageList({ messages, name, listRef }: { messages: Message[]; name: string; listRef?: Ref<HTMLOListElement> }) {
  return (
    <ol ref={listRef} className="space-y-2" aria-label="Conversation">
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
        return (
          <li key={message.id} className={cn("rounded-lg px-3 py-2 text-sm leading-5 break-words", note ? "text-muted-foreground text-center text-xs italic" : fromEric ? "bg-muted/60 mr-6" : "bg-brass/10 ml-6 whitespace-pre-wrap")}>
            <span className="sr-only">{fromEric ? `${name} : ` : "Vous : "}</span>
            {fromEric ? <EricMarkdown text={message.content} /> : message.content}
          </li>
        );
      })}
    </ol>
  );
}
