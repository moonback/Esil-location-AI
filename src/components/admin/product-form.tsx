"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useController, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import { saveProduct } from "@/app/actions/admin-catalog";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RichTextEditor } from "@/components/admin/rich-text-editor";
import { centsToEurosInput, eurosToCents } from "@/lib/pricing";
import { slugify } from "@/lib/slug";
import { productSchema } from "@/lib/validation";

type Values = z.infer<typeof productSchema>;

export function ProductForm({ id, defaults, categories }: { id: string | null; defaults: Values; categories: { id: string; name: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [price, setPrice] = useState(defaults.daily_price_cents ? centsToEurosInput(defaults.daily_price_cents) : "");
  const form = useForm<Values>({ resolver: zodResolver(productSchema), defaultValues: defaults });
  const features = useFieldArray({ control: form.control, name: "features" });
  const description = useController({ control: form.control, name: "description" });
  const e = form.formState.errors;

  return (
    <form
      noValidate
      className="space-y-8"
      onSubmit={form.handleSubmit((values) =>
        start(async () => {
          const result = await saveProduct(id, values);
          if (!result.ok) {
            for (const [field, message] of Object.entries(result.fieldErrors ?? {})) form.setError(field as keyof Values, { message });
            toast.error(result.error);
            return;
          }
          toast.success(result.message);
          if (!id) router.push(`/admin/produits/${result.data.id}`);
          else router.refresh();
        }),
      )}
    >
      <div className="grid gap-5 rounded-2xl border border-[#e9e4da] bg-[#fffefa] p-4 shadow-[0_5px_22px_rgba(27,24,18,0.03)] sm:p-6 md:grid-cols-2">
        <Field label="Nom" error={e.name?.message}>
          <Input
            {...form.register("name", {
              onChange: (ev) => {
                if (!id && !form.formState.dirtyFields.slug) form.setValue("slug", slugify(ev.target.value));
              },
            })}
          />
        </Field>
        <Field label="Slug (URL)" hint="Lettres minuscules, chiffres et tirets." error={e.slug?.message}><Input {...form.register("slug")} /></Field>
        <Field label="Catégorie" error={e.category_id?.message}>
          <select {...form.register("category_id")} className="border-input h-11 w-full rounded-lg border border-[#e4ded2] bg-[#fffefa] px-3 text-sm shadow-sm focus-visible:ring-2 focus-visible:ring-[#c7a45b]/30">
            <option value="">Choisir…</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Prix TTC (€)" hint="Par jour, ou par week-end si « Prix au week-end » est coché." error={e.daily_price_cents?.message}>
            <Input
              inputMode="decimal"
              value={price}
              onChange={(ev) => {
                setPrice(ev.target.value);
                form.setValue("daily_price_cents", eurosToCents(ev.target.value) ?? -1, { shouldValidate: form.formState.isSubmitted });
              }}
            />
          </Field>
          <Field label="Stock (unités)" error={e.stock_quantity?.message}><Input type="number" min={0} {...form.register("stock_quantity", { valueAsNumber: true })} /></Field>
        </div>
        <Field label="Description courte" optional className="md:col-span-2" error={e.short_description?.message}><Input {...form.register("short_description")} /></Field>
        <Field label="Description enrichie" optional className="md:col-span-2" error={e.description?.message}><RichTextEditor value={description.field.value} onChange={description.field.onChange} onBlur={description.field.onBlur} invalid={!!e.description} /></Field>
        <Field label="Titre SEO" optional hint="Idéalement 30 à 60 caractères, mot-clé principal en tête. Vide = titre automatique." error={e.seo_title?.message}>
          <Input maxLength={70} {...form.register("seo_title")} />
        </Field>
        <Field label="Description SEO" optional hint="Idéalement 120 à 160 caractères, avec le mot-clé principal. Vide = description automatique." error={e.seo_description?.message}>
          <Input maxLength={170} {...form.register("seo_description")} />
        </Field>
        <Field label="Mot-clé principal" optional hint="La requête que cette fiche doit cibler, ex. « location chaise pliante ». Unique par fiche." error={e.seo_focus_keyword?.message}>
          <Input maxLength={100} placeholder="location …" {...form.register("seo_focus_keyword")} />
        </Field>
        <Field label="Mots-clés secondaires et longue traîne" optional hint="Séparés par des virgules ou un par ligne (15 maximum). Longue traîne = 4 mots ou plus." error={e.seo_keywords?.message}>
          <Textarea rows={3} placeholder="louer chaise pliante, location chaise pliante pour mariage" {...form.register("seo_keywords")} />
        </Field>
      </div>

      <fieldset className="space-y-4 rounded-2xl border border-[#e9e4da] bg-[#fffefa] p-4 shadow-[0_5px_22px_rgba(27,24,18,0.03)] sm:p-6">
        <legend className="mb-2 text-sm font-medium">Caractéristiques</legend>
        {features.fields.map((f, i) => (
          <div key={f.id} className="grid grid-cols-[1fr_2fr_auto] gap-2 rounded-xl bg-[#f8f6f1] p-3">
            <Input aria-label={`Libellé ${i + 1}`} placeholder="Dimensions" {...form.register(`features.${i}.label`)} />
            <Input aria-label={`Valeur ${i + 1}`} placeholder="180 × 75 cm" {...form.register(`features.${i}.value`)} />
            <Button type="button" variant="ghost" size="icon" onClick={() => features.remove(i)} aria-label={`Retirer la caractéristique ${i + 1}`}><Trash2 /></Button>
            {(e.features?.[i]?.label || e.features?.[i]?.value) && (
              <p className="text-destructive col-span-3 text-sm">{e.features?.[i]?.label?.message ?? e.features?.[i]?.value?.message}</p>
            )}
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => features.append({ label: "", value: "" })}><Plus /> Ajouter une caractéristique</Button>
      </fieldset>

      <div className="flex flex-wrap gap-6 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" className="accent-[var(--brass)] size-4" {...form.register("is_active")} /> Visible dans le catalogue</label>
        <label className="flex items-center gap-2"><input type="checkbox" className="accent-[var(--brass)] size-4" {...form.register("is_featured")} /> Produit populaire (mis en avant)</label>
        <label className="flex items-center gap-2"><input type="checkbox" className="accent-[var(--brass)] size-4" {...form.register("degressive_pricing")} /> Tarif dégressif selon la durée</label>
        <label className="flex items-center gap-2"><input type="checkbox" className="accent-[var(--brass)] size-4" {...form.register("weekend_pricing")} /> Prix au week-end (forfait du vendredi au lundi)</label>
      </div>

      <div className="sticky bottom-3 z-10 flex flex-wrap gap-3 rounded-2xl border border-[#e9e4da] bg-[#fffefa]/95 p-3 shadow-[0_8px_28px_rgba(27,24,18,0.1)] backdrop-blur sm:bottom-4 sm:p-4">
        <Button type="submit" size="lg" disabled={pending}>{pending ? "Enregistrement…" : id ? "Enregistrer" : "Créer le produit"}</Button>
        <Button type="button" variant="ghost" size="lg" onClick={() => router.push("/admin/produits")}>Retour à la liste</Button>
      </div>
    </form>
  );
}
