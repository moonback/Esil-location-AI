"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/errors";

type Value = string | number | boolean;
export type RecordField = { name: string; label: string; type: "text" | "textarea" | "number" | "date" | "checkbox" | "select"; hint?: string; options?: [string, string][]; list?: string[] };

/** Small create/edit dialog for flat records (FAQ entries, testimonials); validation and errors come from the server action. */
export function RecordDialog({ title, fields, defaults, action, trigger }: { title: string; fields: RecordField[]; defaults: Record<string, Value>; action: (values: Record<string, Value>) => Promise<ActionResult>; trigger: ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(defaults);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const set = (name: string, v: Value) => setValues((s) => ({ ...s, [name]: v }));

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) { setValues(defaults); setErrors({}); } }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <form
          noValidate
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const result = await action(values);
              if (!result.ok) {
                setErrors(result.fieldErrors ?? {});
                toast.error(result.error);
                return;
              }
              toast.success(result.message);
              setOpen(false);
              router.refresh();
            });
          }}
        >
          {fields.map((f) =>
            f.type === "checkbox" ? (
              <label key={f.name} className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 accent-[var(--brass)]" checked={values[f.name] === true} onChange={(e) => set(f.name, e.target.checked)} /> {f.label}
              </label>
            ) : (
              <Field key={f.name} label={f.label} hint={f.hint} error={errors[f.name]}>
                {f.type === "textarea" ? (
                  <Textarea rows={5} value={String(values[f.name] ?? "")} onChange={(e) => set(f.name, e.target.value)} />
                ) : f.type === "select" ? (
                  <select value={String(values[f.name] ?? "")} onChange={(e) => set(f.name, e.target.value)} className="border-input h-9 w-full rounded-md border bg-white px-2 text-sm">
                    {f.options!.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                ) : (
                  <Input
                    type={f.type}
                    list={f.list ? `${f.name}-list` : undefined}
                    value={String(values[f.name] ?? "")}
                    onChange={(e) => set(f.name, f.type === "number" ? Number(e.target.value) : e.target.value)}
                  />
                )}
              </Field>
            ),
          )}
          {fields.filter((f) => f.list).map((f) => <datalist key={f.name} id={`${f.name}-list`}>{f.list!.map((v) => <option key={v} value={v} />)}</datalist>)}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Annuler</Button>
            <Button type="submit" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
