"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, FileText, ImageIcon, Mail, Megaphone, Scale } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import { removeLogo, saveSettings, uploadLogo } from "@/app/actions/admin-ops";
import { Panel } from "@/components/admin/ui";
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

const SECTIONS = [
  { id: "logo", label: "Logo", icon: ImageIcon },
  { id: "entreprise", label: "Entreprise", icon: Building2 },
  { id: "contact", label: "Contact", icon: Mail },
  { id: "devis", label: "Devis", icon: FileText },
  { id: "annonce", label: "Bandeau", icon: Megaphone },
  { id: "legal", label: "Pages légales", icon: Scale },
] as const;

/** Anchor target offset below the sticky admin header (and the chip bar under xl). */
function Section({ id, title, description, children }: { id: string; title: string; description: string; children: React.ReactNode }) {
  return (
    <div id={id} className="scroll-mt-[8.5rem] xl:scroll-mt-24">
      <Panel title={title} description={description}>{children}</Panel>
    </div>
  );
}

function Group({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      {title && <h3 className="font-sans text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[#9a8968]">{title}</h3>}
      <div className="grid gap-5 sm:grid-cols-2">{children}</div>
    </div>
  );
}

function SectionNav() {
  return (
    <nav aria-label="Sections des paramètres" className="sticky top-[4.25rem] z-20 -mx-4 border-b border-[#e9e4da] bg-[#f7f6f2]/95 px-4 py-2.5 backdrop-blur sm:-mx-6 sm:px-6 xl:top-24 xl:mx-0 xl:self-start xl:border-0 xl:bg-transparent xl:p-0 xl:backdrop-blur-none">
      <p className="mb-3 hidden px-3 text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-[#9a8968] xl:block">Sur cette page</p>
      <ul className="flex gap-2 overflow-x-auto overscroll-x-contain [scrollbar-width:none] xl:flex-col xl:gap-0.5 xl:overflow-visible">
        {SECTIONS.map(({ id, label, icon: Icon }) => (
          <li key={id} className="shrink-0">
            <a
              href={`#${id}`}
              className="flex touch-manipulation select-none items-center gap-2 rounded-full border border-[#e9e4da] bg-[#fffefa] px-3.5 py-2 text-xs font-medium text-[#4b463d] transition-colors hover:border-[#d6bd83] hover:text-[#201e19] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c7a45b] active:bg-[#f3f0e9] xl:rounded-lg xl:border-transparent xl:bg-transparent xl:px-3 xl:text-sm xl:hover:bg-[#fffefa]"
            >
              <Icon className="size-3.5 text-[#9a8968] xl:size-4" aria-hidden />
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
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
  const dirty = form.formState.isDirty;

  const runLogo = (task: () => Promise<{ ok: boolean; error?: string; message?: string }>) =>
    start(async () => {
      const result = await task();
      if (result.ok) toast.success(result.message);
      else toast.error(result.error);
      router.refresh();
    });

  return (
    <div className="xl:grid xl:grid-cols-[12.5rem_minmax(0,1fr)] xl:gap-10">
      <SectionNav />

      <div className="mt-6 max-w-5xl space-y-6 xl:mt-0">
        <Section id="logo" title="Logo" description="Affiché en en-tête des devis PDF. PNG ou JPEG, 2 Mo maximum.">
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <div className="relative grid h-20 w-40 shrink-0 place-items-center overflow-hidden rounded-xl border border-[#e9e4da] bg-[#f3f0e9]">
              {logoUrl ? <Image src={logoUrl} alt="Logo actuel" fill sizes="160px" className="object-contain p-2" /> : <span className="text-muted-foreground text-xs">Logo par défaut</span>}
            </div>
            <input
              ref={logoInput}
              type="file"
              accept="image/png,image/jpeg"
              className="sr-only"
              id="logo-file"
              tabIndex={-1}
              onChange={(ev) => {
                const file = ev.target.files?.[0];
                if (!file) return;
                const data = new FormData();
                data.append("file", file);
                runLogo(() => uploadLogo(data));
                ev.target.value = "";
              }}
            />
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" disabled={pending} onClick={() => logoInput.current?.click()}>{logoUrl ? "Changer le logo" : "Ajouter un logo"}</Button>
              {logoUrl && <Button type="button" variant="ghost" disabled={pending} onClick={() => runLogo(removeLogo)}>Retirer</Button>}
            </div>
          </div>
        </Section>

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
              form.reset(form.getValues());
              router.refresh();
            }),
          )}
        >
          <Section id="entreprise" title="Entreprise" description="Coordonnées légales reprises sur les devis PDF, les emails et les mentions du site.">
            <div className="space-y-7">
              <Group title="Identité légale">
                <Field label="Nom de l'entreprise" className="sm:col-span-2" error={e.company_name?.message}><Input autoComplete="organization" {...r("company_name")} /></Field>
                <Field label="SIRET" optional hint="14 chiffres, sans espaces." error={e.siret?.message}><Input inputMode="numeric" {...r("siret")} /></Field>
                <Field label="N° TVA intracommunautaire" optional error={e.vat_number?.message}><Input autoCapitalize="characters" {...r("vat_number")} /></Field>
              </Group>
              <Group title="Adresse">
                <Field label="Adresse" optional className="sm:col-span-2" error={e.address?.message}><Input autoComplete="street-address" {...r("address")} /></Field>
                <Field label="Code postal" optional error={e.postal_code?.message}><Input inputMode="numeric" autoComplete="postal-code" {...r("postal_code")} /></Field>
                <Field label="Ville" optional error={e.city?.message}><Input autoComplete="address-level2" {...r("city")} /></Field>
              </Group>
            </div>
          </Section>

          <Section id="contact" title="Contact et notifications" description="Coordonnées affichées aux clients et adresse qui reçoit les alertes de l'administration.">
            <Group>
              <Field label="Téléphone" optional error={e.phone?.message}><Input type="tel" autoComplete="tel" {...r("phone")} /></Field>
              <Field label="Email de contact (public)" optional error={e.email?.message}><Input type="email" autoComplete="email" {...r("email")} /></Field>
              <Field label="Email des notifications admin" optional className="sm:col-span-2" hint="Reçoit les nouvelles demandes, réponses aux devis et messages." error={e.admin_notification_email?.message}>
                <Input type="email" {...r("admin_notification_email")} />
              </Field>
            </Group>
          </Section>

          <Section id="devis" title="Devis" description="Valeurs préremplies lors de la création des propositions commerciales.">
            <div className="space-y-7">
              <Group title="Tarification">
                <Field label="Frais de livraison par défaut (€)" error={e.delivery_fee_cents?.message}>
                  <Input
                    inputMode="decimal"
                    value={fee}
                    onChange={(ev) => {
                      setFee(ev.target.value);
                      form.setValue("delivery_fee_cents", eurosToCents(ev.target.value || "0") ?? -1, { shouldDirty: true });
                    }}
                  />
                </Field>
                <Field label="Durée de validité (jours)" error={e.quote_validity_days?.message}><Input type="number" min={1} max={365} {...r("quote_validity_days", { valueAsNumber: true })} /></Field>
                <Field
                  label="Coefficients de durée (prix dégressifs)"
                  className="sm:col-span-2"
                  hint="Jours facturés pour 1, 2, 3… jours de location, séparés par « ; ». Au-delà, chaque jour ajoute le dernier écart. « 1 » seul : pas de dégressivité."
                  error={e.duration_coefficients?.message ?? e.duration_coefficients?.root?.message ?? e.duration_coefficients?.find?.((x) => x)?.message}
                >
                  <Input
                    inputMode="decimal"
                    value={grid}
                    onChange={(ev) => {
                      setGrid(ev.target.value);
                      form.setValue("duration_coefficients", parseGrid(ev.target.value), { shouldDirty: true });
                    }}
                  />
                </Field>
                <div className="sm:col-span-2" aria-live="polite">
                  <p className="mb-2 text-xs font-medium text-[#4b463d]">Aperçu des jours facturés</p>
                  {gridValues.every(Number.isFinite) ? (
                    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {[3, 7, 14, 30].map((d) => (
                        <li key={d} className="rounded-xl border border-[#efebe3] bg-[#f7f6f2] px-3 py-2">
                          <span className="block text-[0.68rem] text-[#817a6e]">{d} jours loués</span>
                          <span className="font-semibold tabular-nums text-[#25221d]">{formatDays(billedDays(d, gridValues))} j facturés</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-[#817a6e]">Aperçu indisponible : vérifiez la saisie des coefficients.</p>
                  )}
                </div>
              </Group>
              <Group title="Textes du devis">
                <Field label="Conditions par défaut" optional className="sm:col-span-2" hint="Préremplies sur chaque nouveau devis." error={e.quote_default_conditions?.message}>
                  <Textarea rows={5} {...r("quote_default_conditions")} />
                </Field>
                <Field label="Pied de page des devis PDF" optional className="sm:col-span-2" error={e.quote_footer?.message}><Input {...r("quote_footer")} /></Field>
              </Group>
            </div>
          </Section>

          <Section id="annonce" title="Bandeau d'annonce" description="Message temporaire affiché en haut de toutes les pages du site, avec période de visibilité facultative.">
            <Group>
              <Field label="Message" optional className="sm:col-span-2" hint="Laissez vide pour masquer le bandeau. 200 caractères maximum." error={e.announcement_text?.message}>
                <Input maxLength={200} placeholder="Fermeture annuelle du 1er au 15 août" {...r("announcement_text")} />
              </Field>
              <Field label="Lien" optional className="sm:col-span-2" hint="Exemple : /catalogue ou https://…" error={e.announcement_link?.message}><Input inputMode="url" autoCapitalize="none" autoCorrect="off" {...r("announcement_link")} /></Field>
              <Field label="Présentation du bandeau" className="sm:col-span-2" hint="Choisissez le style affiché en haut de toutes les pages.">
                <select {...r("announcement_variant")} className="border-input bg-background h-10 w-full rounded-md border px-3 text-sm">
                  <option value="classic">1 — Classique · Doré</option>
                  <option value="elegant">2 — Élégant · Sombre et doré</option>
                  <option value="promo">3 — Promotion · Rouge profond</option>
                  <option value="info">4 — Information · Clair et discret</option>
                  <option value="gradient">5 — Dégradé · Moderne</option>
                </select>
              </Field>
              <div className="sm:col-span-2 space-y-2">
                <p className="text-xs font-medium text-[#4b463d]">Aperçu des cinq présentations</p>
                {(["classic", "elegant", "promo", "info", "gradient"] as const).map((key) => {
                  const labels = { classic: "Classique", elegant: "Élégant", promo: "Promotion", info: "Information", gradient: "Dégradé" };
                  const styles = { classic: "bg-[#c7a45b] text-[#17140e]", elegant: "bg-[#17140e] text-[#f8f3e8] border border-[#c7a45b]/50", promo: "bg-[#7d2d26] text-white", info: "bg-[#f1f5f9] text-[#24364b] border border-[#d8e2ec]", gradient: "bg-gradient-to-r from-[#17140e] via-[#806334] to-[#17140e] text-white" };
                  return <div key={key} className={`rounded-lg px-4 py-3 text-center text-sm font-medium ${styles[key]} ${form.watch("announcement_variant") === key ? "ring-2 ring-[#c7a45b] ring-offset-2" : ""}`}>
                    <span className="mr-2 text-[0.65rem] uppercase tracking-wider opacity-70">{labels[key]}</span>
                    {form.watch("announcement_text") || "Votre message apparaitra ici"}
                  </div>;
                })}
              </div>
              <Field label="Début" optional error={e.announcement_starts_on?.message}><Input type="date" {...r("announcement_starts_on")} /></Field>
              <Field label="Fin (incluse)" optional error={e.announcement_ends_on?.message}><Input type="date" {...r("announcement_ends_on")} /></Field>
            </Group>
          </Section>

          <Section id="legal" title="Pages légales" description="Textes de référence affichés aux visiteurs et associés aux locations.">
            <div className="space-y-5">
              <Field label="Mentions légales" optional error={e.legal_notice?.message}><Textarea rows={8} {...r("legal_notice")} /></Field>
              <Field label="Conditions générales de location" optional error={e.rental_terms?.message}><Textarea rows={10} {...r("rental_terms")} /></Field>
            </div>
          </Section>

          <div className="sticky bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e9e4da] bg-[#fffefa]/95 p-3 shadow-[0_8px_28px_rgba(27,24,18,0.1)] backdrop-blur sm:bottom-4 sm:p-4">
            <p role="status" className="flex items-center gap-2 text-xs text-[#817a6e]">
              <span className={dirty ? "size-2 rounded-full bg-[#c7a45b]" : "size-2 rounded-full bg-[#b9c4a8]"} aria-hidden />
              {dirty ? "Modifications non enregistrées" : "Aucune modification en attente"}
            </p>
            <Button type="submit" size="lg" disabled={pending} className="max-sm:w-full">{pending ? "Enregistrement…" : "Enregistrer les paramètres"}</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
