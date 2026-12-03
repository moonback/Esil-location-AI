import Link from "next/link";
import { parseBlocks, parseInline } from "@/lib/eric/markdown";

const linkClass = "text-brass font-medium underline underline-offset-2";

function InlineText({ text }: { text: string }) {
  return parseInline(text).map((token, index) => {
    // Parsed again inside: the model often bolds a whole product link (**[Nom](/produits/slug)**).
    if (token.type === "strong") return <strong key={index} className="font-semibold"><InlineText text={token.text} /></strong>;
    if (token.type === "em") return <em key={index}><InlineText text={token.text} /></em>;
    if (token.type === "code") return <code key={index} className="bg-muted rounded px-1 py-0.5 font-mono text-[0.85em]">{token.text}</code>;
    if (token.type === "link") {
      return token.href.startsWith("/")
        ? <Link key={index} href={token.href} className={linkClass}>{token.text}</Link>
        : <a key={index} href={token.href} target="_blank" rel="noopener noreferrer nofollow" className={linkClass}>{token.text}</a>;
    }
    return token.text;
  });
}

/** Renders Eric's Markdown as React elements (no HTML injection). */
export function EricMarkdown({ text }: { text: string }) {
  return (
    <div className="space-y-2">
      {parseBlocks(text).map((block, index) => {
        if (block.type === "h") return <p key={index} className="font-semibold"><InlineText text={block.text} /></p>;
        if (block.type === "p") return <p key={index}>{block.lines.map((line, i) => <span key={i}>{i ? <br /> : null}<InlineText text={line} /></span>)}</p>;
        const List = block.type === "ul" ? "ul" : "ol";
        return (
          <List key={index} className={block.type === "ul" ? "list-disc space-y-1 pl-5" : "list-decimal space-y-1 pl-5"}>
            {block.items.map((item, i) => <li key={i}><InlineText text={item} /></li>)}
          </List>
        );
      })}
    </div>
  );
}
