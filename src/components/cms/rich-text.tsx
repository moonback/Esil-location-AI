"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { parseRichText, type Inline } from "@/lib/cms/rich-text";
import { sanitizeProductHtml } from "@/lib/sanitize-html";

function Inlines({ items }: { items: Inline[] }) {
  return items.map((i, k) =>
    i.kind === "bold" ? <strong key={k}>{i.text}</strong> : i.kind === "link" ? <Link key={k} href={i.href} className="text-brass-deep underline underline-offset-2">{i.text}</Link> : <span key={k}>{i.text}</span>,
  );
}

export function RichText({ source, className, style }: { source: string; className?: string; style?: CSSProperties }) {
  if (/<(?:p|br|strong|b|em|i|u|ul|ol|li|h[2-4]|blockquote|a|div)\b/i.test(source)) return <div style={style} className={cn("space-y-3 leading-relaxed [&_p]:my-2 [&_div]:my-2 [&_h2]:my-3 [&_h2]:font-semibold [&_h3]:my-2 [&_h3]:font-semibold [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_a]:text-brass-deep [&_a]:underline", className)} dangerouslySetInnerHTML={{ __html: sanitizeProductHtml(source) }} />;
  return (
    <div style={style} className={cn("space-y-4 leading-relaxed", className)}>
      {parseRichText(source).map((b, k) =>
        b.kind === "h" ? <h3 key={k} className="text-foreground pt-2 font-sans text-lg font-semibold"><Inlines items={b.inlines} /></h3>
        : b.kind === "ul" ? <ul key={k} className="list-disc space-y-1 pl-5">{b.items.map((it, j) => <li key={j}><Inlines items={it} /></li>)}</ul>
        : <p key={k}><Inlines items={b.inlines} /></p>,
      )}
    </div>
  );
}
