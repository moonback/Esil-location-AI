import { isSafeHref } from "./schema";

/**
 * Tiny text format for editors, parsed to a tree (never to HTML):
 * blank line = new paragraph, "## " = heading, "- " lines = list, **bold**, [label](https://…).
 */
export type Inline = { kind: "text" | "bold"; text: string } | { kind: "link"; text: string; href: string };
export type RichBlock = { kind: "p" | "h"; inlines: Inline[] } | { kind: "ul"; items: Inline[][] };

const INLINE = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;

export function parseInline(source: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const m of source.matchAll(INLINE)) {
    if (m.index > last) out.push({ kind: "text", text: source.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ kind: "bold", text: m[1] });
    else if (isSafeHref(m[3])) out.push({ kind: "link", text: m[2], href: m[3] });
    else out.push({ kind: "text", text: m[2] }); // unsafe link (javascript:…): keep the label only
    last = m.index + m[0].length;
  }
  if (last < source.length) out.push({ kind: "text", text: source.slice(last) });
  return out;
}

export function parseRichText(source: string): RichBlock[] {
  return source
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk): RichBlock => {
      const lines = chunk.split("\n").map((l) => l.trim());
      if (lines.every((l) => l.startsWith("- "))) return { kind: "ul", items: lines.map((l) => parseInline(l.slice(2))) };
      if (lines.length === 1 && lines[0].startsWith("## ")) return { kind: "h", inlines: parseInline(lines[0].slice(3)) };
      return { kind: "p", inlines: parseInline(lines.join(" ")) };
    });
}
