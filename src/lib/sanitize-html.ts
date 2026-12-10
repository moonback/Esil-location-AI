const ALLOWED_TAGS = new Set(["p", "div", "br", "strong", "b", "em", "i", "u", "ul", "ol", "li", "h2", "h3", "h4", "blockquote", "a"]);
const VOID_TAGS = new Set(["br"]);
const DROP_CONTENT = /<(script|style|iframe|object|embed|svg|math|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;

/** Small allow-list sanitizer for product descriptions; never trusts editor-provided attributes. */
export function sanitizeProductHtml(input: string): string {
  return input
    .replace(DROP_CONTENT, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\/?([a-z][a-z0-9:-]*)\b([^>]*)>/gi, (whole, rawTag: string, attrs: string) => {
      const tag = rawTag.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) return "";
      if (whole.startsWith("</")) return VOID_TAGS.has(tag) ? "" : `</${tag}>`;
      if (tag !== "a") return `<${tag}>`;
      const href = attrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const value = (href?.[1] ?? href?.[2] ?? href?.[3] ?? "").trim();
      const safe = /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(value) && !/^\/\//.test(value);
      return safe ? `<a href="${value.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}" rel="nofollow noopener noreferrer">` : "<a>";
    });
}
