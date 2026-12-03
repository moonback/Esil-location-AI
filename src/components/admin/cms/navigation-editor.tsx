"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition, type ReactNode } from "react";
import { ArrowDown, ArrowUp, GripVertical, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { saveCatalogFilters, saveFloatingContact, saveMenu } from "@/app/actions/admin-cms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FloatingContact, FooterColumn, MainItem } from "@/lib/cms/menu";
import { DAY_LABELS, MENU_LAYOUTS } from "@/lib/cms/menu";
import type { ActionResult } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { MediaPicker, type MediaItem } from "./media-picker";

export type NavOptions = {
  links: { label: string; href: string }[];
  categories: { slug: string; name: string }[];
  products: { id: string; name: string }[];
  media: MediaItem[];
};

const selectCls = "border-input h-9 rounded-md border bg-white px-2 text-sm";
const newId = () => crypto.randomUUID().slice(0, 8);
const move = <T,>(list: T[], from: number, to: number) => {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

/** Reorderable list: native drag-and-drop for the mouse, arrow buttons for the keyboard. */
function Sortable<T>({ items, onChange, render, label }: { items: T[]; onChange: (items: T[]) => void; render: (item: T, i: number) => ReactNode; label: (item: T, i: number) => string }) {
  const from = useRef<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  return (
    <ol className="space-y-2">
      {items.map((item, i) => (
        <li
          key={i}
          draggable
          onDragStart={(e) => { e.stopPropagation(); from.current = i; e.dataTransfer.effectAllowed = "move"; }}
          onDragOver={(e) => { if (from.current === null) return; e.preventDefault(); e.stopPropagation(); setOver(i); }}
          onDragLeave={() => setOver(null)}
          onDrop={(e) => { if (from.current === null) return; e.preventDefault(); e.stopPropagation(); setOver(null); if (from.current !== i) onChange(move(items, from.current, i)); from.current = null; }}
          onDragEnd={() => { from.current = null; setOver(null); }}
          className={cn("flex gap-2 rounded-md border bg-white p-2", over === i && "border-brass")}
        >
          <GripVertical className="text-muted-foreground mt-2 size-4 shrink-0 cursor-grab" aria-hidden />
          <div className="min-w-0 flex-1">{render(item, i)}</div>
          <div className="flex shrink-0 flex-col">
            <Button type="button" size="icon-sm" variant="ghost" aria-label={`Monter ${label(item, i)}`} disabled={i === 0} onClick={() => onChange(move(items, i, i - 1))}><ArrowUp /></Button>
            <Button type="button" size="icon-sm" variant="ghost" aria-label={`Descendre ${label(item, i)}`} disabled={i === items.length - 1} onClick={() => onChange(move(items, i, i + 1))}><ArrowDown /></Button>
            <Button type="button" size="icon-sm" variant="ghost" aria-label={`Supprimer ${label(item, i)}`} onClick={() => onChange(items.filter((_, j) => j !== i))}><Trash2 className="text-destructive" /></Button>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Thumbnail of each mega-menu layout: grey bars = links, brass = products, dark = seasonal visual. */
function LayoutSketch({ layout }: { layout: MainItem["layout"] }) {
  const bar = <span className="bg-muted-foreground/25 block h-1 rounded-full" />;
  const links = <span className="space-y-1">{bar}{bar}{bar}</span>;
  const card = <span className="bg-brass/40 block rounded-sm" />;
  const visual = <span className="bg-ink/70 block rounded-sm" />;
  return (
    <span aria-hidden className="bg-linen/60 block h-14 rounded border p-1.5">
      {layout === "classic" && <span className="grid h-full grid-cols-[1fr_1fr_1.6fr] gap-1.5">{links}{links}<span className="grid grid-cols-2 gap-1">{card}{visual}</span></span>}
      {layout === "editorial" && <span className="grid h-full grid-cols-[1fr_1.5fr] gap-1.5">{visual}<span className="grid grid-cols-2 gap-1.5">{links}{links}</span></span>}
      {layout === "showcase" && <span className="grid h-full grid-cols-[0.6fr_2fr] gap-1.5">{links}<span className="grid grid-cols-4 gap-1">{card}{card}{card}{card}</span></span>}
      {layout === "compact" && <span className="grid h-3/4 w-1/2 grid-cols-2 gap-1.5 rounded-sm border bg-white p-1">{links}{links}</span>}
    </span>
  );
}

function useSave(action: () => Promise<ActionResult>) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const run = () =>
    start(async () => {
      const result = await action();
      setErrors(result.ok ? {} : (result.fieldErrors ?? {}));
      if (result.ok) toast.success(result.message);
      else toast.error(result.error);
      router.refresh();
    });
  return { pending, errors, run };
}

function Err({ errors, path }: { errors: Record<string, string>; path: string }) {
  return errors[path] ? <p className="text-destructive text-xs">{errors[path]}</p> : null;
}

/** Link label + target; the target suggests site pages and categories (datalist) but accepts any safe URL. */
function LinksEditor({ links, onChange, opts, errors, path }: { links: { label: string; href: string }[]; onChange: (l: { label: string; href: string }[]) => void; opts: NavOptions; errors: Record<string, string>; path: string }) {
  const listId = useId();
  return (
    <div className="space-y-2">
      <datalist id={listId}>{opts.links.map((l) => <option key={l.href} value={l.href}>{l.label}</option>)}</datalist>
      {links.length > 0 && (
        <Sortable
          items={links}
          onChange={onChange}
          label={(l) => `le lien ${l.label || "sans nom"}`}
          render={(l, i) => (
            <div className="grid gap-2 sm:grid-cols-2">
              <div>
                <Input aria-label={`Lien ${i + 1} : libellé`} placeholder="Libellé" value={l.label} onChange={(e) => onChange(links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                <Err errors={errors} path={`${path}.${i}.label`} />
              </div>
              <div>
                <Input aria-label={`Lien ${i + 1} : adresse`} list={listId} placeholder="/catalogue" value={l.href} onChange={(e) => onChange(links.map((x, j) => (j === i ? { ...x, href: e.target.value } : x)))} />
                <Err errors={errors} path={`${path}.${i}.href`} />
              </div>
            </div>
          )}
        />
      )}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...links, { label: "", href: "" }])}><Plus /> Ajouter un lien</Button>
    </div>
  );
}

export function MainMenuEditor({ initial, opts }: { initial: MainItem[]; opts: NavOptions }) {
  const [items, setItems] = useState(initial);
  const { pending, errors, run } = useSave(() => saveMenu("main", items));
  const listId = useId();
  const set = (i: number, patch: Partial<MainItem>) => setItems(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  return (
    <div className="space-y-4">
      <datalist id={listId}>{opts.links.map((l) => <option key={l.href} value={l.href}>{l.label}</option>)}</datalist>
      <Sortable
        items={items}
        onChange={setItems}
        label={(it) => `l'entrée ${it.label || "sans nom"}`}
        render={(item, i) => (
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center gap-2 py-1.5 font-medium">
              {item.label || "Nouvelle entrée"}
              <span className="text-muted-foreground text-xs font-normal">{item.columns.length ? `· méga menu ${MENU_LAYOUTS.find((l) => l.value === item.layout)?.label.toLowerCase()}, ${item.columns.length} colonne(s)` : item.href}</span>
              {Object.keys(errors).some((k) => k.startsWith(`${i}.`)) && <span className="text-destructive text-xs">· à corriger</span>}
            </summary>
            <div className="mt-3 space-y-5 border-t pt-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-sm">Libellé<Input value={item.label} maxLength={40} onChange={(e) => set(i, { label: e.target.value })} /><Err errors={errors} path={`${i}.label`} /></label>
                <label className="space-y-1 text-sm">Lien {item.columns.length ? "« Voir tout »" : ""}<Input list={listId} value={item.href} placeholder="/catalogue" onChange={(e) => set(i, { href: e.target.value })} /><Err errors={errors} path={`${i}.href`} /></label>
              </div>

              <fieldset className="space-y-2">
                <legend className="text-sm font-semibold">Colonnes du méga menu <span className="text-muted-foreground font-normal">(aucune = lien simple, 4 maximum)</span></legend>
                {item.columns.length > 0 && (
                  <Sortable
                    items={item.columns}
                    onChange={(columns) => set(i, { columns })}
                    label={(c, k) => `la colonne ${c.title || k + 1}`}
                    render={(col, k) => (
                      <div className="space-y-2">
                        <div className="grid gap-2 sm:grid-cols-2">
                          <Input aria-label={`Colonne ${k + 1} : titre`} placeholder="Titre de la colonne" value={col.title} onChange={(e) => set(i, { columns: item.columns.map((c, j) => (j === k ? { ...c, title: e.target.value } : c)) })} />
                          <select aria-label={`Colonne ${k + 1} : catégories affichées`} value={col.category} onChange={(e) => set(i, { columns: item.columns.map((c, j) => (j === k ? { ...c, category: e.target.value } : c)) })} className={selectCls}>
                            <option value="">Liens choisis uniquement</option>
                            <option value="*">Toutes les catégories principales</option>
                            {opts.categories.map((c) => <option key={c.slug} value={c.slug}>Sous-catégories de « {c.name} »</option>)}
                          </select>
                        </div>
                        <LinksEditor links={col.links} onChange={(links) => set(i, { columns: item.columns.map((c, j) => (j === k ? { ...c, links } : c)) })} opts={opts} errors={errors} path={`${i}.columns.${k}.links`} />
                      </div>
                    )}
                  />
                )}
                {item.columns.length < 4 && <Button type="button" variant="outline" size="sm" onClick={() => set(i, { columns: [...item.columns, { title: "", category: "", links: [] }] })}><Plus /> Ajouter une colonne</Button>}
                <Err errors={errors} path={`${i}.columns`} />
              </fieldset>

              {item.columns.length > 0 && (
                <fieldset className="space-y-2">
                  <legend className="text-sm font-semibold">Présentation du panneau</legend>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {MENU_LAYOUTS.map((l) => (
                      <label key={l.value} className="hover:border-brass/60 has-[:checked]:border-brass has-[:checked]:bg-brass/5 has-[:focus-visible]:ring-brass/40 flex cursor-pointer flex-col gap-2 rounded-md border bg-white p-3 text-sm transition-colors has-[:focus-visible]:ring-2">
                        <span className="flex items-center gap-2 font-medium">
                          <input type="radio" name={`layout-${item.id}`} className="size-4 accent-[var(--brass)]" checked={item.layout === l.value} onChange={() => set(i, { layout: l.value })} />
                          {l.label}
                        </span>
                        <LayoutSketch layout={l.value} />
                        <span className="text-muted-foreground text-xs">{l.hint}</span>
                      </label>
                    ))}
                  </div>
                  {item.layout === "compact" && (item.featured_product_ids.length > 0 || item.promo) && <p className="text-muted-foreground text-xs">La présentation compacte n’affiche ni les produits ni le visuel ; ils restent enregistrés pour les autres présentations.</p>}
                  <label className="block space-y-1 pt-2 text-sm">
                    Texte d’introduction <span className="text-muted-foreground">(facultatif)</span>
                    <Input value={item.intro} maxLength={160} placeholder="Tout le mobilier pour vos réceptions, livré et installé." onChange={(e) => set(i, { intro: e.target.value })} />
                    <Err errors={errors} path={`${i}.intro`} />
                  </label>
                </fieldset>
              )}

              {item.columns.length > 0 && (
                <div className="grid gap-5 lg:grid-cols-2">
                  <fieldset className="space-y-2">
                    <legend className="text-sm font-semibold">Produits mis en avant <span className="text-muted-foreground font-normal">(4 maximum)</span></legend>
                    {item.featured_product_ids.map((id) => (
                      <p key={id} className="flex items-center justify-between gap-2 rounded border px-2 py-1 text-sm">
                        {opts.products.find((p) => p.id === id)?.name ?? "Produit retiré du catalogue"}
                        <Button type="button" size="icon-sm" variant="ghost" aria-label="Retirer ce produit" onClick={() => set(i, { featured_product_ids: item.featured_product_ids.filter((x) => x !== id) })}><Trash2 /></Button>
                      </p>
                    ))}
                    {item.featured_product_ids.length < 4 && (
                      <select aria-label="Ajouter un produit mis en avant" value="" onChange={(e) => e.target.value && set(i, { featured_product_ids: [...item.featured_product_ids, e.target.value] })} className={cn(selectCls, "w-full")}>
                        <option value="">+ Ajouter un produit…</option>
                        {opts.products.filter((p) => !item.featured_product_ids.includes(p.id)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                    )}
                  </fieldset>
                  <fieldset className="space-y-2">
                    <legend className="text-sm font-semibold">Visuel de saison <span className="text-muted-foreground font-normal">(facultatif)</span></legend>
                    {item.promo ? (
                      <div className="flex gap-3">
                        <span className="bg-linen relative h-16 w-24 shrink-0 overflow-hidden rounded border"><Image src={item.promo.image.url} alt="" fill sizes="96px" className="object-cover" /></span>
                        <div className="flex-1 space-y-2">
                          <Input aria-label="Texte sur le visuel" placeholder="Collection mariage 2027" value={item.promo.label} onChange={(e) => set(i, { promo: { ...item.promo!, label: e.target.value } })} />
                          <Input aria-label="Lien du visuel" list={listId} placeholder="/mariages" value={item.promo.href} onChange={(e) => set(i, { promo: { ...item.promo!, href: e.target.value } })} />
                          <Button type="button" size="sm" variant="ghost" onClick={() => set(i, { promo: null })}>Retirer le visuel</Button>
                        </div>
                      </div>
                    ) : (
                      <MediaPicker media={opts.media} onPick={(image) => set(i, { promo: { image, label: "", href: "" } })} trigger={<Button type="button" variant="outline" size="sm">Choisir une image</Button>} />
                    )}
                    <Err errors={errors} path={`${i}.promo.href`} />
                  </fieldset>
                </div>
              )}
            </div>
          </details>
        )}
      />
      <div className="flex flex-wrap items-center gap-2">
        {items.length < 8 && <Button type="button" variant="outline" onClick={() => setItems([...items, { id: newId(), label: "", href: "", columns: [], featured_product_ids: [], promo: null, layout: "classic", intro: "" }])}><Plus /> Ajouter une entrée</Button>}
        <Button type="button" disabled={pending} onClick={run}>{pending ? "Publication…" : "Publier le menu principal"}</Button>
        <p className="text-muted-foreground text-xs">Les changements sont visibles immédiatement sur le site.</p>
      </div>
    </div>
  );
}

export function FooterMenuEditor({ initial, opts }: { initial: FooterColumn[]; opts: NavOptions }) {
  const [cols, setCols] = useState(initial);
  const { pending, errors, run } = useSave(() => saveMenu("footer", cols));
  return (
    <div className="space-y-4">
      <Sortable
        items={cols}
        onChange={setCols}
        label={(c) => `la colonne ${c.title || "sans titre"}`}
        render={(col, i) => (
          <div className="space-y-2">
            <Input aria-label={`Colonne ${i + 1} : titre`} placeholder="Titre de la colonne (ex. Liens utiles)" value={col.title} onChange={(e) => setCols(cols.map((c, j) => (j === i ? { ...c, title: e.target.value } : c)))} />
            <Err errors={errors} path={`${i}.title`} />
            <LinksEditor links={col.links} onChange={(links) => setCols(cols.map((c, j) => (j === i ? { ...c, links } : c)))} opts={opts} errors={errors} path={`${i}.links`} />
          </div>
        )}
      />
      <div className="flex flex-wrap items-center gap-2">
        {cols.length < 3 && <Button type="button" variant="outline" onClick={() => setCols([...cols, { id: newId(), title: "", links: [] }])}><Plus /> Ajouter une colonne</Button>}
        <Button type="button" disabled={pending} onClick={run}>{pending ? "Publication…" : "Publier le pied de page"}</Button>
        <p className="text-muted-foreground text-xs">Les colonnes « Nos catégories » et « Contact » restent automatiques.</p>
      </div>
    </div>
  );
}

export function FiltersEditor({ available, initial }: { available: string[]; initial: string[] }) {
  const [selected, setSelected] = useState(initial);
  const { pending, run } = useSave(() => saveCatalogFilters(selected));
  return (
    <div className="space-y-4">
      {available.length === 0 ? (
        <p className="text-muted-foreground text-sm">Aucune caractéristique : ajoutez-en dans les fiches produits (ex. Couleur, Capacité, Matière).</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {available.map((label) => (
            <li key={label}>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 accent-[var(--brass)]" checked={selected.includes(label)} disabled={!selected.includes(label) && selected.length >= 8} onChange={(e) => setSelected(e.target.checked ? [...selected, label] : selected.filter((l) => l !== label))} />
                {label}
              </label>
            </li>
          ))}
        </ul>
      )}
      <p className="text-muted-foreground text-xs">8 filtres maximum. Les valeurs proposées sont celles saisies dans les fiches : écrivez-les toujours de la même façon (« Blanc », pas « blanc » ou « Blanc cassé »).</p>
      <Button type="button" disabled={pending} onClick={run}>{pending ? "Enregistrement…" : "Enregistrer les filtres"}</Button>
    </div>
  );
}

export function ContactEditor({ initial }: { initial: FloatingContact }) {
  const [v, setV] = useState(initial);
  const { pending, errors, run } = useSave(() => saveFloatingContact(v));
  const field = (key: "phone" | "whatsapp" | "booking_url" | "booking_label", label: string, placeholder: string) => (
    <label className="space-y-1 text-sm">
      {label}
      <Input value={v[key]} placeholder={placeholder} onChange={(e) => setV({ ...v, [key]: e.target.value })} />
      <Err errors={errors} path={key} />
    </label>
  );
  return (
    <div className="space-y-4">
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" className="size-4 accent-[var(--brass)]" checked={v.enabled} onChange={(e) => setV({ ...v, enabled: e.target.checked })} /> Afficher le bouton de contact sur le site
      </label>
      <Err errors={errors} path="enabled" />
      <div className="grid gap-4 md:grid-cols-2">
        {field("phone", "Téléphone (vide = masqué)", "01 23 45 67 89")}
        {field("whatsapp", "WhatsApp (vide = masqué)", "06 12 34 56 78")}
        {field("booking_url", "Lien de prise de rendez-vous (vide = masqué)", "https://… ou /contact")}
        {field("booking_label", "Texte du lien de rendez-vous", "Prendre rendez-vous")}
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Horaires de joignabilité <span className="text-muted-foreground font-normal">(heure de Paris ; en dehors, seul le rendez-vous reste proposé)</span></legend>
        <div className="flex flex-wrap gap-3">
          {DAY_LABELS.map((d, i) => (
            <label key={d} className="flex items-center gap-1.5 text-sm">
              <input type="checkbox" className="size-4 accent-[var(--brass)]" checked={v.days.includes(i + 1)} onChange={(e) => setV({ ...v, days: e.target.checked ? [...v.days, i + 1].sort() : v.days.filter((x) => x !== i + 1) })} /> {d}
            </label>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-2 text-sm">
          de <Input type="time" aria-label="Heure d'ouverture" className="w-32" value={v.start} onChange={(e) => setV({ ...v, start: e.target.value })} />
          à <Input type="time" aria-label="Heure de fermeture" className="w-32" value={v.end} onChange={(e) => setV({ ...v, end: e.target.value })} />
        </div>
        <Err errors={errors} path="end" />
      </fieldset>
      <Button type="button" disabled={pending} onClick={run}>{pending ? "Enregistrement…" : "Enregistrer le bouton de contact"}</Button>
    </div>
  );
}
