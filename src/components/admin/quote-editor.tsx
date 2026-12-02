"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Plus, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { saveQuote, sendQuote } from "@/app/actions/admin-ops";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { lineBilledDays, centsToEurosInput, eurosToCents, formatDays, formatEuros, lineTotalCents, quoteTotals, rentalDays, type DurationGrid } from "@/lib/pricing";
import type { QuoteInput } from "@/lib/validation";

// billed: stored billed days, kept on issued quotes so they show what the customer received.
type Line = { key: string; product_id: string | null; label: string; quantity: string; price: string; days: string; billed?: number };
type Initial = Omit<QuoteInput, "lines"> & { lines: (QuoteInput["lines"][number] & { billed_days?: number | null })[] };
// shortcut: only active products are listed, so a line of an inactive non-degressive product previews with the grid; the saved total (DB trigger) is right.
type Product = { id: string; name: string; daily_price_cents: number; degressive_pricing?: boolean; weekend_pricing?: boolean };

const toInt = (v: string) => (/^\d+$/.test(v.trim()) ? Number(v) : NaN);

export function QuoteEditor({ quoteId, initial, products, editable, grid, lockedMessage }: { quoteId: string; initial: Initial; products: Product[]; editable: boolean; grid: DurationGrid; lockedMessage: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [header, setHeader] = useState({
    valid_until: initial.valid_until,
    start_date: initial.start_date,
    end_date: initial.end_date,
    delivery: centsToEurosInput(initial.delivery_fee_cents),
    discount: centsToEurosInput(initial.discount_cents),
    extra: centsToEurosInput(initial.extra_fees_cents),
    extra_fees_label: initial.extra_fees_label,
    conditions: initial.conditions,
    notes: initial.notes,
  });
  const [lines, setLines] = useState<Line[]>(
    initial.lines.map((l) => ({
      key: crypto.randomUUID(),
      product_id: l.product_id,
      label: l.label,
      quantity: String(l.quantity),
      price: centsToEurosInput(l.unit_price_cents),
      days: String(l.days),
      billed: editable ? undefined : (l.billed_days ?? l.days),
    })),
  );
  const [picker, setPicker] = useState("");
  const degressive = (productId: string | null) => products.find((x) => x.id === productId)?.degressive_pricing !== false;
  const weekend = (productId: string | null) => products.find((x) => x.id === productId)?.weekend_pricing === true;
  const periodDays = rentalDays(header.start_date, header.end_date) ?? 1;

  const parsedLines = lines.map((l) => ({
    product_id: l.product_id,
    label: l.label.trim(),
    quantity: toInt(l.quantity),
    unit_price_cents: eurosToCents(l.price) ?? NaN,
    days: toInt(l.days),
  }));
  const money = (v: string) => eurosToCents(v || "0") ?? NaN;
  const payload = {
    valid_until: header.valid_until,
    start_date: header.start_date,
    end_date: header.end_date,
    delivery_fee_cents: money(header.delivery),
    discount_cents: money(header.discount),
    extra_fees_cents: money(header.extra),
    extra_fees_label: header.extra_fees_label,
    conditions: header.conditions,
    notes: header.notes,
    lines: parsedLines,
  };
  const valid = parsedLines.every((l) => l.label && l.quantity > 0 && Number.isFinite(l.unit_price_cents) && l.days > 0) &&
    [payload.delivery_fee_cents, payload.discount_cents, payload.extra_fees_cents].every(Number.isFinite);
  const totals = valid
    ? quoteTotals({
        lines: parsedLines.map((l, i) => ({ quantity: l.quantity, unitPriceCents: l.unit_price_cents, days: l.days, billed: lines[i].billed, degressive: degressive(l.product_id), weekend: weekend(l.product_id) })),
        deliveryFeeCents: payload.delivery_fee_cents,
        extraFeesCents: payload.extra_fees_cents,
        discountCents: payload.discount_cents,
        grid,
      })
    : null;

  const update = (key: string, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  function addProduct() {
    const product = products.find((p) => p.id === picker);
    if (!product) return;
    setLines((ls) => [...ls, { key: crypto.randomUUID(), product_id: product.id, label: product.name, quantity: "1", price: centsToEurosInput(product.daily_price_cents), days: String(periodDays) }]);
    setPicker("");
  }

  function save(thenSend: boolean) {
    start(async () => {
      const result = await saveQuote(quoteId, payload);
      if (!result.ok) {
        toast.error(Object.values(result.fieldErrors ?? {})[0] ?? result.error);
        return;
      }
      if (thenSend) {
        const sent = await sendQuote(quoteId);
        if (!sent.ok) {
          toast.error(sent.error);
          return;
        }
        toast.success(sent.message);
      } else toast.success(result.message);
      router.refresh();
    });
  }

  const field = "border-input h-9 w-full rounded-md border bg-white px-2 text-sm disabled:bg-muted";

  return (
    <fieldset disabled={!editable || pending} className="space-y-6">
      {!editable && <p className="bg-linen rounded-md p-3 text-sm">{lockedMessage}</p>}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5"><Label htmlFor="q-start">Début de location</Label><Input id="q-start" type="date" value={header.start_date} onChange={(e) => setHeader({ ...header, start_date: e.target.value })} /></div>
        <div className="space-y-1.5"><Label htmlFor="q-end">Fin de location</Label><Input id="q-end" type="date" value={header.end_date} onChange={(e) => setHeader({ ...header, end_date: e.target.value })} /></div>
        <div className="space-y-1.5"><Label htmlFor="q-valid">Valable jusqu&apos;au</Label><Input id="q-valid" type="date" value={header.valid_until} onChange={(e) => setHeader({ ...header, valid_until: e.target.value })} /></div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="text-muted-foreground border-b text-left">
              <th className="py-2 pr-2 font-medium">Désignation</th>
              <th className="w-20 py-2 pr-2 font-medium">Qté</th>
              <th className="w-28 py-2 pr-2 font-medium">P.U. / jour (€)</th>
              <th className="w-20 py-2 pr-2 font-medium">Jours</th>
              <th className="w-28 py-2 pr-2 text-right font-medium">Total</th>
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => {
              const p = parsedLines[i];
              const billed = l.billed ?? (p.days > 0 ? lineBilledDays(p.days, grid, degressive(p.product_id), weekend(p.product_id)) : NaN);
              const lineTotal = lineTotalCents(p.quantity, p.unit_price_cents, billed);
              return (
                <tr key={l.key} className="border-b">
                  <td className="py-2 pr-2"><input aria-label={`Désignation ligne ${i + 1}`} className={field} value={l.label} onChange={(e) => update(l.key, { label: e.target.value })} /></td>
                  <td className="py-2 pr-2"><input aria-label={`Quantité ligne ${i + 1}`} inputMode="numeric" className={field} value={l.quantity} onChange={(e) => update(l.key, { quantity: e.target.value })} /></td>
                  <td className="py-2 pr-2"><input aria-label={`Prix unitaire ligne ${i + 1}`} inputMode="decimal" className={field} value={l.price} onChange={(e) => update(l.key, { price: e.target.value })} /></td>
                  <td className="py-2 pr-2"><input aria-label={`Jours ligne ${i + 1}`} inputMode="numeric" className={field} value={l.days} onChange={(e) => update(l.key, { days: e.target.value })} /></td>
                  <td className="py-2 pr-2 text-right whitespace-nowrap">
                    {Number.isFinite(lineTotal) ? formatEuros(lineTotal) : "—"}
                    {billed < p.days && <span className="text-muted-foreground block text-xs">{formatDays(billed)} j facturés</span>}
                  </td>
                  <td className="py-2"><Button type="button" size="icon-sm" variant="ghost" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} aria-label={`Retirer la ligne ${i + 1}`}><Trash2 className="text-destructive" /></Button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-64 flex-1 space-y-1.5">
          <Label htmlFor="q-product">Ajouter un produit du catalogue</Label>
          <select id="q-product" value={picker} onChange={(e) => setPicker(e.target.value)} className={field}>
            <option value="">Choisir un produit…</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name} — {formatEuros(p.daily_price_cents)}{p.weekend_pricing ? "/week-end" : "/j"}</option>)}
          </select>
        </div>
        <Button type="button" variant="outline" onClick={addProduct} disabled={!picker}><Plus /> Ajouter</Button>
        <Button type="button" variant="ghost" onClick={() => setLines((ls) => [...ls, { key: crypto.randomUUID(), product_id: null, label: "", quantity: "1", price: "0,00", days: "1" }])}>
          <Plus /> Ligne libre
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5"><Label htmlFor="q-delivery">Frais de livraison (€)</Label><Input id="q-delivery" inputMode="decimal" value={header.delivery} onChange={(e) => setHeader({ ...header, delivery: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="q-discount">Remise (€)</Label><Input id="q-discount" inputMode="decimal" value={header.discount} onChange={(e) => setHeader({ ...header, discount: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="q-extra">Frais supplémentaires (€)</Label><Input id="q-extra" inputMode="decimal" value={header.extra} onChange={(e) => setHeader({ ...header, extra: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="q-extra-label">Libellé des frais</Label><Input id="q-extra-label" placeholder="Installation, nettoyage…" value={header.extra_fees_label} onChange={(e) => setHeader({ ...header, extra_fees_label: e.target.value })} /></div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="q-notes">Notes (visibles sur le devis)</Label><Textarea id="q-notes" rows={3} value={header.notes} onChange={(e) => setHeader({ ...header, notes: e.target.value })} /></div>
          <div className="space-y-1.5"><Label htmlFor="q-conditions">Conditions de location</Label><Textarea id="q-conditions" rows={5} value={header.conditions} onChange={(e) => setHeader({ ...header, conditions: e.target.value })} /></div>
        </div>
        <div className="bg-muted h-fit space-y-2 rounded-lg p-5 text-sm">
          {totals ? (
            <>
              <div className="flex justify-between"><span>Sous-total</span><span>{formatEuros(totals.subtotalCents)}</span></div>
              <div className="flex justify-between"><span>Livraison</span><span>{formatEuros(payload.delivery_fee_cents)}</span></div>
              <div className="flex justify-between"><span>{header.extra_fees_label || "Frais supplémentaires"}</span><span>{formatEuros(payload.extra_fees_cents)}</span></div>
              <div className="flex justify-between"><span>Remise</span><span>− {formatEuros(payload.discount_cents)}</span></div>
              <div className={`flex justify-between border-t pt-2 text-lg font-semibold ${totals.totalCents < 0 ? "text-destructive" : ""}`}>
                <span>Total</span><span>{formatEuros(totals.totalCents)}</span>
              </div>
              {totals.totalCents < 0 && <p className="text-destructive text-xs">La remise dépasse le total.</p>}
            </>
          ) : (
            <p className="text-destructive">Vérifiez les montants : nombres positifs, 2 décimales maximum.</p>
          )}
        </div>
      </div>

      {editable && (
        <div className="flex flex-wrap gap-3 border-t pt-5">
          <Button type="button" size="lg" variant="dark" disabled={!valid || pending} onClick={() => save(false)}>Enregistrer le brouillon</Button>
          <Button type="button" size="lg" disabled={!valid || pending || lines.length === 0} onClick={() => save(true)}>
            <Send /> Enregistrer et envoyer au client
          </Button>
        </div>
      )}
    </fieldset>
  );
}
