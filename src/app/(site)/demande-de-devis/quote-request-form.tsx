"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Check } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { z } from "zod";
import { submitQuoteRequest } from "@/app/actions/quote-request";
import { DeliveryModeChoice } from "@/components/cart/delivery-mode-choice";
import { PeriodFields } from "@/components/cart/period-fields";
import { cartActions, useCart } from "@/components/cart/use-cart";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DEPOT_PICKUP, frDate, logisticsDetails } from "@/lib/email/templates";
import { durationDiscountLabel, formatEuros } from "@/lib/pricing";
import { joinAddress, quoteRequestFormSchema } from "@/lib/validation";
import { cn } from "@/lib/utils";

type Contact = z.infer<typeof quoteRequestFormSchema>;

const STEPS = ["Panier et dates", "Coordonnées", "Événement", "Récapitulatif"] as const;
const STEP_FIELDS: (keyof Contact)[][] = [
  [],
  ["first_name", "last_name", "email", "phone"],
  ["event_type", "event_street", "event_postcode", "event_city", "delivery_mode", "delivery_street", "delivery_postcode", "delivery_city", "delivery_time", "return_time", "access_floor", "access_lift", "comment"],
  [],
];
const EVENT_TYPES = ["Mariage", "Anniversaire", "Séminaire", "Soirée d'entreprise", "Salon / exposition", "Cérémonie", "Fête privée"];

export function QuoteRequestForm({ defaults, signedIn }: { defaults: Contact; signedIn: boolean }) {
  const router = useRouter();
  const cart = useCart();
  const [step, setStep] = useState(0);
  const [pending, startTransition] = useTransition();
  const form = useForm<Contact>({ resolver: zodResolver(quoteRequestFormSchema), defaultValues: defaults, mode: "onTouched" });
  const { register, formState, getValues, setError, setValue } = form;
  const e = formState.errors;
  // The choice lives in the cart (also offered on /panier); the form field follows it for validation.
  const pickup = cart.deliveryMode === "pickup";
  useEffect(() => setValue("delivery_mode", cart.deliveryMode), [cart.deliveryMode, setValue]);
  const discount = cart.days && (cart.fullPriceCents ?? 0) > (cart.estimateCents ?? 0) ? durationDiscountLabel(cart.days, cart.billedDays) : null;

  // On step change, bring the new step's title into view and focus it: otherwise mobile users stay
  // scrolled at the bottom of the previous (longer) step and screen readers hear nothing.
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const h = headingRef.current;
    if (!h) return;
    h.focus({ preventScroll: true });
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    h.scrollIntoView({ block: "start", behavior: smooth ? "smooth" : "auto" });
  }, [step]);

  if (cart.items.length === 0) {
    return (
      <div className="mt-10 max-w-xl rounded-2xl border border-[#e9e4da] bg-[#fffefa] p-8 shadow-[0_8px_28px_rgba(27,24,18,0.04)] sm:p-10">
        <h2 className="text-2xl">Votre panier est vide</h2>
        <p className="text-muted-foreground mt-2">Ajoutez d&apos;abord le matériel souhaité, puis revenez ici pour envoyer votre demande.</p>
        <Button asChild className="mt-6">
          <Link href="/catalogue">Découvrir notre catalogue</Link>
        </Button>
      </div>
    );
  }

  async function next() {
    if (step === 0 && !cart.days) {
      toast.error("Choisissez une période de location valide.");
      return;
    }
    if (await form.trigger(STEP_FIELDS[step])) setStep((s) => s + 1);
  }

  function submit() {
    startTransition(async () => {
      const result = await submitQuoteRequest({
        ...getValues(),
        event_address: eventAddress,
        delivery_address: deliveryAddress,
        start_date: cart.startDate,
        end_date: cart.endDate,
        items: cart.items.map((i) => ({ product_id: i.productId, quantity: i.quantity })),
      });
      if (!result.ok) {
        for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
          if (field in defaults) setError(field as keyof Contact, { message });
        }
        const firstStep = STEP_FIELDS.findIndex((fields) => fields.some((f) => result.fieldErrors?.[f]));
        if (firstStep >= 0) setStep(firstStep);
        toast.error(result.error);
        return;
      }
      cartActions.clear();
      router.push(`/demande-de-devis/confirmation?numero=${encodeURIComponent(result.data.requestNumber)}`);
    });
  }

  const v = getValues();
  const eventAddress = joinAddress(v.event_street, v.event_postcode, v.event_city);
  const deliveryAddress = pickup ? "" : joinAddress(v.delivery_street, v.delivery_postcode, v.delivery_city);
  const logistics = logisticsDetails({ ...v, access_floor: v.access_floor === "" ? null : Number(v.access_floor), ...(pickup && { access_lift: "", access_easy: false, access_wide_door: false, access_stairs: false, access_floor: null }) });

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[13rem_1fr] lg:gap-8">
      <ol className="flex items-center gap-2 rounded-2xl border border-[#e9e4da] bg-[#f8f6f1] p-3 text-sm lg:flex-col lg:items-stretch lg:gap-4 lg:self-start lg:p-5" aria-label="Étapes">
        {STEPS.map((label, i) => {
          const content = (
            <>
              <span className={cn("grid size-7 shrink-0 place-items-center rounded-full border text-xs transition-colors duration-200", i === step && "border-brass bg-brass text-ink font-semibold", i < step && "bg-ink text-paper border-ink")}>
                {i < step ? <Check className="size-3.5" aria-hidden /> : i + 1}
              </span>
              {/* Below lg only the current label shows, so all four steps fit without horizontal scroll. */}
              <span className={cn(i !== step && "sr-only lg:not-sr-only")}>{label}{i < step && <span className="sr-only"> (terminée)</span>}</span>
            </>
          );
          return (
            <li key={label} aria-current={i === step ? "step" : undefined} className={cn("flex items-center whitespace-nowrap", i === step ? "text-foreground" : "text-muted-foreground")}>
              {i < step && !pending ? (
                <button type="button" onClick={() => setStep(i)} className="hover:text-foreground -m-1 flex min-h-9 items-center gap-3 rounded-lg p-1 text-left transition-[color,transform] duration-150 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:scale-[0.97]">
                  {content}
                </button>
              ) : (
                <span className="flex items-center gap-3">{content}</span>
              )}
            </li>
          );
        })}
      </ol>

      <form
        noValidate
        onSubmit={(ev) => {
          ev.preventDefault();
          if (step < STEPS.length - 1) next();
          else submit();
        }}
        className="space-y-7 rounded-2xl border border-[#e9e4da] bg-[#fffefa] p-5 shadow-[0_8px_30px_rgba(27,24,18,0.045)] sm:p-8"
      >
        <div>
          <p className="text-muted-foreground text-xs font-medium tracking-[0.14em] uppercase">Étape {step + 1} sur {STEPS.length}</p>
          <h2 ref={headingRef} tabIndex={-1} className="mt-1 scroll-mt-28 text-[1.7rem] tracking-[-0.03em] outline-none">{STEPS[step]}</h2>
        </div>

        {step === 0 && (
          <>
            <ul className="divide-y divide-[#eee9df] rounded-xl border border-[#e9e4da] px-4 text-sm">
              {cart.items.map((i) => (
                <li key={i.productId} className="flex justify-between gap-4 py-3">
                  <span>{i.name} × {i.quantity}</span>
                  <span className="text-muted-foreground">{formatEuros(i.dailyPriceCents)} TTC / jour</span>
                </li>
              ))}
            </ul>
            <p className="text-sm">
              <Link href="/panier" className="underline underline-offset-4">Modifier le panier</Link>
            </p>
            <PeriodFields idPrefix="request-period" />
            {cart.days ? (
              <div className="bg-linen flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-xl px-4 py-3 text-sm">
                <span>
                  Estimation pour {cart.days} jour{cart.days > 1 ? "s" : ""}
                  {discount && <span className="text-brass-deep ml-2 text-xs font-medium">Tarif dégressif appliqué</span>}
                </span>
                <span className="ml-auto text-right">
                  <strong className="text-base font-semibold tabular-nums">{formatEuros(cart.estimateCents ?? 0)} TTC</strong>
                  <span className="text-muted-foreground block text-xs">hors livraison, sans engagement</span>
                </span>
              </div>
            ) : null}
          </>
        )}

        {step === 1 && (
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Prénom" error={e.first_name?.message}><Input autoComplete="given-name" {...register("first_name")} /></Field>
            <Field label="Nom" error={e.last_name?.message}><Input autoComplete="family-name" {...register("last_name")} /></Field>
            <Field label="Email" error={e.email?.message}><Input type="email" autoComplete="email" {...register("email")} /></Field>
            <Field label="Téléphone" error={e.phone?.message}><Input type="tel" autoComplete="tel" {...register("phone")} /></Field>
            {!signedIn && (
              <p className="text-muted-foreground text-sm sm:col-span-2">
                Pas besoin de compte. En <Link href="/inscription" className="underline underline-offset-4">créant un compte</Link> avec cet email, vous retrouverez cette demande dans votre espace client.
              </p>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="grid gap-5">
            <Field label="Type d'événement" error={e.event_type?.message}>
              <Input list="event-types" {...register("event_type")} />
            </Field>
            <datalist id="event-types">
              {EVENT_TYPES.map((t) => <option key={t} value={t} />)}
            </datalist>
            <fieldset className="grid gap-4">
              <legend className="mb-2 text-sm font-medium">Adresse complète de l&apos;événement</legend>
              <Field label="Numéro et rue" error={e.event_street?.message}><Input autoComplete="address-line1" {...register("event_street")} /></Field>
              <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
                <Field label="Code postal" error={e.event_postcode?.message}><Input inputMode="numeric" maxLength={5} autoComplete="postal-code" {...register("event_postcode")} /></Field>
                <Field label="Ville" error={e.event_city?.message}><Input autoComplete="address-level2" {...register("event_city")} /></Field>
              </div>
            </fieldset>
            <DeliveryModeChoice />
            {!pickup && (
              <fieldset className="grid gap-4">
                <legend className="mb-1 text-sm font-medium">Adresse de livraison <span className="text-muted-foreground font-normal">(facultatif)</span></legend>
                <p className="text-muted-foreground -mt-2 text-xs">Seulement si elle est différente de l&apos;adresse de l&apos;événement. Indiquez-la alors en entier.</p>
                <Field label="Numéro et rue" error={e.delivery_street?.message}><Input autoComplete="shipping address-line1" {...register("delivery_street")} /></Field>
                <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
                  <Field label="Code postal" error={e.delivery_postcode?.message}><Input inputMode="numeric" maxLength={5} autoComplete="shipping postal-code" {...register("delivery_postcode")} /></Field>
                  <Field label="Ville" error={e.delivery_city?.message}><Input autoComplete="shipping address-level2" {...register("delivery_city")} /></Field>
                </div>
              </fieldset>
            )}
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={pickup ? "Heure de retrait souhaitée" : "Heure de livraison souhaitée"} optional error={e.delivery_time?.message}>
                <Input type="time" {...register("delivery_time")} />
              </Field>
              <Field label={pickup ? "Heure de retour souhaitée" : "Heure de reprise souhaitée"} optional error={e.return_time?.message}>
                <Input type="time" {...register("return_time")} />
              </Field>
            </div>
            {!pickup && (
              <fieldset className="grid gap-4 rounded-xl border border-[#e9e4da] p-4 sm:p-5">
                <legend className="px-1 text-sm font-medium">Accès au lieu de livraison <span className="text-muted-foreground font-normal">(facultatif)</span></legend>
                <p className="text-muted-foreground -mt-1 text-sm">Certains matériels sont volumineux et ne passent pas partout. Ces informations nous aident à prévoir le bon véhicule, l&apos;équipe et le temps d&apos;installation.</p>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Étage" hint="0 pour le rez-de-chaussée, -1 pour un sous-sol." error={e.access_floor?.message}>
                    {/* No inputMode="numeric": the iOS digit pad has no minus key, and the hint asks for -1. */}
                    <Input type="number" min={-5} max={99} {...register("access_floor")} />
                  </Field>
                  <Field label="Ascenseur ou monte-charge" error={e.access_lift?.message}>
                    <select className="border-input focus-visible:border-ring focus-visible:ring-ring/50 h-11 w-full rounded-lg border bg-transparent px-2.5 text-base transition-colors outline-none focus-visible:ring-3 md:h-9 md:text-sm" {...register("access_lift")}>
                      <option value="">Non précisé</option>
                      <option value="none">Aucun</option>
                      <option value="elevator">Ascenseur</option>
                      <option value="freight">Monte-charge</option>
                    </select>
                  </Field>
                </div>
                <div className="grid gap-3 text-sm sm:grid-cols-3">
                  {([
                    ["access_easy", "Accès facile (véhicule à proximité)"],
                    ["access_wide_door", "Porte assez large"],
                    ["access_stairs", "Escaliers à prévoir"],
                  ] as const).map(([name, label]) => (
                    <label key={name} className="flex items-start gap-2">
                      <input type="checkbox" className="mt-0.5 size-4 accent-[var(--brass)]" {...register(name)} /> {label}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <Field label="Commentaire" optional hint={pickup ? "Contraintes particulières, précisions…" : "Accès, stationnement, contraintes particulières…"} error={e.comment?.message}>
              <Textarea rows={4} {...register("comment")} />
            </Field>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6 text-sm">
            <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
              <div><dt className="text-muted-foreground">Période</dt><dd>du {frDate(cart.startDate ?? "")} au {frDate(cart.endDate ?? "")} ({cart.days} j)</dd></div>
              <div><dt className="text-muted-foreground">Contact</dt><dd>{v.first_name} {v.last_name} — {v.email} — {v.phone}</dd></div>
              <div><dt className="text-muted-foreground">Événement</dt><dd>{v.event_type}, {eventAddress}</dd></div>
              {pickup ? (
                <div><dt className="text-muted-foreground">Retrait</dt><dd>{DEPOT_PICKUP}</dd></div>
              ) : deliveryAddress && <div><dt className="text-muted-foreground">Livraison</dt><dd>{deliveryAddress}</dd></div>}
              {logistics.length > 0 && <div className="sm:col-span-2"><dt className="text-muted-foreground">Logistique</dt><dd>{logistics.join(" · ")}</dd></div>}
              {v.comment && <div className="sm:col-span-2"><dt className="text-muted-foreground">Commentaire</dt><dd className="whitespace-pre-line">{v.comment}</dd></div>}
            </dl>
            <table className="w-full">
              <caption className="sr-only">Matériel demandé</caption>
              <thead><tr className="border-b text-left"><th className="py-2 font-medium">Matériel</th><th className="py-2 text-right font-medium">Qté</th><th className="py-2 text-right font-medium">Estimation</th></tr></thead>
              <tbody>
                {cart.items.map((i) => (
                  <tr key={i.productId} className="border-b">
                    <td className="py-2">{i.name}</td>
                    <td className="py-2 text-right">{i.quantity}</td>
                    <td className="py-2 text-right">{formatEuros(cart.itemTotalCents(i))}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                {discount && (
                  <tr>
                    <th colSpan={2} className="pt-3 text-left font-normal">Prix plein ({cart.days} jours)</th>
                    <td className="pt-3 text-right">{formatEuros(cart.fullPriceCents ?? 0)}</td>
                  </tr>
                )}
                {discount && (
                  <tr>
                    <th colSpan={2} className="pt-3 text-left font-normal">
                      Tarif dégressif
                      <span className="text-muted-foreground block text-xs">{discount}</span>
                    </th>
                    <td className="pt-3 text-right whitespace-nowrap">− {formatEuros((cart.fullPriceCents ?? 0) - (cart.estimateCents ?? 0))}</td>
                  </tr>
                )}
                <tr><th colSpan={2} className="py-3 text-left">Montant estimatif TTC</th><td className="py-3 text-right font-medium">{formatEuros(cart.estimateCents ?? 0)}</td></tr>
              </tfoot>
            </table>
            <p className="text-muted-foreground">Estimation hors frais de livraison, recalculée à partir des tarifs en vigueur. Cette demande ne constitue pas une réservation.</p>
          </div>
        )}

        <div className="flex justify-between gap-3 border-t border-[#e9e4da] pt-6">
          {step > 0 ? (
            <Button type="button" variant="ghost" onClick={() => setStep((s) => s - 1)} disabled={pending}>Retour</Button>
          ) : <span />}
          <Button type="submit" size="lg" disabled={pending}>
            {step < STEPS.length - 1 ? "Continuer" : pending ? "Envoi en cours…" : "Envoyer ma demande"}
          </Button>
        </div>
      </form>
    </div>
  );
}
