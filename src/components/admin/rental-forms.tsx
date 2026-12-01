"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { updateRental, updateRentalItem } from "@/app/actions/admin-ops";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function RentalDetailsForm({ id, defaults, datesEditable }: { id: string; defaults: { start_date: string; end_date: string; delivery_address: string; notes: string }; datesEditable: boolean }) {
  const [values, setValues] = useState(defaults);
  const [pending, start] = useTransition();
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const result = await updateRental(id, values);
          if (result.ok) toast.success(result.message);
          else toast.error(Object.values(result.fieldErrors ?? {})[0] ?? result.error);
        });
      }}
    >
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5"><Label htmlFor="r-start">Date de départ</Label><Input id="r-start" type="date" disabled={!datesEditable} value={values.start_date} onChange={(e) => setValues({ ...values, start_date: e.target.value })} /></div>
        <div className="space-y-1.5"><Label htmlFor="r-end">Date de retour</Label><Input id="r-end" type="date" disabled={!datesEditable} value={values.end_date} onChange={(e) => setValues({ ...values, end_date: e.target.value })} /></div>
      </div>
      {!datesEditable && <p className="text-muted-foreground text-xs">Les dates ne sont plus modifiables après la livraison.</p>}
      <div className="space-y-1.5"><Label htmlFor="r-addr">Adresse de livraison</Label><Input id="r-addr" value={values.delivery_address} onChange={(e) => setValues({ ...values, delivery_address: e.target.value })} /></div>
      <div className="space-y-1.5"><Label htmlFor="r-notes">Notes (préparation, livraison, retour)</Label><Textarea id="r-notes" rows={4} value={values.notes} onChange={(e) => setValues({ ...values, notes: e.target.value })} /></div>
      <Button type="submit" variant="dark" disabled={pending}>Enregistrer</Button>
    </form>
  );
}

export function RentalItemQuantity({ itemId, quantity, label }: { itemId: string; quantity: number; label: string }) {
  const [value, setValue] = useState(String(quantity));
  const [pending, start] = useTransition();
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const result = await updateRentalItem(itemId, Number(value));
          if (result.ok) toast.success(result.message);
          else {
            toast.error(result.error);
            setValue(String(quantity));
          }
        });
      }}
    >
      <label htmlFor={`qty-${itemId}`} className="sr-only">Quantité pour {label}</label>
      <Input id={`qty-${itemId}`} type="number" min={1} className="h-8 w-20" value={value} onChange={(e) => setValue(e.target.value)} />
      {value !== String(quantity) && <Button type="submit" size="sm" disabled={pending}>OK</Button>}
    </form>
  );
}
