/** Category tree helpers (pure: shared by server pages, menus and tests). */
export type TreeCategory = { id: string; slug: string; name: string; parent_id: string | null; sort_order: number };

export function categoryTree<C extends TreeCategory>(all: C[]) {
  const byId = new Map(all.map((c) => [c.id, c]));

  // Visible = its whole parent chain is in the list (a hidden parent hides its subtree). Visited set: safe even on a cycle.
  const visible = new Set<string>();
  for (const c of all) {
    const seen = new Set<string>();
    let cur: C | undefined = c;
    while (cur && cur.parent_id && !seen.has(cur.id)) {
      seen.add(cur.id);
      cur = byId.get(cur.parent_id);
    }
    if (cur && !cur.parent_id) visible.add(c.id);
  }
  const list = all.filter((c) => visible.has(c.id));
  const children = (id: string | null) => list.filter((c) => c.parent_id === id);

  function descendantIds(id: string): string[] {
    const out: string[] = [];
    const stack = [id];
    while (stack.length) {
      const cur = stack.pop()!;
      if (out.includes(cur)) continue;
      out.push(cur);
      stack.push(...children(cur).map((c) => c.id));
    }
    return out;
  }

  function ancestors(id: string): C[] {
    const chain: C[] = [];
    let cur = byId.get(id);
    while (cur && !chain.includes(cur)) {
      chain.unshift(cur);
      cur = cur.parent_id ? byId.get(cur.parent_id) : undefined;
    }
    return chain;
  }

  return { list, top: children(null), children, descendantIds, ancestors, bySlug: (slug: string) => list.find((c) => c.slug === slug) };
}

/** Select options in tree order, labelled "Mobilier › Lounge › Canapés". */
export function treeOptions(all: TreeCategory[]) {
  const tree = categoryTree(all);
  const walk = (parent: string | null): TreeCategory[] => tree.children(parent).flatMap((c) => [c, ...walk(c.id)]);
  return walk(null).map((c) => ({ id: c.id, name: tree.ancestors(c.id).map((a) => a.name).join(" › ") }));
}
