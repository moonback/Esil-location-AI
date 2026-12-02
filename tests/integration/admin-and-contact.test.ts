import { beforeAll, describe, expect, it } from "vitest";
import { acceptedQuote, anonClient, createProduct, createUser, isoDate, pgClient, requestPayload, service, submitRequest, type Client } from "./helpers";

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
    // Table: 2 days billed 1.5 on the default grid (migration 029) → 3000; Installation: 3000.
    expect(data).toMatchObject({ subtotal_cents: 6000, total_cents: 6000 + 1500 - 500, conditions: "Acompte 30 %" });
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

describe("create_quote_from_request", () => {
  async function request(mode: "delivery" | "pickup" = "delivery") {
    const a = await createProduct(10, { priceCents: 1200 });
    const b = await createProduct(10, { priceCents: 800 });
    const items = [{ product_id: a.id, quantity: 2 }, { product_id: b.id, quantity: 3 }];
    const { data, error } = await anonClient().rpc("submit_quote_request", { ...requestPayload(items, isoDate(12), isoDate(14)), p_delivery_mode: mode });
    if (error) throw error;
    return { id: (data as { id: string }).id, a, b };
  }
  const settings = async () => (await service.from("company_settings").select("delivery_fee_cents, quote_validity_days, quote_default_conditions").eq("id", 1).single()).data!;

  it("creates the quote and its lines from the request stored in the database", async () => {
    const { id: adminId, client } = await createUser("admin");
    const { id, a, b } = await request();
    // A later catalogue price change must not leak into the quote: prices come from the request lines.
    await service.from("products").update({ daily_price_cents: 9999 }).eq("id", a.id);
    const { data: quoteId, error } = await client.rpc("create_quote_from_request", { p_request_id: id });
    expect(error).toBeNull();
    const cfg = await settings();
    const pgDb = await pgClient();
    const dbValidUntil = (await pgDb.query("select to_char(current_date + $1::int, 'YYYY-MM-DD') as d", [cfg.quote_validity_days])).rows[0].d;
    await pgDb.end();
    const { data: quote } = await service
      .from("quotes")
      .select("quote_request_id, status, start_date, end_date, valid_until, delivery_fee_cents, conditions, created_by, quote_items_pricing(product_id, label, quantity, unit_price_cents, days, sort_order)")
      .eq("id", quoteId!)
      .single();
    expect(quote).toMatchObject({
      quote_request_id: id,
      status: "draft",
      start_date: isoDate(12),
      end_date: isoDate(14),
      valid_until: dbValidUntil, // the database's current_date (UTC), not the local date
      delivery_fee_cents: cfg.delivery_fee_cents,
      conditions: cfg.quote_default_conditions,
      created_by: adminId,
    });
    // submit_quote_request groups the cart, so request lines are stored in no cart order;
    // the quote keeps the order in which the request lines are stored.
    const db = await pgClient();
    const stored = (await db.query("select product_id from public.quote_items where quote_request_id = $1 order by created_at, ctid", [id])).rows;
    await db.end();
    const expected = { [a.id]: { label: a.name, quantity: 2, unit_price_cents: 1200 }, [b.id]: { label: b.name, quantity: 3, unit_price_cents: 800 } };
    expect(quote!.quote_items_pricing.sort((x, y) => x.sort_order - y.sort_order)).toEqual(
      stored.map(({ product_id }, i) => ({ product_id, ...expected[product_id], days: 3, sort_order: i })),
    );
  });

  it("charges no delivery fee for a pickup request", async () => {
    const { id } = await request("pickup");
    const { data: quoteId } = await admin.rpc("create_quote_from_request", { p_request_id: id });
    expect((await service.from("quotes").select("delivery_fee_cents").eq("id", quoteId!).single()).data?.delivery_fee_cents).toBe(0);
  });

  it("refuses an unknown request and keeps an empty request explicit", async () => {
    const missing = crypto.randomUUID();
    expect((await admin.rpc("create_quote_from_request", { p_request_id: missing })).error?.message).toContain("REQUEST_NOT_FOUND");
    expect((await service.from("quotes").select("id").eq("quote_request_id", missing)).data).toEqual([]);
    // Same as the former action: a request without lines gives an empty draft to fill in.
    const { id } = await request();
    await service.from("quote_items").delete().eq("quote_request_id", id);
    const { data: quoteId, error } = await admin.rpc("create_quote_from_request", { p_request_id: id });
    expect(error).toBeNull();
    expect((await service.from("quote_items_pricing").select("id").eq("quote_id", quoteId!)).data).toEqual([]);
  });

  it("rolls the header back when a line fails", async () => {
    const { id, b } = await request();
    const db = await pgClient();
    // Test-only trigger: fails the second line, after the header and first line were inserted.
    await db.query(`create function public.test_fail_line() returns trigger language plpgsql as $$
      begin if new.product_id = '${b.id}' then raise exception 'FORCED_LINE_ERROR'; end if; return new; end $$`);
    await db.query("create trigger test_fail_line before insert on public.quote_items_pricing for each row execute function public.test_fail_line()");
    try {
      const { error } = await admin.rpc("create_quote_from_request", { p_request_id: id });
      expect(error?.message).toContain("FORCED_LINE_ERROR");
    } finally {
      await db.query("drop trigger test_fail_line on public.quote_items_pricing; drop function public.test_fail_line()");
      await db.end();
    }
    expect((await service.from("quotes").select("id").eq("quote_request_id", id)).data).toEqual([]);
  });

  it("is admin-only", async () => {
    const { id } = await request();
    const { client: customer } = await createUser();
    expect((await customer.rpc("create_quote_from_request", { p_request_id: id })).error?.message).toContain("FORBIDDEN");
    expect((await anonClient().rpc("create_quote_from_request", { p_request_id: id })).error).not.toBeNull();
    expect((await service.from("quotes").select("id").eq("quote_request_id", id)).data).toEqual([]);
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
