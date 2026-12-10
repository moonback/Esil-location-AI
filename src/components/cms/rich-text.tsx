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

function Picture({ image, sizes, priority, className }: { image: CmsImage; sizes: string; priority?: boolean; className?: string }) {
  return <Image src={image.url} alt={image.alt} fill sizes={sizes} priority={priority} className={cn("object-cover", className)} style={{ objectPosition: image.focus }} />;
}

/** "*mot*" in a hero title is shown in the brand gold. */
function Highlight({ text }: { text: string }) {
  return text.split(/\*([^*]+)\*/).map((part, i) => (i % 2 ? <span key={i} className="text-brass">{part}</span> : part));
}

/** Title split into words for a staggered entrance and a floating wave; "*mot*" words stay gold. */
function AnimatedTitle({ text }: { text: string }) {
  const tokens = text.split(/\*([^*]+)\*/).flatMap((part, p) => part.split(/(\s+)/).filter(Boolean).map((w) => ({ w, gold: p % 2 === 1 })));
  let n = 0;
  return tokens.map(({ w, gold }, k) =>
    /^\s+$/.test(w) ? " " : (
      <span key={k} className="cms-anim__word" style={{ "--i": n++ } as CSSProperties}>
        <span className={cn("cms-anim__float", gold && "text-brass")}>{w}</span>
      </span>
    ),
  );
}
