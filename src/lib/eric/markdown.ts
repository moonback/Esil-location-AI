/**
 * Minimal Markdown for Eric's chat replies: paragraphs, headings, lists, **bold**, *italic*, `code`, links.
 * Pure parsing into tokens: the component renders React elements, never raw HTML.
 * shortcut: no tables, quotes or nested lists; switch to a full parser if Eric starts needing them.
 */
export type Inline =
  | { type: "text" | "strong" | "em" | "code"; text: string }
  | { type: "link"; text: string; href: string };
export type Block = { type: "p"; lines: string[] } | { type: "h"; text: string } | { type: "ul" | "ol"; items: string[] };

/** Back-office references (DEM-…, DEV-…, LOC-…) open their record through this resolver page. */
export const referenceHref = (reference: string) => `/admin/assistant/ouvrir?ref=${encodeURIComponent(reference)}`;

/** Same-site paths and http(s) URLs only: javascript:, data:, protocol-relative links stay plain text. */
export function safeHref(url: string): string | null {
  if (url.startsWith("/")) return url.startsWith("//") || url.startsWith("/\\") ? null : url;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : null;
  } catch {
    return null;
  }
}

const INLINE = /\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*|`([^`\n]+)`|(?<![\w*])\*([^*\s][^*\n]*)\*(?![\w*])|(?<!\w)_([^_\s][^_\n]*)_(?!\w)|\b((?:DEM|DEV|LOC)-[0-9A-Z]+(?:-[0-9A-Z]+)*)\b|(https?:\/\/[^\s<>()]*[^\s<>().,;:!?'"])/g;

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    const index = match.index;
    if (index > last) out.push({ type: "text", text: text.slice(last, index) });
    const [, label, url, strong, code, star, underscore, reference, bare] = match;
    if (label !== undefined) {
      const href = safeHref(url);
      out.push(href ? { type: "link", text: label, href } : { type: "text", text: label });
    } else if (strong !== undefined) out.push({ type: "strong", text: strong });
    else if (code !== undefined) out.push({ type: "code", text: code });
    else if (star !== undefined || underscore !== undefined) out.push({ type: "em", text: star ?? underscore });
    else if (reference !== undefined) out.push({ type: "link", text: reference, href: referenceHref(reference) });
    else out.push({ type: "link", text: bare, href: bare });
    last = index + match[0].length;
  }
  if (last < text.length) out.push({ type: "text", text: text.slice(last) });
  return out;
}

export function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  // The block still accepting lines (a paragraph or a list); headings never stay open.
  let open = null as Extract<Block, { type: "p" | "ul" | "ol" }> | null;
  for (const raw of text.replace(/\r/g, "").split("\n")) {
    const line = raw.trimEnd();
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (!line.trim()) {
      open = null;
    } else if (heading) {
      blocks.push({ type: "h", text: heading[1] });
      open = null;
    } else if (bullet || numbered) {
      const type = bullet ? "ul" : "ol";
      const item = (bullet ?? numbered)![1];
      if (open?.type === type) open.items.push(item);
      else blocks.push(open = { type, items: [item] });
    } else if (open && open.type !== "p" && /^\s/.test(raw)) {
      // Indented continuation of the previous list item.
      open.items[open.items.length - 1] += ` ${line.trim()}`;
    } else if (open?.type === "p") {
      open.lines.push(line);
    } else {
      blocks.push(open = { type: "p", lines: [line] });
    }
  }
  return blocks;
}
