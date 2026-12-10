"use client";

import { useEffect, useRef } from "react";
import { Bold, Heading2, Italic, List, ListOrdered, Underline } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sanitizeProductHtml } from "@/lib/sanitize-html";

const tools: { label: string; command: string; argument?: string; icon: typeof Bold }[] = [
  { label: "Gras", command: "bold", icon: Bold },
  { label: "Italique", command: "italic", icon: Italic },
  { label: "Souligné", command: "underline", icon: Underline },
  { label: "Titre 2", command: "formatBlock", argument: "h2", icon: Heading2 },
  { label: "Liste à puces", command: "insertUnorderedList", icon: List },
  { label: "Liste numérotée", command: "insertOrderedList", icon: ListOrdered },
];

export function RichTextEditor({ value, onChange, onBlur, invalid }: {
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  invalid?: boolean;
}) {
  const editor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = editor.current;
    if (element && element.innerHTML !== sanitizeProductHtml(value)) element.innerHTML = sanitizeProductHtml(value);
  }, [value]);
  const run = (command: string, argument?: string) => {
    editor.current?.focus();
    document.execCommand(command, false, argument);
    onChange(sanitizeProductHtml(editor.current?.innerHTML ?? ""));
  };

  return (
    <div className={`overflow-hidden rounded-md border bg-white ${invalid ? "border-destructive" : "border-input"}`}>
      <div className="flex flex-wrap gap-1 border-b bg-muted/40 p-2" aria-label="Mise en forme">
        {tools.map(({ label, command, argument, icon: Icon }) => (
          <Button key={label} type="button" size="icon-sm" variant="ghost" aria-label={label} title={label} onMouseDown={(event) => event.preventDefault()} onClick={() => run(command, argument)}>
            <Icon className="size-4" />
          </Button>
        ))}
        <Button type="button" size="sm" variant="ghost" onMouseDown={(event) => event.preventDefault()} onClick={() => {
          const href = window.prompt("Adresse du lien (https://…)");
          if (href) run("createLink", href);
        }}>Lien</Button>
      </div>
      <div
        ref={editor}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-label="Texte enrichi"
        aria-multiline="true"
        data-placeholder="Rédigez votre texte…"
        className="product-rich-editor min-h-44 px-3 py-3 text-sm outline-none [&_p]:my-2 [&_h2]:my-3 [&_h2]:text-lg [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_a]:text-brass-deep [&_a]:underline"
        onInput={(event) => onChange(sanitizeProductHtml(event.currentTarget.innerHTML))}
        onBlur={onBlur}
      />
    </div>
  );
}
