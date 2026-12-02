"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import { ChevronDown, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { bulkDeleteCategories, bulkDeleteProducts, bulkUpdateCategories, bulkUpdateProducts } from "@/app/actions/admin-catalog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/lib/errors";

type Selection = { selected: Set<string>; set: (ids: string[], on: boolean) => void; clear: () => void };
const SelectionContext = createContext<Selection | null>(null);

function useSelection() {
  const ctx = useContext(SelectionContext);
  if (!ctx) throw new Error("BulkSelectionProvider manquant");
  return ctx;
}

/** Holds the rows checked in an admin table. Give it a `key` that changes with the page/filters to reset the selection. */
export function BulkSelectionProvider({ children }: { children: ReactNode }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const set = (ids: string[], on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  return <SelectionContext.Provider value={{ selected, set, clear: () => setSelected(new Set()) }}>{children}</SelectionContext.Provider>;
}

const checkbox = "size-4 cursor-pointer accent-[#c7a45b] align-middle";

export function SelectAllCheckbox({ ids, label = "Tout sélectionner" }: { ids: string[]; label?: string }) {
  const { selected, set } = useSelection();
  const count = ids.filter((id) => selected.has(id)).length;
  return (
    <label className="-m-2 inline-flex p-2">
      <input
        type="checkbox"
        className={checkbox}
        aria-label={label}
        disabled={!ids.length}
        checked={ids.length > 0 && count === ids.length}
        ref={(el) => { if (el) el.indeterminate = count > 0 && count < ids.length; }}
        onChange={(e) => set(ids, e.target.checked)}
      />
    </label>
  );
}

export function RowCheckbox({ id, label }: { id: string; label: string }) {
  const { selected, set } = useSelection();
  return (
    // The padded label gives the small box a finger-sized hit area.
    <label className="-m-2 inline-flex p-3">
      <input type="checkbox" className={checkbox} aria-label={`Sélectionner ${label}`} checked={selected.has(id)} onChange={(e) => set([id], e.target.checked)} />
    </label>
  );
}

/** Runs a bulk Server Action with toast feedback; on success clears the selection and refreshes the page. */
function useBulkRun() {
  const router = useRouter();
  const { clear } = useSelection();
  const [pending, start] = useTransition();
  const run = (action: () => Promise<ActionResult>, onDone?: () => void) =>
    start(async () => {
      const result = await action();
      if (!result.ok) {
        toast.error(result.error);
        router.refresh(); // some rows may have changed before the error
        return;
      }
      toast.success(result.message);
      clear();
      onDone?.();
      router.refresh();
    });
  return { pending, run };
}

/** Sticky bar shown while rows are selected; the right padding keeps it clear of the floating Eric button. */
function BulkBar({ children }: { children: ReactNode }) {
  const { selected, clear } = useSelection();
  if (!selected.size) return null;
  return (
    <div
      role="region"
      aria-label="Actions groupées"
      className="sticky bottom-0 z-20 -mx-1 mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#e6e0d5] bg-[#fffefa]/95 p-2 pr-[4.5rem] pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-lg backdrop-blur transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:translate-y-2 starting:opacity-0"
    >
      <p className="flex-1 px-2 text-sm font-semibold text-[#29261f] sm:flex-none" aria-live="polite">{selected.size} sélectionné{selected.size > 1 ? "s" : ""}</p>
      {/* Phones: count and close on the first line, actions below. */}
      <div className="order-last flex w-full flex-wrap gap-2 sm:order-none sm:ml-auto sm:w-auto">{children}</div>
      <Button variant="ghost" size="icon" className="size-10" aria-label="Désélectionner tout" onClick={clear}><X /></Button>
    </div>
  );
}

const field = "border-input h-11 w-full rounded-lg border bg-[#fffefa] px-3 text-sm shadow-sm";

function FormDialog({ open, onOpenChange, title, description, pending, onSubmit, submitLabel, destructive, children }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  pending: boolean;
  onSubmit: () => void;
  submitLabel: string;
  destructive?: boolean;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!pending) onOpenChange(next); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>
          {children}
          <DialogFooter>
            <Button type="button" variant="ghost" disabled={pending} onClick={() => onOpenChange(false)}>Annuler</Button>
            <Button type="submit" variant={destructive ? "destructive" : "default"} disabled={pending}>{pending ? "En cours…" : submitLabel}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ConfirmDelete({ open, onOpenChange, title, description, onConfirm }: { open: boolean; onOpenChange: (open: boolean) => void; title: string; description: string; onConfirm: () => void }) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Annuler</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Supprimer</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// ------------------------------------------------------------------ products
export function ProductBulkBar({ categories }: { categories: { id: string; name: string }[] }) {
  const { selected } = useSelection();
  const { pending, run } = useBulkRun();
  const [mode, setMode] = useState<"category" | "price" | "delete" | null>(null);
  const [categoryId, setCategoryId] = useState("");
  const [priceMode, setPriceMode] = useState<"percent" | "amount" | "set">("percent");
  const [priceValue, setPriceValue] = useState("");
  const ids = [...selected];
  const n = ids.length;
  const close = () => setMode(null);
  const update = (change: unknown) => run(() => bulkUpdateProducts(ids, change), close);
  const price = Number(priceValue.replace(",", "."));

  return (
    <>
      <BulkBar>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="h-10" disabled={pending}>Modifier <ChevronDown /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuItem onSelect={() => setMode("category")}>Changer la catégorie…</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setMode("price")}>Ajuster les prix…</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => update({ kind: "active", value: true })}>Activer (visible sur le site)</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => update({ kind: "active", value: false })}>Désactiver (masqué)</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => update({ kind: "featured", value: true })}>Mettre en avant</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => update({ kind: "featured", value: false })}>Retirer de la mise en avant</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button variant="outline" className="text-destructive h-10" disabled={pending} onClick={() => setMode("delete")}><Trash2 /> Supprimer</Button>
      </BulkBar>

      <FormDialog
        open={mode === "category"}
        onOpenChange={(o) => setMode(o ? "category" : null)}
        title={`Changer la catégorie de ${n} produit${n > 1 ? "s" : ""}`}
        pending={pending}
        submitLabel="Appliquer"
        onSubmit={() => (categoryId ? update({ kind: "category", categoryId }) : toast.error("Choisissez une catégorie."))}
      >
        <label htmlFor="bulk-category" className="text-sm font-medium">Nouvelle catégorie</label>
        <select id="bulk-category" className={field} value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
          <option value="">Choisir…</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </FormDialog>

      <FormDialog
        open={mode === "price"}
        onOpenChange={(o) => setMode(o ? "price" : null)}
        title={`Ajuster le prix / jour de ${n} produit${n > 1 ? "s" : ""}`}
        description="Valeur négative pour baisser. Les prix sont arrondis au centime et jamais négatifs."
        pending={pending}
        submitLabel="Appliquer"
        onSubmit={() => (priceValue.trim() && Number.isFinite(price) ? update({ kind: "price", mode: priceMode, value: price }) : toast.error("Saisissez une valeur."))}
      >
        <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
          <div className="space-y-1.5">
            <label htmlFor="bulk-price-mode" className="text-sm font-medium">Type d&apos;ajustement</label>
            <select id="bulk-price-mode" className={field} value={priceMode} onChange={(e) => setPriceMode(e.target.value as typeof priceMode)}>
              <option value="percent">Variation en % (ex. 10 ou -5)</option>
              <option value="amount">Variation en € (ex. 2 ou -1,5)</option>
              <option value="set">Nouveau prix fixe en €</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="bulk-price-value" className="text-sm font-medium">{priceMode === "percent" ? "%" : "€"}</label>
            <Input id="bulk-price-value" className="h-11" inputMode="decimal" autoComplete="off" value={priceValue} onChange={(e) => setPriceValue(e.target.value)} required />
          </div>
        </div>
      </FormDialog>

      <ConfirmDelete
        open={mode === "delete"}
        onOpenChange={(o) => setMode(o ? "delete" : null)}
        title={`Supprimer ${n} produit${n > 1 ? "s" : ""} ?`}
        description="Suppression définitive, images comprises. Les produits déjà loués sont conservés et désactivés pour garder l'historique des locations."
        onConfirm={() => run(() => bulkDeleteProducts(ids), close)}
      />
    </>
  );
}

// ------------------------------------------------------------------ categories
export function CategoryBulkBar({ parents, categories }: { parents: { id: string; label: string }[]; categories: { id: string; label: string }[] }) {
  const { selected } = useSelection();
  const { pending, run } = useBulkRun();
  const [mode, setMode] = useState<"parent" | "delete" | null>(null);
  const [parentId, setParentId] = useState("");
  const [reassignTo, setReassignTo] = useState("");
  const ids = [...selected];
  const n = ids.length;
  const close = () => setMode(null);
  const update = (change: unknown) => run(() => bulkUpdateCategories(ids, change), close);

  return (
    <>
      <BulkBar>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="h-10" disabled={pending}>Modifier <ChevronDown /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuItem onSelect={() => setMode("parent")}>Changer la catégorie parente…</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => update({ kind: "active", value: true })}>Afficher sur le site</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => update({ kind: "active", value: false })}>Masquer</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button variant="outline" className="text-destructive h-10" disabled={pending} onClick={() => setMode("delete")}><Trash2 /> Supprimer</Button>
      </BulkBar>

      <FormDialog
        open={mode === "parent"}
        onOpenChange={(o) => setMode(o ? "parent" : null)}
        title={`Déplacer ${n} catégorie${n > 1 ? "s" : ""}`}
        description="Trois niveaux au maximum : une catégorie qui ne tient pas sous la nouvelle parente reste à sa place."
        pending={pending}
        submitLabel="Déplacer"
        onSubmit={() => update({ kind: "parent", parentId: parentId || null })}
      >
        <label htmlFor="bulk-parent" className="text-sm font-medium">Catégorie parente</label>
        <select id="bulk-parent" className={field} value={parentId} onChange={(e) => setParentId(e.target.value)}>
          <option value="">Aucune (niveau principal)</option>
          {parents.filter((p) => !selected.has(p.id)).map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </FormDialog>

      <FormDialog
        open={mode === "delete"}
        onOpenChange={(o) => setMode(o ? "delete" : null)}
        title={`Supprimer ${n} catégorie${n > 1 ? "s" : ""} ?`}
        description="Suppression définitive. Une catégorie dont des sous-catégories ne sont pas sélectionnées est conservée. Les produits rattachés doivent être déplacés vers une autre catégorie."
        pending={pending}
        submitLabel="Supprimer"
        destructive
        onSubmit={() => run(() => bulkDeleteCategories(ids, reassignTo || null), close)}
      >
        <label htmlFor="bulk-reassign" className="text-sm font-medium">Déplacer les produits rattachés vers</label>
        <select id="bulk-reassign" className={field} value={reassignTo} onChange={(e) => setReassignTo(e.target.value)}>
          <option value="">Aucune (refuser s&apos;il y a des produits)</option>
          {categories.filter((c) => !selected.has(c.id)).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      </FormDialog>
    </>
  );
}
