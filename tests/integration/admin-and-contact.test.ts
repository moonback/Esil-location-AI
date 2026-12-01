import { beforeAll, describe, expect, it } from "vitest";
import { acceptedQuote, anonClient, createProduct, createUser, isoDate, requestPayload, service, submitRequest, type Client } from "./helpers";

let admin: Client;

beforeAll(async () => {
  admin = (await createUser("admin")).client;
});

const message = (email: string) => ({ p_name: "Camille", p_email: email, p_phone: "", p_message: "Bonjour, je souhaite un renseignement." });

describe("contact messages", () => {
  it("accepts visitor messages but only admins can read them", async () => {
    const anon = anonClient();
    const { error } = await anon.rpc("submit_contact_message", message("contact-a@example.com"));
    expect(error).toBeNull();
    expect((await anon.from("contact_messages").select("id")).data ?? []).toEqual([]);
    const { client: customer } = await createUser();
    expect((await customer.from("contact_messages").select("id")).data).toEqual([]);
    expect((await admin.from("contact_messages").select("id").eq("email", "contact-a@example.com")).data).toHaveLength(1);
  });

  it("refuses direct inserts and floods", async () => {
    const anon = anonClient();
    expect((await anon.from("contact_messages").insert({ name: "x", email: "x@example.com", message: "0123456789" })).error).not.toBeNull();
    for (let i = 0; i < 3; i++) await anon.rpc("submit_contact_message", message("flood@example.com"));
    const { error } = await anon.rpc("submit_contact_message", message("flood@example.com"));
    expect(error?.message).toContain("TOO_MANY_MESSAGES");
  });
});

describe("save_quote", () => {
  async function draft() {
    const product = await createProduct(10);
    const request = await submitRequest(anonClient(), [{ product_id: product.id, quantity: 2 }], isoDate(12), isoDate(13));
    const { data } = await admin
      .from("quotes")
      .insert({ quote_request_id: request.id, valid_until: isoDate(30), start_date: isoDate(12), end_date: isoDate(13) })
      .select()
      .single();
    return { quote: data!, product };
  }
  const header = { valid_until: isoDate(20), start_date: isoDate(12), end_date: isoDate(13), delivery_fee_cents: 1500, discount_cents: 500, extra_fees_cents: 0, extra_fees_label: "", conditions: "Acompte 30 %", notes: "" };

  it("replaces lines and header atomically and recomputes totals", async () => {
    const { quote, product } = await draft();
    const lines = [
      { product_id: product.id, label: "Table", quantity: 2, unit_price_cents: 1000, days: 2 },
      { product_id: null, label: "Installation", quantity: 1, unit_price_cents: 3000, days: 1 },
    ];
    expect((await admin.rpc("save_quote", { p_quote_id: quote.id, p_header: header, p_lines: lines })).error).toBeNull();
    const { data } = await admin.from("quotes").select("subtotal_cents, total_cents, conditions, quote_items_pricing(label, sort_order)").eq("id", quote.id).single();
    expect(data).toMatchObject({ subtotal_cents: 7000, total_cents: 7000 + 1500 - 500, conditions: "Acompte 30 %" });
    expect(data!.quote_items_pricing.sort((a, b) => a.sort_order - b.sort_order).map((l) => l.label)).toEqual(["Table", "Installation"]);
  });

  it("rolls everything back when the discount exceeds the new total", async () => {
    const { quote, product } = await draft();
    await admin.rpc("save_quote", { p_quote_id: quote.id, p_header: header, p_lines: [{ product_id: product.id, label: "A", quantity: 1, unit_price_cents: 1000, days: 1 }] });
    const { error } = await admin.rpc("save_quote", { p_quote_id: quote.id, p_header: { ...header, delivery_fee_cents: 0, discount_cents: 99999 }, p_lines: [] });
    expect(error?.message).toContain("quotes_total_check");
    const { data } = await admin.from("quotes").select("total_cents, quote_items_pricing(id)").eq("id", quote.id).single();
    expect(data?.quote_items_pricing).toHaveLength(1);
    expect(data?.total_cents).toBe(1000 + 1500 - 500);
  });

  it("is admin-only and refuses sent quotes", async () => {
    const { quote } = await draft();
    const { client: customer } = await createUser();
    expect((await customer.rpc("save_quote", { p_quote_id: quote.id, p_header: header, p_lines: [] })).error?.message).toContain("FORBIDDEN");
    await admin.from("quote_items_pricing").insert({ quote_id: quote.id, label: "L", quantity: 1, unit_price_cents: 100, days: 1 });
    await admin.from("quotes").update({ status: "sent" }).eq("id", quote.id);
    expect((await admin.rpc("save_quote", { p_quote_id: quote.id, p_header: header, p_lines: [] })).error?.message).toContain("QUOTE_LOCKED");
    const { data } = await service.from("quote_items_pricing").select("id").eq("quote_id", quote.id);
    expect(data).toHaveLength(1);
  });
});

describe("stock adjustments and request throttling", () => {
  it("refuses lowering the stock below what confirmed rentals already engage", async () => {
    const product = await createProduct(10);
    const quote = await acceptedQuote(admin, product.id, 6, isoDate(15), isoDate(16));
    expect((await admin.rpc("confirm_rental", { p_quote_id: quote.id })).error).toBeNull();
    const { error } = await admin.from("products").update({ stock_quantity: 5 }).eq("id", product.id);
    expect(error?.message).toContain("STOCK_CONFLICT");
    expect((await admin.from("products").update({ stock_quantity: 6 }).eq("id", product.id)).error).toBeNull();
  });

  it("limits quote requests per email address", async () => {
    const product = await createProduct(50);
    const anon = anonClient();
    const payload = requestPayload([{ product_id: product.id, quantity: 1 }], isoDate(5), isoDate(5), "busy@example.com");
    for (let i = 0; i < 5; i++) expect((await anon.rpc("submit_quote_request", payload)).error).toBeNull();
    expect((await anon.rpc("submit_quote_request", payload)).error?.message).toContain("TOO_MANY_REQUESTS");
  });
});
