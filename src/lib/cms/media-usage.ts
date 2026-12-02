type Version = { page_id: string; content: unknown; publish_at: string };

/**
 * Ids of pages whose draft, live version or scheduled versions reference `path`.
 * Older history versions are ignored: otherwise a media once published could never be deleted.
 */
export function pagesUsingMedia(path: string, pages: { id: string; draft: unknown }[], versions: Version[], now = Date.now()): Set<string> {
  const uses = (content: unknown) => JSON.stringify(content).includes(path);
  const sorted = [...versions].sort((a, b) => Date.parse(b.publish_at) - Date.parse(a.publish_at));
  const hasLive = new Set<string>();
  const usedBy = new Set<string>();
  for (const v of sorted) {
    const future = Date.parse(v.publish_at) > now;
    // Newest first: the first past version per page is the live one, older ones are history.
    if (!future && hasLive.has(v.page_id)) continue;
    if (!future) hasLive.add(v.page_id);
    if (uses(v.content)) usedBy.add(v.page_id);
  }
  for (const p of pages) if (uses(p.draft)) usedBy.add(p.id);
  return usedBy;
}
