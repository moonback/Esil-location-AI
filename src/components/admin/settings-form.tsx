"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { z } from "zod";
import { removeLogo, saveSettings, uploadLogo } from "@/app/actions/admin-ops";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { billedDays, centsToEurosInput, eurosToCents, formatDays } from "@/lib/pricing";
import { settingsSchema } from "@/lib/validation";

type Values = z.infer<typeof settingsSchema>;

/** "1 ; 1,5 ; 2" → [1, 1.5, 2]; unreadable values become NaN so the schema rejects them. */
const parseGrid = (value: string) =>
  value.split(";").map((v) => v.trim()).filter(Boolean).map((v) => (eurosToCents(v) ?? NaN) / 100);

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-2xl border border-[#e9e4da] bg-[#fffefa] p-5 shadow-[0_5px_22px_rgba(27,24,18,0.03)] sm:p-6">
      <legend className="px-1 font-semibold">{title}</legend>
      <p className="mb-5 text-xs leading-5 text-muted-foreground">{description}</p>
      <div className="grid gap-5 md:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export function SettingsForm({ defaults, logoUrl }: { defaults: Values; logoUrl: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [fee, setFee] = useState(centsToEurosInput(defaults.delivery_fee_cents));
  const [grid, setGrid] = useState(defaults.duration_coefficients.map(formatDays).join(" ; "));
  const gridValues = parseGrid(grid);
  const logoInput = useRef<HTMLInputElement>(null);
  const form = useForm<Values>({ resolver: zodResolver(settingsSchema), defaultValues: defaults });
  const e = form.formState.errors;
  const r = form.register;

  const runLogo = (task: () => Promise<{ ok: boolean; error?: string; message?: string }>) =>
    start(async () => {
      const result = await task();
      if (result.ok) toast.success(result.message);
      else toast.error(result.error);
      router.refresh();
    });

  return (
    <div className="space-y-6">
      <fieldset className="rounded-lg border bg-white p-5">
        <legend className="px-1 font-semibold">Logo</legend>
        <div className="flex flex-wrap items-center gap-5">
          <div className="relative grid h-20 w-40 place-items-center overflow-hidden rounded-xl border border-[#e9e4da] bg-[#f3f0e9]">
            {logoUrl ? <Image src={logoUrl} alt="Logo actuel" fill sizes="160px" className="object-contain p-2" /> : <span className="text-muted-foreground text-xs">Logo par défaut</span>}
          </div>
          <input
            ref={logoInput}
            type="file"
            accept="image/png,image/jpeg"
            className="sr-only"
            id="logo-file"
            onChange={(ev) => {
              const file = ev.target.files?.[0];
              if (!file) return;
              const data = new FormData();
              data.append("file", file);
              runLogo(() => uploadLogo(data));
              ev.target.value = "";
            }}
          />
          <Button type="button" variant="outline" disabled={pending} onClick={() => logoInput.current?.click()}>Changer le logo</Button>
          {logoUrl && <Button type="button" variant="ghost" disabled={pending} onClick={() => runLogo(removeLogo)}>Retirer</Button>}
          <p className="text-muted-foreground w-full text-xs">PNG ou JPEG, 2 Mo maximum. Utilisé sur les devis PDF.</p>
        </div>
      </fieldset>

      <form
        noValidate
        className="space-y-6"
        onSubmit={form.handleSubmit((values) =>
          start(async () => {
            const result = await saveSettings(values);
            if (!result.ok) {
              for (const [field, message] of Object.entries(result.fieldErrors ?? {})) form.setError(field as keyof Values, { message });
              toast.error(result.error);
              return;
            }
            toast.success(result.message);
            router.refresh();
          }),
        )}
      >
        <Section title="Entreprise" description="Coordonnées légales et contacts utilisés sur les documents et notifications.">
          <Field label="Nom de l'entreprise" error={e.company_name?.message}><Input {...r("company_name")} /></Field>
          <Field label="SIRET" optional hint="14 chiffres, sans espaces." error={e.siret?.message}><Input inputMode="numeric" {...r("siret")} /></Field>
          <Field label="N° TVA intracommunautaire" optional error={e.vat_number?.message}><Input {...r("vat_number")} /></Field>
          <Field label="Adresse" optional error={e.address?.message}><Input {...r("address")} /></Field>
          <Field label="Code postal" optional error={e.postal_code?.message}><Input {...r("postal_code")} /></Field>
          <Field label="Ville" optional error={e.city?.message}><Input {...r("city")} /></Field>
          <Field label="Téléphone" optional error={e.phone?.message}><Input type="tel" {...r("phone")} /></Field>
          <Field label="Email de contact (public)" optional error={e.email?.message}><Input type="email" {...r("email")} /></Field>
          <Field label="Email des notifications admin" optional hint="Reçoit les nouvelles demandes, réponses aux devis et messages." error={e.admin_notification_email?.message}>
            <Input type="email" {...r("admin_notification_email")} />
          </Field>
        </Section>

        <Section title="Devis" description="Valeurs préremplies lors de la création des propositions commerciales.">
          <Field label="Frais de livraison par défaut (€)" error={e.delivery_fee_cents?.message}>
            <Input
              inputMode="decimal"
              value={fee}
              onChange={(ev) => {
                setFee(ev.target.value);
                form.setValue("delivery_fee_cents", eurosToCents(ev.target.value || "0") ?? -1);
              }}
            />
          </Field>
          <Field label="Durée de validité (jours)" error={e.quote_validity_days?.message}><Input type="number" min={1} max={365} {...r("quote_validity_days", { valueAsNumber: true })} /></Field>
          <Field
            label="Coefficients de durée (prix dégressifs)"
            className="md:col-span-2"
            hint={`Jours facturés pour 1, 2, 3… jours de location, séparés par « ; ». Au-delà, chaque jour ajoute le dernier écart. « 1 » seul : pas de dégressivité. Exemple : ${gridValues.every(Number.isFinite)
              ? [3, 7, 14, 30].map((d) => `${d} j → ${formatDays(billedDays(d, gridValues))}`).join(" · ")
              : "—"}`}
            error={e.duration_coefficients?.message ?? e.duration_coefficients?.root?.message ?? e.duration_coefficients?.find?.((x) => x)?.message}
          >
            <Input
              inputMode="decimal"
              value={grid}
              onChange={(ev) => {
                setGrid(ev.target.value);
                form.setValue("duration_coefficients", parseGrid(ev.target.value));
              }}
            />
          </Field>
          <Field label="Conditions par défaut" optional className="md:col-span-2" hint="Préremplies sur chaque nouveau devis." error={e.quote_default_conditions?.message}>
            <Textarea rows={5} {...r("quote_default_conditions")} />
          </Field>
          <Field label="Pied de page des devis PDF" optional className="md:col-span-2" error={e.quote_footer?.message}><Input {...r("quote_footer")} /></Field>
        </Section>

        <Section title="Bandeau d'annonce" description="Message temporaire affiché sur le site, avec période de visibilité facultative.">
          <Field label="Message" optional className="md:col-span-2" hint="Affiché en haut de toutes les pages du site. Laissez vide pour masquer le bandeau." error={e.announcement_text?.message}>
            <Input maxLength={200} placeholder="Fermeture annuelle du 1er au 15 août" {...r("announcement_text")} />
          </Field>
          <Field label="Lien" optional hint="Exemple : /catalogue ou https://…" error={e.announcement_link?.message}><Input {...r("announcement_link")} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Début" optional error={e.announcement_starts_on?.message}><Input type="date" {...r("announcement_starts_on")} /></Field>
            <Field label="Fin (incluse)" optional error={e.announcement_ends_on?.message}><Input type="date" {...r("announcement_ends_on")} /></Field>
          </div>
        </Section>

        <Section title="Pages légales" description="Textes de référence affichés aux visiteurs et associés aux locations.">
          <Field label="Mentions légales" optional className="md:col-span-2" error={e.legal_notice?.message}><Textarea rows={8} {...r("legal_notice")} /></Field>
          <Field label="Conditions générales de location" optional className="md:col-span-2" error={e.rental_terms?.message}><Textarea rows={10} {...r("rental_terms")} /></Field>
        </Section>

        <Button type="submit" size="lg" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer les paramètres"}</Button>
      </form>
    </div>
  );
}
