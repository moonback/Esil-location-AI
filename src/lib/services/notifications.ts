import "server-only";
import { getSettings, companyAddress } from "@/lib/data/settings";
import { publicEnv } from "@/lib/env";
import { sendEmail } from "@/lib/email/send";
import {
  adminContactEmail,
  adminNewRequestEmail,
  quoteAnswerAdminEmail,
  quoteAnswerCustomerEmail,
  quoteSentEmail,
  rentalConfirmedEmail,
  requestConfirmationEmail,
  type Brand,
} from "@/lib/email/templates";
import { readTexts, type EmailKey } from "@/lib/email/customizable";
import { renderQuotePdf } from "@/lib/pdf/quote-pdf";
import { readTheme } from "@/lib/theme";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadQuoteById } from "./quotes";

async function context() {
  const settings = await getSettings();
  const brand: Brand = {
    company_name: settings.company_name,
    address: companyAddress(settings),
    phone: settings.phone,
    email: settings.email,
    siteUrl: publicEnv.siteUrl,
    colors: readTheme(settings.theme),
  };
  const adminEmail = settings.admin_notification_email || process.env.ADMIN_NOTIFICATION_EMAIL || null;
  return { brand, adminEmail };
}

/** Texts saved in Admin › Emails, or the built-in defaults. */
async function texts(key: EmailKey) {
  const db = createAdminClient();
  const { data } = db ? await db.from("email_templates").select("subject, intro, outro").eq("key", key).maybeSingle() : { data: null };
  return readTexts(key, data);
}

/** Notifications must never break the business action that triggered them. */
async function safely(label: string, run: () => Promise<unknown>) {
  try {
    await run();
  } catch (error) {
    console.error(`[notification:${label}]`, error);
  }
}

export function notifyRequestSubmitted(requestId: string) {
  return safely("request_submitted", async () => {
    // Guests cannot read their request back through RLS: the service client reads it server-side.
    const db = createAdminClient();
    if (!db) return;
    const { data: r } = await db.from("quote_requests").select("*, quote_items(product_name, quantity, line_total_cents)").eq("id", requestId).single();
    if (!r) return;
    const { brand, adminEmail } = await context();
    const summary = { ...r, items: r.quote_items.map((i) => ({ ...i, line_total_cents: i.line_total_cents ?? 0 })) };
    const customer = requestConfirmationEmail(brand, summary, await texts("request_confirmation"));
    await sendEmail({ event: "request_confirmation", entityId: r.id, to: r.email, ...customer });
    if (adminEmail) {
      const admin = adminNewRequestEmail(brand, summary, `${brand.siteUrl}/admin/demandes/${r.id}`);
      await sendEmail({ event: "request_admin", entityId: r.id, to: adminEmail, ...admin });
    }
  });
}

/** Called by the admin action right after the quote moved to `sent`. */
export function notifyQuoteSent(quoteId: string) {
  return safely("quote_sent", async () => {
    const db = createAdminClient();
    if (!db) return;
    const loaded = await loadQuoteById(db, quoteId);
    if (!loaded || loaded.quote.status !== "sent") return;
    const { quote, pdf } = loaded;
    const { brand } = await context();
    const bytes = await renderQuotePdf(pdf);
    const mail = quoteSentEmail(
      brand,
      { ...quote, first_name: pdf.client.first_name, last_name: pdf.client.last_name },
      `${brand.siteUrl}/devis/${quote.public_token}`,
      await texts("quote_sent"),
    );
    await sendEmail({
      // A revised quote is sent again: the send timestamp makes each version a distinct event.
      event: `quote_sent:${quote.sent_at}`,
      entityId: quote.id,
      to: pdf.client.email,
      ...mail,
      attachments: [{ filename: `${quote.quote_number}.pdf`, content: Buffer.from(bytes) }],
    });
  });
}

export function notifyQuoteAnswered(quoteId: string, accepted: boolean) {
  return safely("quote_answered", async () => {
    const db = createAdminClient();
    if (!db) return;
    const loaded = await loadQuoteById(db, quoteId);
    if (!loaded) return;
    const { quote, pdf } = loaded;
    const { brand, adminEmail } = await context();
    const summary = { ...quote, first_name: pdf.client.first_name, last_name: pdf.client.last_name };
    const event = accepted ? "quote_accepted" : "quote_refused";
    await sendEmail({ event, entityId: quote.id, to: pdf.client.email, ...quoteAnswerCustomerEmail(brand, summary, accepted, await texts(accepted ? "quote_accepted" : "quote_refused")) });
    if (adminEmail) {
      await sendEmail({
        event: `${event}_admin`,
        entityId: quote.id,
        to: adminEmail,
        ...quoteAnswerAdminEmail(brand, summary, accepted, `${brand.siteUrl}/admin/devis/${quote.id}`),
      });
    }
  });
}

export function notifyContactMessage(id: string, message: { name: string; email: string; phone: string; message: string }) {
  return safely("contact_message", async () => {
    const { brand, adminEmail } = await context();
    if (!adminEmail) return;
    await sendEmail({ event: "contact_message", entityId: id, to: adminEmail, ...adminContactEmail(brand, message, `${brand.siteUrl}/admin/messages`) });
  });
}

export function notifyRentalConfirmed(rentalId: string) {
  return safely("rental_confirmed", async () => {
    const db = createAdminClient();
    if (!db) return;
    const { data: rental } = await db
      .from("rentals")
      .select("*, quote_requests(first_name, email), rental_items(quantity, products(name))")
      .eq("id", rentalId)
      .single();
    if (!rental?.quote_requests) return;
    const { brand } = await context();
    const mail = rentalConfirmedEmail(
      brand,
      { ...rental, first_name: rental.quote_requests.first_name },
      rental.rental_items.map((i) => ({ label: i.products?.name ?? "Matériel", quantity: i.quantity })),
      await texts("rental_confirmed"),
    );
    await sendEmail({ event: "rental_confirmed", entityId: rental.id, to: rental.quote_requests.email, ...mail });
  });
}
