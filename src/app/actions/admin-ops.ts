"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireAdmin } from "@/lib/auth";
import { fail, invalid, type ActionResult } from "@/lib/errors";
import { toISODate } from "@/lib/pricing";
import { notifyQuoteSent, notifyRentalConfirmed } from "@/lib/services/notifications";
import { createClient } from "@/lib/supabase/server";
import { validateImage } from "@/lib/uploads";
import { HEADER_VARIANTS, PRODUCT_CARDS, PRODUCT_LAYOUTS, SEASONS, SEASON_KEYS, festiveSchema, headerVariantSchema, productCardSchema, productLayoutSchema, readHeaderVariant, readProductCard, readProductLayout, seasonKeySchema, themeSchema } from "@/lib/theme";
import { quoteSchema, rentalUpdateSchema, settingsSchema } from "@/lib/validation";
import { Constants } from "@/types/database";

const uuid = z.uuid();
const bad = (what: string) => ({ ok: false as const, error: `${what} invalide.` });

async function adminDb() {
  const session = await requireAdmin();
  return { db: await createClient(), session };
}

// ------------------------------------------------------------------ purge
/** Deletes every quote request, quote and rental (admin_purge_sales re-checks the admin and the confirmation word). */
export async function purgeSales(confirmation: string): Promise<ActionResult> {
  const { db } = await adminDb();
  if (confirmation !== "SUPPRIMER") return { ok: false, error: "Tapez SUPPRIMER pour confirmer." };
  // admin_purge_sales is newer than the generated database types.
  const { data, error } = await (db as unknown as SupabaseClient).rpc("admin_purge_sales", { p_confirmation: confirmation });
  if (error) return fail(error);
  const n = data as { rentals: number; quotes: number; requests: number };
  revalidatePath("/admin", "layout");
  return { ok: true, data: undefined, message: `${n.requests} demande(s), ${n.quotes} devis et ${n.rentals} location(s) supprimé(s).` };
}

// ------------------------------------------------------------------ quote requests
const requestStatusSchema = z.enum(Constants.public.Enums.quote_request_status).exclude(["confirmed"]);

export async function updateRequestStatus(id: string, status: string): Promise<ActionResult> {
  const { db } = await adminDb();
  const parsed = requestStatusSchema.safeParse(status);
  if (!uuid.safeParse(id).success || !parsed.success) return bad("Statut");
  const { error } = await db.from("quote_requests").update({ status: parsed.data }).eq("id", id);
  if (error) return fail(error);
  revalidatePath("/admin", "layout");
  return { ok: true, data: undefined, message: "Statut mis à jour" };
}

export async function addRequestNote(id: string, body: string): Promise<ActionResult> {
  const { db, session } = await adminDb();
  const text = z.string().trim().min(1, "Note vide.").max(4000).safeParse(body);
  if (!uuid.safeParse(id).success) return bad("Demande");
  if (!text.success) return invalid(text.error);
  const { error } = await db.from("quote_request_notes").insert({ quote_request_id: id, body: text.data, author_id: session.user.id });
  if (error) return fail(error);
  revalidatePath(`/admin/demandes/${id}`);
  return { ok: true, data: undefined, message: "Note ajoutée" };
}

/** Creates a draft quote prefilled from the request lines and the company defaults. */
export async function createQuoteFromRequest(requestId: string): Promise<ActionResult> {
  const { db } = await adminDb();
  if (!uuid.safeParse(requestId).success) return bad("Demande");
  // Header and lines in one transaction: a failing line never leaves an empty quote behind.
  const { data: quoteId, error } = await db.rpc("create_quote_from_request", { p_request_id: requestId });
  if (error) return fail(error);
  revalidatePath("/admin", "layout");
  redirect(`/admin/devis/${quoteId}`);
}

// ------------------------------------------------------------------ quotes
export async function saveQuote(id: string, input: unknown): Promise<ActionResult> {
  const { db } = await adminDb();
  if (!uuid.safeParse(id).success) return bad("Devis");
  const parsed = quoteSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { lines, ...header } = parsed.data;
  const { error } = await db.rpc("save_quote", { p_quote_id: id, p_header: header, p_lines: lines });
  if (error) return fail(error);
  revalidatePath(`/admin/devis/${id}`);
  revalidatePath("/admin/devis");
  return { ok: true, data: undefined, message: "Devis enregistré" };
}

export async function sendQuote(id: string): Promise<ActionResult> {
  const { db } = await adminDb();
  if (!uuid.safeParse(id).success) return bad("Devis");
  const { data: quote } = await db.from("quotes").select("valid_until, quote_items_pricing(id)").eq("id", id).single();
  if (!quote) return { ok: false, error: "Devis introuvable." };
  if (quote.quote_items_pricing.length === 0) return { ok: false, error: "Ajoutez au moins une ligne avant d'envoyer le devis." };
  if (quote.valid_until < toISODate(new Date())) return { ok: false, error: "La date de validité est dépassée : modifiez-la avant l'envoi." };
  const { error } = await db.from("quotes").update({ status: "sent" }).eq("id", id);
  if (error) return fail(error);
  await notifyQuoteSent(id);
  revalidatePath("/admin", "layout");
  return { ok: true, data: undefined, message: "Devis envoyé au client" };
}

const quoteTransitions = { draft: "Devis repassé en brouillon", cancelled: "Devis annulé" } as const;

export async function setQuoteStatus(id: string, status: keyof typeof quoteTransitions): Promise<ActionResult> {
  const { db } = await adminDb();
  if (!uuid.safeParse(id).success || !(status in quoteTransitions)) return bad("Statut");
  const { error } = await db.from("quotes").update({ status }).eq("id", id);
  if (error) return fail(error);
  revalidatePath("/admin", "layout");
  return { ok: true, data: undefined, message: quoteTransitions[status] };
}

export async function deleteQuote(id: string): Promise<ActionResult> {
  const { db } = await adminDb();
  if (!uuid.safeParse(id).success) return bad("Devis");
  const { data, error } = await db.from("quotes").delete().eq("id", id).select("quote_request_id").single();
  if (error) return fail(error);
  revalidatePath("/admin", "layout");
  redirect(`/admin/demandes/${data.quote_request_id}`);
}

/** Turns an accepted quote into a rental; stock is checked inside the database transaction. */
export async function confirmRental(quoteId: string): Promise<ActionResult> {
  const { db } = await adminDb();
  if (!uuid.safeParse(quoteId).success) return bad("Devis");
  const { data: rentalId, error } = await db.rpc("confirm_rental", { p_quote_id: quoteId });
  if (error) return fail(error);
  await notifyRentalConfirmed(rentalId);
  revalidatePath("/admin", "layout");
  redirect(`/admin/locations/${rentalId}`);
}

// ------------------------------------------------------------------ rentals
const rentalStatusSchema = z.enum(Constants.public.Enums.rental_status);

export async function updateRentalStatus(id: string, status: string): Promise<ActionResult> {
  const { db } = await adminDb();
  const parsed = rentalStatusSchema.safeParse(status);
  if (!uuid.safeParse(id).success || !parsed.success) return bad("Statut");
  const { error } = await db.from("rentals").update({ status: parsed.data }).eq("id", id);
  if (error) return fail(error);
  revalidatePath("/admin", "layout");
  return { ok: true, data: undefined, message: "Statut de la location mis à jour" };
}

export async function updateRental(id: string, input: unknown): Promise<ActionResult> {
  const { db } = await adminDb();
  if (!uuid.safeParse(id).success) return bad("Location");
  const parsed = rentalUpdateSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const { error } = await db
    .from("rentals")
    .update({ start_date: v.start_date, end_date: v.end_date, delivery_address: v.delivery_address || null, notes: v.notes || null })
    .eq("id", id);
  if (error) return fail(error);
  revalidatePath(`/admin/locations/${id}`);
  return { ok: true, data: undefined, message: "Location mise à jour" };
}

export async function updateRentalItem(itemId: string, quantity: number): Promise<ActionResult> {
  const { db } = await adminDb();
  const qty = z.number().int().min(1).max(100_000).safeParse(quantity);
  if (!uuid.safeParse(itemId).success || !qty.success) return bad("Quantité");
  const { error } = await db.from("rental_items").update({ quantity: qty.data }).eq("id", itemId);
  if (error) return fail(error);
  revalidatePath("/admin/locations", "layout");
  return { ok: true, data: undefined, message: "Quantité mise à jour" };
}

// ------------------------------------------------------------------ settings
export async function saveSettings(input: unknown): Promise<ActionResult> {
  const { db } = await adminDb();
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const blankToNull = (s: string) => s || null;
  const { error } = await db
    .from("company_settings")
    .update({
      ...v,
      address: blankToNull(v.address),
      postal_code: blankToNull(v.postal_code),
      city: blankToNull(v.city),
      phone: blankToNull(v.phone),
      email: blankToNull(v.email),
      siret: blankToNull(v.siret),
      vat_number: blankToNull(v.vat_number),
      legal_notice: blankToNull(v.legal_notice),
      rental_terms: blankToNull(v.rental_terms),
      quote_default_conditions: blankToNull(v.quote_default_conditions),
      quote_footer: blankToNull(v.quote_footer),
      admin_notification_email: blankToNull(v.admin_notification_email),
      announcement_text: blankToNull(v.announcement_text),
      announcement_link: blankToNull(v.announcement_link),
      announcement_starts_on: blankToNull(v.announcement_starts_on),
      announcement_ends_on: blankToNull(v.announcement_ends_on),
    })
    .eq("id", 1);
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return { ok: true, data: undefined, message: "Paramètres enregistrés" };
}

/** Saves the validated public-site theme. */
export async function saveAppearanceTheme(input: unknown): Promise<ActionResult> {
  const { db } = await adminDb();
  const parsed = themeSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  // themeSchema strips `header`, `product`, `card` and the seasonal themes: carry them over (as stored, so unsaved seasons keep rolling defaults).
  const { data: current, error: readError } = await db.from("company_settings").select("theme").eq("id", 1).single();
  if (readError) return fail(readError);
  const stored = current.theme && typeof current.theme === "object" && !Array.isArray(current.theme) ? current.theme : {};
  const seasons = Object.fromEntries(SEASON_KEYS.filter((s) => stored[s] !== undefined).map((s) => [s, stored[s]]));
  const { error } = await db.from("company_settings").update({ theme: { ...parsed.data, header: readHeaderVariant(current.theme), product: readProductLayout(current.theme), card: readProductCard(current.theme), ...seasons } }).eq("id", 1);
  if (error) return fail(error);
  revalidatePath("/", "layout");
  revalidatePath("/admin/apparence");
  return { ok: true, data: undefined, message: "Apparence enregistrée." };
}

export async function saveHeaderVariant(input: unknown): Promise<ActionResult> {
  const { db } = await adminDb();
  const parsed = headerVariantSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { data: current, error: readError } = await db.from("company_settings").select("theme").eq("id", 1).single();
  if (readError) return fail(readError);
  const theme = current.theme && typeof current.theme === "object" && !Array.isArray(current.theme) ? current.theme : {};
  const { error } = await db.from("company_settings").update({ theme: { ...theme, header: parsed.data } }).eq("id", 1);
  if (error) return fail(error);
  revalidatePath("/", "layout");
  revalidatePath("/admin/apparence");
  return { ok: true, data: undefined, message: `En-tête « ${HEADER_VARIANTS[parsed.data].label} » appliqué.` };
}

export async function saveProductLayout(input: unknown): Promise<ActionResult> {
  const { db } = await adminDb();
  const parsed = productLayoutSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { data: current, error: readError } = await db.from("company_settings").select("theme").eq("id", 1).single();
  if (readError) return fail(readError);
  const theme = current.theme && typeof current.theme === "object" && !Array.isArray(current.theme) ? current.theme : {};
  const { error } = await db.from("company_settings").update({ theme: { ...theme, product: parsed.data } }).eq("id", 1);
  if (error) return fail(error);
  revalidatePath("/", "layout");
  revalidatePath("/admin/apparence");
  return { ok: true, data: undefined, message: `Présentation produit « ${PRODUCT_LAYOUTS[parsed.data].label} » appliquée.` };
}

export async function saveProductCard(input: unknown): Promise<ActionResult> {
  const { db } = await adminDb();
  const parsed = productCardSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { data: current, error: readError } = await db.from("company_settings").select("theme").eq("id", 1).single();
  if (readError) return fail(readError);
  const theme = current.theme && typeof current.theme === "object" && !Array.isArray(current.theme) ? current.theme : {};
  const { error } = await db.from("company_settings").update({ theme: { ...theme, card: parsed.data } }).eq("id", 1);
  if (error) return fail(error);
  revalidatePath("/", "layout");
  revalidatePath("/admin/apparence");
  return { ok: true, data: undefined, message: `Cartes produit « ${PRODUCT_CARDS[parsed.data].label} » appliquées.` };
}

/** Saves one seasonal theme's (Christmas or New Year) switch and dates. */
export async function saveSeasonTheme(seasonInput: unknown, input: unknown): Promise<ActionResult> {
  const { db } = await adminDb();
  const season = seasonKeySchema.safeParse(seasonInput);
  if (!season.success) return bad("Thème");
  const parsed = festiveSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { data: current, error: readError } = await db.from("company_settings").select("theme").eq("id", 1).single();
  if (readError) return fail(readError);
  const theme = current.theme && typeof current.theme === "object" && !Array.isArray(current.theme) ? current.theme : {};
  const { error } = await db.from("company_settings").update({ theme: { ...theme, [season.data]: parsed.data } }).eq("id", 1);
  if (error) return fail(error);
  revalidatePath("/", "layout");
  revalidatePath("/admin/themes");
  const label = SEASONS[season.data].label;
  return { ok: true, data: undefined, message: parsed.data.enabled ? `Thème ${label} enregistré.` : `Thème ${label} désactivé.` };
}

export async function uploadLogo(formData: FormData): Promise<ActionResult> {
  const { db } = await adminDb();
  // PNG/JPEG only: the PDF generator can embed these two formats.
  const checked = await validateImage(formData.get("file"), ["image/png", "image/jpeg"], 2 * 1024 * 1024);
  if (!checked.ok) return checked;
  const path = `logo/${crypto.randomUUID()}.${checked.image.ext}`;
  const { error: upErr } = await db.storage.from("branding").upload(path, checked.image.bytes, { contentType: checked.image.type });
  if (upErr) return { ok: false, error: `Envoi impossible : ${upErr.message}` };
  const url = db.storage.from("branding").getPublicUrl(path).data.publicUrl;
  const { error } = await db.from("company_settings").update({ logo_url: url }).eq("id", 1);
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return { ok: true, data: undefined, message: "Logo enregistré" };
}

export async function removeLogo(): Promise<ActionResult> {
  const { db } = await adminDb();
  const { error } = await db.from("company_settings").update({ logo_url: null }).eq("id", 1);
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return { ok: true, data: undefined, message: "Logo retiré" };
}

// ------------------------------------------------------------------ contact messages
export async function setMessageRead(id: string, read: boolean): Promise<ActionResult> {
  const { db } = await adminDb();
  if (!uuid.safeParse(id).success) return bad("Message");
  const { error } = await db.from("contact_messages").update({ is_read: read === true }).eq("id", id);
  if (error) return fail(error);
  revalidatePath("/admin", "layout");
  return { ok: true, data: undefined };
}

export async function deleteMessage(id: string): Promise<ActionResult> {
  const { db } = await adminDb();
  if (!uuid.safeParse(id).success) return bad("Message");
  const { error } = await db.from("contact_messages").delete().eq("id", id);
  if (error) return fail(error);
  revalidatePath("/admin", "layout");
  return { ok: true, data: undefined, message: "Message supprimé" };
}
