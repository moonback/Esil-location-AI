"use client";

import { useId, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EricQuestion } from "@/lib/eric/config";
import { cn } from "@/lib/utils";

const chip = "focus-visible:ring-brass rounded-full border bg-white px-3.5 py-1.5 text-sm transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.97] focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none";

/** The assistant's clarifying question, answered with one click (or several ticks + "Valider"); the composer below stays free for any other answer. */
export function EricQuestionCard({ question, disabled, onAnswer }: { question: EricQuestion; disabled?: boolean; onAnswer: (text: string) => void }) {
  const titleId = useId();
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (option: string) => setPicked((list) => list.includes(option) ? list.filter((item) => item !== option) : [...list, option]);

  return (
    <div
      role="group"
      aria-labelledby={titleId}
      className="mb-3 rounded-2xl border bg-white/95 p-4 shadow-[0_10px_40px_-18px_rgba(0,0,0,0.25)] transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:translate-y-1 starting:opacity-0 motion-reduce:transition-[opacity] motion-reduce:starting:translate-y-0"
    >
      <p id={titleId} className="text-sm font-medium">{question.question}</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {question.options.map((option) => {
          const on = picked.includes(option);
          return (
            <li key={option}>
              <button
                type="button"
                disabled={disabled}
                aria-pressed={question.choix_multiple ? on : undefined}
                onClick={() => question.choix_multiple ? toggle(option) : onAnswer(option)}
                className={cn(chip, "inline-flex items-center gap-1.5", on ? "border-brass bg-brass/10 text-ink" : "text-muted-foreground [@media(hover:hover)]:hover:text-ink [@media(hover:hover)]:hover:bg-muted")}
              >
                {on ? <Check className="size-3.5" aria-hidden /> : null}
                {option}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex items-center gap-3">
        <p className="text-muted-foreground text-xs">ou écrivez votre réponse ci-dessous</p>
        {question.choix_multiple ? (
          <Button type="button" size="sm" className="ml-auto rounded-full" disabled={disabled || !picked.length} onClick={() => onAnswer(picked.join(", "))}>
            Valider
          </Button>
        ) : null}
      </div>
    </div>
  );
}
