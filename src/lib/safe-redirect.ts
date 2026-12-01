const BASE = "http://esil.invalid";

/**
 * Keeps only same-site paths for post-login redirects. Resolving through URL catches every
 * way to leave the site: `//evil.com`, `/\evil.com` (backslash = slash), `https://…`, tabs/newlines.
 */
export function safeRedirectPath(next: unknown, fallback = "/compte"): string {
  if (typeof next !== "string" || !next.startsWith("/")) return fallback;
  try {
    const url = new URL(next, BASE);
    return url.origin === BASE ? url.pathname + url.search + url.hash : fallback;
  } catch {
    return fallback;
  }
}
