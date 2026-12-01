"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Eye, Plus, Send, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { publishPage, savePageDraft } from "@/app/actions/admin-cms";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BLOCK_LABELS, emptyBlock, FEATURE_ICONS, type Block, type BlockType, type CmsImage, type PageContent } from "@/lib/cms/schema";
import { MediaPicker, type MediaItem } from "./media-picker";

type Loose = Record<string, unknown>;
type Kind = "text" | "textarea" | "richtext" | "href" | "number" | "select" | "image" | "optionalImage" | "images" | "items" | "products" | "category" | "theme" | "deliveryAreas" | "packages";
type FieldDef = { key: string; label: string; kind: Kind; options?: [string, string][]; hint?: string; when?: (b: Loose) => boolean };

export type EditorOptions = {
  media: MediaItem[];
  products: { id: string; name: string }[];
  categories: { slug: string; name: string }[];
  themes: string[];
};

const RICH_HINT = "Ligne vide = nouveau paragraphe · « ## » titre · « - » liste · **gras** · [texte](/lien)";
const link = (prefix: string, what: string): FieldDef[] => [
  { key: `${prefix}_label`, label: `Texte du ${what}`, kind: "text" },
  { key: `${prefix}_href`, label: `Lien du ${what}`, kind: "href" },
];

const FIELDS: Record<BlockType, FieldDef[]> = {
  hero: [
    { key: "eyebrow", label: "Surtitre", kind: "text" },
    { key: "title", label: "Titre", kind: "text", hint: "Entourez un mot d'astérisques (*mot*) pour l'afficher en doré." },
    { key: "text", label: "Texte", kind: "textarea" },
    { key: "image", label: "Image de fond", kind: "optionalImage" },
    ...link("primary", "bouton principal"),
    ...link("secondary", "bouton secondaire"),
  ],
  custom: [
    { key: "eyebrow", label: "Surtitre", kind: "text" },
    { key: "title", label: "Titre", kind: "text" },
    { key: "body", label: "Contenu", kind: "richtext", hint: RICH_HINT },
    { key: "image", label: "Image", kind: "optionalImage" },
    { key: "image_side", label: "Position de l’image", kind: "select", options: [["left", "À gauche"], ["right", "À droite"]], when: (b) => !!b.image },
    { key: "variant", label: "Style du bloc", kind: "select", options: [["plain", "Classique"], ["soft", "Fond clair"], ["dark", "Fond sombre"]] },
    ...link("cta", "bouton"),
  ],
  text: [
    { key: "eyebrow", label: "Surtitre", kind: "text" },
    { key: "title", label: "Titre", kind: "text" },
    { key: "body", label: "Texte", kind: "richtext", hint: RICH_HINT },
    { key: "image", label: "Image", kind: "optionalImage" },
    { key: "image_side", label: "Position de l'image", kind: "select", options: [["left", "À gauche"], ["right", "À droite"]], when: (b) => !!b.image },
    ...link("cta", "bouton"),
  ],
  image: [
    { key: "image", label: "Image", kind: "image" },
    { key: "caption", label: "Légende", kind: "text" },
  ],
  gallery: [
    { key: "title", label: "Titre", kind: "text" },
    { key: "images", label: "Images", kind: "images" },
  ],
  cta: [
    { key: "title", label: "Titre", kind: "text" },
    { key: "text", label: "Texte", kind: "textarea" },
    ...link("cta", "bouton"),
  ],
  faq: [
    { key: "title", label: "Titre", kind: "text" },
    { key: "theme", label: "Thème", kind: "theme", hint: "Les questions se gèrent dans Contenus › FAQ." },
  ],
  products: [
    { key: "title", label: "Titre", kind: "text" },
    { key: "source", label: "Produits affichés", kind: "select", options: [["featured", "Produits mis en avant"], ["category", "Une catégorie"], ["manual", "Sélection manuelle"]] },
    { key: "category", label: "Catégorie", kind: "category", when: (b) => b.source === "category" },
    { key: "product_ids", label: "Produits (dans l'ordre d'affichage)", kind: "products", when: (b) => b.source === "manual" },
    { key: "limit", label: "Nombre maximum", kind: "number" },
    ...link("link", "lien"),
  ],
  categories: [
    { key: "title", label: "Titre", kind: "text" },
    { key: "variant", label: "Présentation", kind: "select", options: [["grid", "Vignettes avec images"], ["strip", "Bandeau d'icônes"]] },
    { key: "limit", label: "Nombre maximum", kind: "number" },
    ...link("link", "lien"),
  ],
  features: [
    { key: "title", label: "Titre", kind: "text" },
    { key: "variant", label: "Présentation", kind: "select", options: [["steps", "Étapes numérotées (fond sombre)"], ["icons", "Liste avec icônes"]] },
    { key: "items", label: "Éléments", kind: "items" },
  ],
  beforeAfter: [
    { key: "title", label: "Titre", kind: "text" },
    { key: "text", label: "Introduction", kind: "textarea" },
    { key: "before_image", label: "Photo avant", kind: "optionalImage" },
    { key: "before_caption", label: "Légende avant", kind: "text" },
    { key: "after_image", label: "Photo après", kind: "optionalImage" },
    { key: "after_caption", label: "Légende après", kind: "text" },
    { key: "cta_label", label: "Texte du bouton", kind: "text" },
    { key: "cta_href", label: "Lien du bouton", kind: "href" },
  ],
  thematic: [
    { key: "title", label: "Titre", kind: "text" },
    { key: "text", label: "Introduction", kind: "textarea" },
    { key: "product_ids", label: "Produits de la sélection", kind: "products" },
    { key: "cta_label", label: "Texte du bouton", kind: "text" },
    { key: "cta_href", label: "Lien du bouton", kind: "href" },
  ],
  process: [
    { key: "title", label: "Titre", kind: "text" },
    { key: "text", label: "Introduction", kind: "textarea" },
    { key: "items", label: "Étapes", kind: "items" },
  ],
  services: [
    { key: "title", label: "Titre", kind: "text" },
    { key: "text", label: "Introduction", kind: "textarea" },
    { key: "items", label: "Services", kind: "items" },
    { key: "cta_label", label: "Texte du bouton", kind: "text" },
    { key: "cta_href", label: "Lien du bouton", kind: "href" },
  ],
  testimonials: [
    { key: "title", label: "Titre", kind: "text" },
    { key: "limit", label: "Nombre maximum", kind: "number", hint: "Seuls les témoignages publiés avec l'accord du client s'affichent." },
  ],
  delivery: [
    { key: "title", label: "Titre", kind: "text" },
    { key: "text", label: "Introduction", kind: "textarea" },
    { key: "map", label: "Carte de la zone desservie", kind: "optionalImage", hint: "Ajoutez une carte de France ou de votre région depuis la médiathèque." },
    { key: "map_caption", label: "Légende de la carte", kind: "text" },
    { key: "areas", label: "Villes et départements desservis", kind: "deliveryAreas" },
    { key: "conditions", label: "Conditions de livraison", kind: "textarea" },
    { key: "cta_label", label: "Texte du bouton", kind: "text" },
    { key: "cta_href", label: "Lien du bouton", kind: "href" },
  ],
  packages: [
    { key: "title", label: "Titre", kind: "text" },
    { key: "text", label: "Introduction", kind: "textarea" },
    { key: "packages", label: "Formules", kind: "packages" },
    { key: "cta_label", label: "Texte des boutons", kind: "text" },
    { key: "cta_href", label: "Lien des boutons", kind: "href" },
  ],
  advantages: [
    { key: "title", label: "Titre", kind: "text" },
    { key: "items", label: "Avantages", kind: "items" },
  ],
};
const ANCHOR: FieldDef = { key: "anchor", label: "Ancre", kind: "text", hint: "Facultatif : permet un lien direct vers ce bloc, ex. /#a-propos." };
const selectCls = "border-input h-9 w-full rounded-md border bg-white px-2 text-sm";

function Thumb({ image }: { image: CmsImage }) {
  return (
    <span className="bg-linen relative block h-16 w-24 shrink-0 overflow-hidden rounded-md border">
      <Image src={image.url} alt="" fill sizes="96px" className="object-cover" style={{ objectPosition: image.focus }} />
    </span>
  );
}

function ImageField({ label, value, onChange, nullable, media, error }: { label: string; value: CmsImage | null; onChange: (v: CmsImage | null) => void; nullable: boolean; media: MediaItem[]; error?: string }) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-medium">{label}{nullable && <span className="text-muted-foreground font-normal"> (facultatif)</span>}</legend>
      {value ? (
        <div className="flex items-start gap-3">
          <Thumb image={value} />
          <div className="flex-1 space-y-2">
            <Input aria-label={`${label} : texte alternatif`} value={value.alt} maxLength={200} onChange={(e) => onChange({ ...value, alt: e.target.value })} />
            <div className="flex gap-1">
              <MediaPicker media={media} onPick={onChange} trigger={<Button type="button" variant="outline" size="sm">Changer</Button>} />
              {nullable && <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>Retirer</Button>}
            </div>
          </div>
        </div>
      ) : (
        <MediaPicker media={media} onPick={onChange} trigger={<Button type="button" variant="outline" size="sm">Choisir une image</Button>} />
      )}
      {error && <p className="text-destructive text-sm">{error}</p>}
    </fieldset>
  );
}

function BlockFields({ block, onChange, errors, opts }: { block: Loose; onChange: (b: Loose) => void; errors: (key: string) => string | undefined; opts: EditorOptions }) {
  const set = (key: string, value: unknown) => onChange({ ...block, [key]: value });
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {[...FIELDS[block.type as BlockType], ANCHOR].filter((f) => !f.when || f.when(block)).map((f) => {
        const value = block[f.key];
        const err = errors(f.key);
        const wide = ["textarea", "richtext", "image", "optionalImage", "images", "items", "products", "deliveryAreas", "packages"].includes(f.kind) ? "md:col-span-2" : undefined;
        switch (f.kind) {
          case "image":
          case "optionalImage":
            return <div key={f.key} className={wide}><ImageField label={f.label} value={(value as CmsImage | null) ?? null} nullable={f.kind === "optionalImage"} onChange={(v) => set(f.key, v)} media={opts.media} error={err ?? errors(`${f.key}.alt`) ?? errors(`${f.key}.url`)} /></div>;
          case "images": {
            const list = (value as CmsImage[]) ?? [];
            return (
              <fieldset key={f.key} className={`${wide} space-y-2`}>
                <legend className="text-sm font-medium">{f.label}</legend>
                <ul className="flex flex-wrap gap-3">
                  {list.map((img, i) => (
                    <li key={i} className="w-24 space-y-1">
                      <Thumb image={img} />
                      <Button type="button" variant="ghost" size="sm" className="w-full" onClick={() => set(f.key, list.filter((_, j) => j !== i))} aria-label={`Retirer ${img.alt}`}><X /> Retirer</Button>
                    </li>
                  ))}
                </ul>
                <MediaPicker media={opts.media} onPick={(img) => set(f.key, [...list, img])} trigger={<Button type="button" variant="outline" size="sm"><Plus /> Ajouter une image</Button>} />
                {err && <p className="text-destructive text-sm">{err}</p>}
              </fieldset>
            );
          }
          case "items": {
            const items = (value as { title: string; text: string; icon: string }[]) ?? [];
            const setItem = (i: number, patch: object) => set(f.key, items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
            return (
              <fieldset key={f.key} className={`${wide} space-y-2`}>
                <legend className="text-sm font-medium">{f.label}</legend>
                {items.map((it, i) => (
                  <div key={i} className="grid gap-2 sm:grid-cols-[1fr_2fr_9rem_auto]">
                    <Input aria-label={`Élément ${i + 1} : titre`} placeholder="Titre" value={it.title} onChange={(e) => setItem(i, { title: e.target.value })} aria-invalid={!!errors(`${f.key}.${i}.title`)} />
                    <Input aria-label={`Élément ${i + 1} : texte`} placeholder="Texte" value={it.text} onChange={(e) => setItem(i, { text: e.target.value })} />
                    <select aria-label={`Élément ${i + 1} : icône`} value={it.icon} onChange={(e) => setItem(i, { icon: e.target.value })} className={selectCls}>
                      {FEATURE_ICONS.map((icon) => <option key={icon} value={icon}>{icon}</option>)}
                    </select>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={`Supprimer l'élément ${i + 1}`} onClick={() => set(f.key, items.filter((_, j) => j !== i))}><Trash2 /></Button>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" onClick={() => set(f.key, [...items, { title: "", text: "", icon: "check" }])}><Plus /> Ajouter un élément</Button>
                {err && <p className="text-destructive text-sm">{err}</p>}
              </fieldset>
            );
          }
          case "products": {
            const ids = (value as string[]) ?? [];
            const name = (id: string) => opts.products.find((p) => p.id === id)?.name ?? "Produit retiré du catalogue";
            return (
              <fieldset key={f.key} className={`${wide} space-y-2`}>
                <legend className="text-sm font-medium">{f.label}</legend>
                <ol className="space-y-1 text-sm">
                  {ids.map((id, i) => (
                    <li key={id} className="flex items-center justify-between gap-2 rounded border px-2 py-1">
                      {i + 1}. {name(id)}
                      <Button type="button" variant="ghost" size="icon-sm" aria-label={`Retirer ${name(id)}`} onClick={() => set(f.key, ids.filter((x) => x !== id))}><X /></Button>
                    </li>
                  ))}
                </ol>
                <select aria-label="Ajouter un produit" value="" onChange={(e) => e.target.value && set(f.key, [...ids, e.target.value])} className={selectCls}>
                  <option value="">+ Ajouter un produit…</option>
                  {opts.products.filter((p) => !ids.includes(p.id)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                {err && <p className="text-destructive text-sm">{err}</p>}
              </fieldset>
            );
          }

          case "deliveryAreas": {
            const areas = (value as { city: string; department: string }[]) ?? [];
            const updateArea = (i: number, patch: object) => set(f.key, areas.map((area, j) => j === i ? { ...area, ...patch } : area));
            return (
              <fieldset key={f.key} className={wide ? wide + " space-y-2" : "space-y-2"}>
                <legend className="text-sm font-medium">{f.label}</legend>
                {areas.map((area, i) => (
                  <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                    <Input aria-label={"Ville desservie " + (i + 1)} placeholder="Ville" value={area.city} onChange={(e) => updateArea(i, { city: e.target.value })} />
                    <Input aria-label={"Département de " + (area.city || (i + 1))} placeholder="Département (ex. Yvelines - 78)" value={area.department} onChange={(e) => updateArea(i, { department: e.target.value })} />
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={"Supprimer la zone " + (i + 1)} onClick={() => set(f.key, areas.filter((_, j) => j !== i))}><Trash2 /></Button>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" onClick={() => set(f.key, [...areas, { city: "", department: "" }])}><Plus /> Ajouter une zone</Button>
                {err && <p className="text-destructive text-sm">{err}</p>}
              </fieldset>
            );
          }
          case "packages": {
            const packages = (value as { name: string; description: string; product_ids: string[]; indicative_price: string }[]) ?? [];
            const updatePackage = (i: number, patch: object) => set(f.key, packages.map((item, j) => j === i ? { ...item, ...patch } : item));
            return (
              <fieldset key={f.key} className={wide ? wide + " space-y-4" : "space-y-4"}>
                <legend className="text-sm font-medium">{f.label}</legend>
                {packages.map((item, i) => {
                  const productName = (id: string) => opts.products.find((p) => p.id === id)?.name ?? "Produit indisponible";
                  return (
                    <div key={i} className="space-y-3 rounded-lg border bg-white p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold">Formule {i + 1}</span>
                        <Button type="button" variant="ghost" size="icon-sm" aria-label={"Supprimer la formule " + (i + 1)} onClick={() => set(f.key, packages.filter((_, j) => j !== i))}><Trash2 /></Button>
                      </div>
                      <Input aria-label={"Nom de la formule " + (i + 1)} placeholder="Nom (ex. Formule Mariage)" value={item.name} onChange={(e) => updatePackage(i, { name: e.target.value })} />
                      <Textarea rows={2} aria-label={"Description de la formule " + (i + 1)} placeholder="Description" value={item.description} onChange={(e) => updatePackage(i, { description: e.target.value })} />
                      <Input aria-label={"Prix indicatif de la formule " + (i + 1)} placeholder="Prix indicatif (facultatif, ex. À partir de 250 €)" value={item.indicative_price} onChange={(e) => updatePackage(i, { indicative_price: e.target.value })} />
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-muted-foreground">Produits inclus</p>
                        {item.product_ids.length > 0 && <ul className="space-y-1 text-sm">{item.product_ids.map((id) => <li key={id} className="flex items-center justify-between gap-2 rounded border px-2 py-1">{productName(id)}<Button type="button" variant="ghost" size="icon-sm" aria-label={"Retirer " + productName(id)} onClick={() => updatePackage(i, { product_ids: item.product_ids.filter((x) => x !== id) })}><X /></Button></li>)}</ul>}
                        <select aria-label={"Ajouter un produit à la formule " + (i + 1)} value="" onChange={(e) => e.target.value && updatePackage(i, { product_ids: [...item.product_ids, e.target.value] })} className={selectCls}>
                          <option value="">+ Ajouter un produit du catalogue…</option>
                          {opts.products.filter((p) => !item.product_ids.includes(p.id)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                      </div>
                    </div>
                  );
                })}
                <Button type="button" variant="outline" size="sm" onClick={() => set(f.key, [...packages, { name: "", description: "", product_ids: [], indicative_price: "" }])}><Plus /> Ajouter une formule</Button>
                {err && <p className="text-destructive text-sm">{err}</p>}
              </fieldset>
            );
          }
          case "select":
          case "category":
          case "theme": {
            const options: [string, string][] =
              f.kind === "select" ? f.options! : f.kind === "category" ? opts.categories.map((c) => [c.slug, c.name]) : [["", "Tous les thèmes"], ...opts.themes.map((t): [string, string] => [t, t])];
            return (
              <Field key={f.key} label={f.label} hint={f.hint} error={err}>
                <select value={String(value ?? "")} onChange={(e) => set(f.key, e.target.value)} className={selectCls}>
                  {f.kind === "category" && <option value="">Choisir…</option>}
                  {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </Field>
            );
          }
          case "textarea":
          case "richtext":
            return <Field key={f.key} label={f.label} hint={f.hint} error={err} className={wide}><Textarea rows={f.kind === "richtext" ? 8 : 3} value={String(value ?? "")} onChange={(e) => set(f.key, e.target.value)} /></Field>;
          case "number":
            return <Field key={f.key} label={f.label} hint={f.hint} error={err}><Input type="number" min={1} max={24} value={Number(value ?? 1)} onChange={(e) => set(f.key, Number(e.target.value))} /></Field>;
          default:
            return <Field key={f.key} label={f.label} hint={f.hint} error={err}><Input placeholder={f.kind === "href" ? "/catalogue" : undefined} value={String(value ?? "")} onChange={(e) => set(f.key, e.target.value)} /></Field>;
        }
      })}
    </div>
  );
}

type Props = {
  id: string;
  kind: "page" | "post";
  isHome: boolean;
  initial: PageContent;
  initialSlug: string;
  initialCategoryId: string | null;
  blogCategories: { id: string; name: string }[];
  opts: EditorOptions;
};

export function PageEditor({ id, kind, isHome, initial, initialSlug, initialCategoryId, blogCategories, opts }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [content, setContent] = useState<PageContent>(initial);
  const [slug, setSlug] = useState(initialSlug);
  const [categoryId, setCategoryId] = useState(initialCategoryId ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const [newType, setNewType] = useState<BlockType>("text");
  const [scheduleAt, setScheduleAt] = useState("");
  const [addedId, setAddedId] = useState<string>();

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const patch = (p: Partial<PageContent>) => {
    setContent((c) => ({ ...c, ...p }));
    setDirty(true);
  };
  const setBlocks = (blocks: Block[]) => patch({ blocks });
  const move = (i: number, d: -1 | 1) => {
    const next = [...content.blocks];
    if (i + d < 0 || i + d >= next.length) return;
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setBlocks(next);
  };

  async function save() {
    const result = await savePageDraft(id, { meta: { slug, category_id: categoryId || null }, content });
    setErrors(result.ok ? {} : (result.fieldErrors ?? {}));
    if (!result.ok) {
      toast.error(result.error);
      return false;
    }
    setDirty(false);
    return true;
  }

  const run = (publish: boolean, at?: string) =>
    start(async () => {
      if (!(await save())) return;
      if (!publish) {
        toast.success("Brouillon enregistré");
        router.refresh();
        return;
      }
      const result = await publishPage(id, at ? new Date(at).toISOString() : null);
      if (result.ok) {
        toast.success(result.message);
        setScheduleAt("");
      } else toast.error(result.error);
      router.refresh();
    });

  const blockErrors = (i: number) => (key: string) => errors[`blocks.${i}.${key}`];
  const blockHasError = (i: number) => Object.keys(errors).some((k) => k.startsWith(`blocks.${i}.`));

  return (
    <div className="space-y-6">
      <div className="bg-background/95 sticky top-16 z-20 -mx-1 flex flex-wrap items-center gap-2 border-b px-1 py-3 backdrop-blur">
        <Button type="button" variant="outline" disabled={pending} onClick={() => run(false)}>{pending ? "Enregistrement…" : "Enregistrer le brouillon"}</Button>
        <Button asChild type="button" variant="ghost">
          <Link href={`/apercu/${id}`} target="_blank" onClick={(e) => { if (dirty) { e.preventDefault(); toast.info("Enregistrez le brouillon avant de l'afficher en aperçu."); } }}><Eye /> Aperçu</Link>
        </Button>
        <Button type="button" disabled={pending} onClick={() => run(true)}><Send /> Publier maintenant</Button>
        <div className="flex items-center gap-2">
          <label htmlFor="schedule-at" className="text-muted-foreground text-sm">ou le</label>
          <Input id="schedule-at" type="datetime-local" className="w-52" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} />
          <Button type="button" variant="outline" disabled={pending || !scheduleAt} onClick={() => run(true, scheduleAt)}>Programmer</Button>
        </div>
        {dirty && <span className="text-brass-deep ml-auto text-sm" role="status">Modifications non enregistrées</span>}
      </div>

      <section className="grid gap-4 rounded-lg border bg-white p-5 md:grid-cols-2">
        <h2 className="font-sans text-base font-semibold md:col-span-2">Informations et référencement</h2>
        <Field label="Titre" error={errors.title}><Input value={content.title} maxLength={160} onChange={(e) => patch({ title: e.target.value })} /></Field>
        <Field label="Adresse de la page" hint={isHome ? "La page d'accueil reste à l'adresse /." : kind === "post" ? `/blog/${slug}` : `/${slug}`} error={errors.slug}>
          <Input value={isHome ? "/" : slug} disabled={isHome} onChange={(e) => { setSlug(e.target.value); setDirty(true); }} />
        </Field>
        <Field label="Description (moteurs de recherche et partage)" optional className="md:col-span-2" hint="150 à 160 caractères conseillés." error={errors.description}>
          <Textarea rows={2} maxLength={300} value={content.description} onChange={(e) => patch({ description: e.target.value })} />
        </Field>
        {kind === "post" && (
          <>
            <Field label="Chapô (résumé affiché en tête et dans la liste)" optional className="md:col-span-2" error={errors.excerpt}>
              <Textarea rows={3} maxLength={500} value={content.excerpt} onChange={(e) => patch({ excerpt: e.target.value })} />
            </Field>
            <Field label="Catégorie du blog" optional>
              <select value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setDirty(true); }} className={selectCls}>
                <option value="">Aucune</option>
                {blogCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
          </>
        )}
        <div className="md:col-span-2">
          <ImageField label={kind === "post" ? "Image de couverture et de partage" : "Image de partage (réseaux sociaux)"} value={content.image} nullable onChange={(image) => patch({ image })} media={opts.media} error={errors["image.alt"] ?? errors["image.url"]} />
        </div>
      </section>

      <section aria-labelledby="blocks-title" className="space-y-3">
        <h2 id="blocks-title" className="font-sans text-base font-semibold">Blocs de la page ({content.blocks.length})</h2>
        {content.blocks.length === 0 && <p className="text-muted-foreground rounded-lg border border-dashed bg-white p-6 text-center text-sm">Aucun bloc : ajoutez-en un ci-dessous.</p>}
        {content.blocks.map((block, i) => (
          <details key={block.id} open={blockHasError(i) || block.id === addedId || undefined} className="group rounded-lg border bg-white open:shadow-sm">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3">
              <span className="text-muted-foreground w-6 text-sm">{i + 1}.</span>
              <span className="font-medium">{BLOCK_LABELS[block.type]}</span>
              <span className="text-muted-foreground truncate text-sm">{"title" in block && block.title ? `· ${block.title.replace(/\*/g, "")}` : ""}</span>
              {blockHasError(i) && <span className="text-destructive text-sm">· à corriger</span>}
              <span className="ml-auto flex gap-1" onClick={(e) => e.preventDefault()}>
                <Button type="button" variant="ghost" size="icon-sm" aria-label={`Monter le bloc ${i + 1}`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
                <Button type="button" variant="ghost" size="icon-sm" aria-label={`Descendre le bloc ${i + 1}`} disabled={i === content.blocks.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
                <Button type="button" variant="ghost" size="icon-sm" aria-label={`Supprimer le bloc ${i + 1}`} onClick={() => { if (confirm("Supprimer ce bloc ?")) setBlocks(content.blocks.filter((_, j) => j !== i)); }}><Trash2 className="text-destructive" /></Button>
              </span>
            </summary>
            <div className="border-t p-4">
              <BlockFields block={block as unknown as Loose} onChange={(b) => setBlocks(content.blocks.map((x, j) => (j === i ? (b as unknown as Block) : x)))} errors={blockErrors(i)} opts={opts} />
            </div>
          </details>
        ))}
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed bg-white p-4">
          <label htmlFor="new-block" className="text-sm font-medium">Ajouter un bloc</label>
          <select id="new-block" value={newType} onChange={(e) => setNewType(e.target.value as BlockType)} className="border-input h-9 rounded-md border bg-white px-2 text-sm">
            {(Object.keys(BLOCK_LABELS) as BlockType[]).map((t) => <option key={t} value={t}>{BLOCK_LABELS[t]}</option>)}
          </select>
          <Button type="button" variant="outline" onClick={() => { const block = emptyBlock(newType); setAddedId(block.id); setBlocks([...content.blocks, block]); }}><Plus /> Ajouter</Button>
        </div>
      </section>
    </div>
  );
}
