import { beforeAll, describe, expect, it } from "vitest";
import { estimateTotalCents, lineBilledDays, lineTotalCents, quoteTotals } from "@/lib/pricing";

// Default duration grid from migration 20261201000029_duration_pricing.sql.
const DEFAULT_GRID = [1, 1.5, 2, 2.5, 3, 3.25, 3.5];
import {
  acceptedQuote,
  anonClient,
  createProduct,
  createUser,
  isoDate,
  pgClient,
  requestPayload,
  service,
  submitRequest,
  type Client,
} from "./helpers";

let admin: Client;

beforeAll(async () => {
  admin = (await createUser("admin")).client;
});

describe("catalog access", () => {
  it("lets visitors read active products only", async () => {
    const active = await createProduct(3);
    const hidden = await createProduct(3, { active: false });
    const anon = anonClient();
    const { data } = await anon.from("products").select("id").in("id", [active.id, hidden.id]);
    expect(data?.map((p) => p.id)).toEqual([active.id]);
  });

  it("refuses catalog writes from visitors and customers", async () => {
    const { client } = await createUser();
    const { data: category } = await service.from("categories").select("id").limit(1).single();
    const attempt = { category_id: category!.id, name: "Pirate", slug: "pirate", daily_price_cents: 1 };
    expect((await anonClient().from("products").insert(attempt)).error).not.toBeNull();
    expect((await client.from("products").insert(attempt)).error).not.toBeNull();
    const product = await createProduct(1);
    await client.from("products").update({ daily_price_cents: 1 }).eq("id", product.id);
    const { data } = await service.from("products").select("daily_price_cents").eq("id", product.id).single();
    expect(data?.daily_price_cents).toBe(1000);
  });

  it("searches products by name", async () => {
    const product = await createProduct(2);
    const { data } = await anonClient().from("products").select("id").ilike("name", `%${product.slug}%`);
    expect(data?.map((p) => p.id)).toEqual([product.id]);
  });
});

describe("authentication and roles", () => {
  it("creates a customer profile on sign-up", async () => {
    const { id, client } = await createUser();
    const { data } = await client.from("profiles").select("role, first_name").eq("id", id).single();
    expect(data).toEqual({ role: "customer", first_name: "Test" });
  });

  it("forbids a customer from promoting themself", async () => {
    const { id, client } = await createUser();
    const { error } = await client.from("profiles").update({ role: "admin" }).eq("id", id);
    expect(error?.message).toContain("FORBIDDEN");
    const { data } = await service.from("profiles").select("role").eq("id", id).single();
    expect(data?.role).toBe("customer");
  });

  it("lets a customer edit their own profile but not read others", async () => {
    const a = await createUser();
    const b = await createUser();
    const { error } = await a.client.from("profiles").update({ phone: "0611223344" }).eq("id", a.id);
    expect(error).toBeNull();
    const { data } = await a.client.from("profiles").select("id").eq("id", b.id);
    expect(data).toEqual([]);
  });
});

describe("quote request submission", () => {
  it("prices lines from the database, not from the browser", async () => {
    const product = await createProduct(10, { priceCents: 2500 });
    const start = isoDate(10);
    const end = isoDate(12);
    const request = await submitRequest(anonClient(), [{ product_id: product.id, quantity: 4 }], start, end);
    expect(request.request_number).toMatch(/^DEM-\d{4}-\d{6}$/);
    expect(request.estimated_total_cents).toBe(estimateTotalCents([{ quantity: 4, dailyPriceCents: 2500 }], 3, DEFAULT_GRID));
    const { data: items } = await service.from("quote_items").select("*").eq("quote_request_id", request.id);
    expect(items).toHaveLength(1);
    expect(items![0]).toMatchObject({ daily_price_cents: 2500, days: 3, billed_days: 2, quantity: 4, line_total_cents: 20000 });
  });

  it("merges duplicate lines and generates unique numbers", async () => {
    const product = await createProduct(10);
    const items = [
      { product_id: product.id, quantity: 2 },
      { product_id: product.id, quantity: 3 },
    ];
    const r1 = await submitRequest(anonClient(), items, isoDate(5), isoDate(5));
    const r2 = await submitRequest(anonClient(), items, isoDate(5), isoDate(5));
    expect(r1.request_number).not.toBe(r2.request_number);
    const { data } = await service.from("quote_items").select("quantity").eq("quote_request_id", r1.id);
    expect(data).toEqual([{ quantity: 5 }]);
  });

  it("rejects invalid carts", async () => {
    const product = await createProduct(3);
    const inactive = await createProduct(3, { active: false });
    const anon = anonClient();
    const cases: [Parameters<typeof requestPayload>, string][] = [
      [[[{ product_id: product.id, quantity: 4 }], isoDate(3), isoDate(4)], "INVALID_QUANTITY"],
      [[[{ product_id: product.id, quantity: 0 }], isoDate(3), isoDate(4)], "INVALID_QUANTITY"],
      [[[{ product_id: inactive.id, quantity: 1 }], isoDate(3), isoDate(4)], "PRODUCT_UNAVAILABLE"],
      [[[{ product_id: product.id, quantity: 1 }], isoDate(-1), isoDate(2)], "INVALID_DATES"],
      [[[{ product_id: product.id, quantity: 1 }], isoDate(5), isoDate(3)], "INVALID_DATES"],
      [[[], isoDate(3), isoDate(4)], "EMPTY_CART"],
    ];
    for (const [args, code] of cases) {
      const { error } = await anon.rpc("submit_quote_request", requestPayload(...args));
      expect(error?.message, code).toContain(code);
    }
  });

  it("never lets visitors write or read requests directly", async () => {
    const anon = anonClient();
    const { error } = await anon.from("quote_requests").insert({
      first_name: "a", last_name: "b", email: "a@b.fr", phone: "0600000000",
      event_type: "x", event_address: "y", start_date: isoDate(3), end_date: isoDate(3),
    });
    expect(error).not.toBeNull();
    const product = await createProduct(2);
    await submitRequest(anon, [{ product_id: product.id, quantity: 1 }], isoDate(3), isoDate(3));
    const { data } = await anon.from("quote_requests").select("id");
    expect(data ?? []).toEqual([]);
  });

  it("applies the same inclusive 366-day limit as quote requests to availability", async () => {
    const product = await createProduct(2);
    const check = (start: string | null, end: string | null) =>
      anonClient().rpc("product_availability", { p_product_ids: [product.id], p_start: start!, p_end: end! });
    expect((await check(isoDate(10), isoDate(10))).error).toBeNull(); // 1 day
    expect((await check(isoDate(10), isoDate(375))).error).toBeNull(); // 366 days
    for (const [start, end] of [
      [isoDate(10), isoDate(376)], // 367 days
      [isoDate(10), isoDate(9)],
      [null, isoDate(10)],
      [isoDate(10), null],
    ]) {
      expect((await check(start, end)).error?.message).toContain("INVALID_DATES");
    }
    const anon = anonClient();
    expect((await anon.rpc("submit_quote_request", requestPayload([{ product_id: product.id, quantity: 1 }], isoDate(10), isoDate(375)))).error).toBeNull();
    expect((await anon.rpc("submit_quote_request", requestPayload([{ product_id: product.id, quantity: 1 }], isoDate(10), isoDate(376)))).error?.message).toContain("INVALID_DATES");
  });

  it("does not reserve stock", async () => {
    const product = await createProduct(2);
    await submitRequest(anonClient(), [{ product_id: product.id, quantity: 2 }], isoDate(20), isoDate(21));
    const { data } = await anonClient().rpc("product_availability", {
      p_product_ids: [product.id],
      p_start: isoDate(20),
      p_end: isoDate(21),
    });
    expect(data?.[0].available).toBe(2);
  });
});

describe("customer data isolation", () => {
  it("shows a customer only their own requests and non-draft quotes, never internal notes", async () => {
    const a = await createUser();
    const b = await createUser();
    const product = await createProduct(5);
    const own = await submitRequest(a.client, [{ product_id: product.id, quantity: 1 }], isoDate(8), isoDate(9));
    const other = await submitRequest(b.client, [{ product_id: product.id, quantity: 1 }], isoDate(8), isoDate(9));

    const { data: visible } = await a.client.from("quote_requests").select("id").in("id", [own.id, other.id]);
    expect(visible?.map((r) => r.id)).toEqual([own.id]);

    await admin.from("quote_request_notes").insert({ quote_request_id: own.id, body: "Client difficile" });
    const { data: notes } = await a.client.from("quote_request_notes").select("id");
    expect(notes ?? []).toEqual([]);

    const { data: quote } = await admin
      .from("quotes")
      .insert({ quote_request_id: own.id, user_id: a.id, valid_until: isoDate(30), start_date: isoDate(8), end_date: isoDate(9) })
      .select()
      .single();
    expect((await a.client.from("quotes").select("id").eq("id", quote!.id)).data).toEqual([]);
    const { data: viaToken } = await anonClient().rpc("get_quote_by_token", { p_token: quote!.public_token });
    expect(viaToken).toBeNull();

    await admin.from("quotes").update({ status: "sent" }).eq("id", quote!.id);
    expect((await a.client.from("quotes").select("id").eq("id", quote!.id)).data).toHaveLength(1);
    expect((await b.client.from("quotes").select("id").eq("id", quote!.id)).data).toEqual([]);
  });

  it("hides rentals and stock history from customers", async () => {
    const { client } = await createUser();
    expect((await client.from("rentals").select("id")).data).toEqual([]);
    expect((await client.from("stock_movements").select("id")).data).toEqual([]);
    expect((await client.from("audit_log").select("id")).data).toEqual([]);
  });

  it("attaches guest requests to an account once its email is confirmed", async () => {
    const email = `guest-${crypto.randomUUID().slice(0, 8)}@example.com`;
    const product = await createProduct(2);
    const { data: request } = await anonClient().rpc(
      "submit_quote_request",
      requestPayload([{ product_id: product.id, quantity: 1 }], isoDate(4), isoDate(4), email),
    );
    const { data: user } = await service.auth.admin.createUser({ email, password: `Pw-${crypto.randomUUID()}`, email_confirm: true });
    const { data } = await service.from("quote_requests").select("user_id").eq("id", (request as { id: string }).id).single();
    expect(data?.user_id).toBe(user.user!.id);
  });
});

describe("quote management", () => {
  it("computes totals in the database and locks sent quotes", async () => {
    const product = await createProduct(10);
    const request = await submitRequest(anonClient(), [{ product_id: product.id, quantity: 2 }], isoDate(6), isoDate(7));
    const { data: quote } = await admin
      .from("quotes")
      .insert({
        quote_request_id: request.id,
        valid_until: isoDate(30),
        start_date: isoDate(6),
        end_date: isoDate(7),
        delivery_fee_cents: 5000,
        extra_fees_cents: 1500,
        discount_cents: 2000,
      })
      .select()
      .single();
    const lines = [
      { quantity: 2, unit_price_cents: 1250, days: 2 },
      { quantity: 1, unit_price_cents: 9900, days: 1 },
    ];
    await admin.from("quote_items_pricing").insert(lines.map((l, i) => ({ ...l, quote_id: quote!.id, label: `L${i}` })));
    const { data: saved } = await admin.from("quotes").select("subtotal_cents, total_cents").eq("id", quote!.id).single();
    const expected = quoteTotals({
      lines: lines.map((l) => ({ quantity: l.quantity, unitPriceCents: l.unit_price_cents, days: l.days })),
      deliveryFeeCents: 5000,
      extraFeesCents: 1500,
      discountCents: 2000,
      grid: DEFAULT_GRID,
    });
    expect(saved).toEqual({ subtotal_cents: expected.subtotalCents, total_cents: expected.totalCents });

    const { data: requestRow } = await service.from("quote_requests").select("status").eq("id", request.id).single();
    expect(requestRow?.status).toBe("in_review");

    await admin.from("quotes").update({ status: "sent" }).eq("id", quote!.id);
    const { error: lineError } = await admin.from("quote_items_pricing").insert({ quote_id: quote!.id, label: "x", quantity: 1, unit_price_cents: 1, days: 1 });
    expect(lineError?.message).toContain("QUOTE_LOCKED");
    const { error: feeError } = await admin.from("quotes").update({ discount_cents: 0 }).eq("id", quote!.id);
    expect(feeError?.message).toContain("QUOTE_LOCKED");
    const { data: quoted } = await service.from("quote_requests").select("status").eq("id", request.id).single();
    expect(quoted?.status).toBe("quoted");
  });

  it("rejects a discount larger than the total", async () => {
    const product = await createProduct(1);
    const request = await submitRequest(anonClient(), [{ product_id: product.id, quantity: 1 }], isoDate(6), isoDate(6));
    const { error } = await admin.from("quotes").insert({
      quote_request_id: request.id, valid_until: isoDate(30), start_date: isoDate(6), end_date: isoDate(6), discount_cents: 100,
    });
    expect(error?.message).toContain("quotes_total_check");
  });

  it("lets the customer accept or refuse once, and only while valid", async () => {
    const product = await createProduct(5);
    const quote = await acceptedQuote(admin, product.id, 1, isoDate(9), isoDate(9));
    const again = await anonClient().rpc("respond_to_quote", { p_token: quote.public_token, p_accept: false });
    expect(again.error?.message).toContain("QUOTE_NOT_PENDING");

    const request = await submitRequest(anonClient(), [{ product_id: product.id, quantity: 1 }], isoDate(9), isoDate(9));
    const { data: expired } = await service
      .from("quotes")
      .insert({ quote_request_id: request.id, status: "sent", issue_date: isoDate(-10), valid_until: isoDate(-1), start_date: isoDate(9), end_date: isoDate(9) })
      .select()
      .single();
    const late = await anonClient().rpc("respond_to_quote", { p_token: expired!.public_token, p_accept: true });
    expect(late.error?.message).toContain("QUOTE_EXPIRED");

    const unknown = await anonClient().rpc("respond_to_quote", { p_token: crypto.randomUUID(), p_accept: true });
    expect(unknown.error?.message).toContain("QUOTE_NOT_FOUND");
  });

  it("refuses illegal status transitions", async () => {
    const product = await createProduct(1);
    const request = await submitRequest(anonClient(), [{ product_id: product.id, quantity: 1 }], isoDate(6), isoDate(6));
    const { data: quote } = await admin
      .from("quotes")
      .insert({ quote_request_id: request.id, valid_until: isoDate(30), start_date: isoDate(6), end_date: isoDate(6) })
      .select()
      .single();
    const { error } = await admin.from("quotes").update({ status: "accepted" }).eq("id", quote!.id);
    expect(error?.message).toContain("INVALID_TRANSITION");
  });
});

describe("stock availability and rental confirmation", () => {
  it("rejects overlapping rentals beyond stock", async () => {
    const product = await createProduct(5);
    const q1 = await acceptedQuote(admin, product.id, 3, isoDate(30), isoDate(32));
    const q2 = await acceptedQuote(admin, product.id, 3, isoDate(32), isoDate(34));
    expect((await admin.rpc("confirm_rental", { p_quote_id: q1.id })).error).toBeNull();
    const conflict = await admin.rpc("confirm_rental", { p_quote_id: q2.id });
    expect(conflict.error?.message).toContain("STOCK_CONFLICT");
    const { data: rentals } = await service.from("rentals").select("id").eq("quote_id", q2.id);
    expect(rentals).toEqual([]); // the whole confirmation was rolled back
  });

  it("accepts adjacent periods and the exact stock boundary", async () => {
    const product = await createProduct(5);
    const a = await acceptedQuote(admin, product.id, 5, isoDate(40), isoDate(42));
    const b = await acceptedQuote(admin, product.id, 5, isoDate(43), isoDate(45));
    expect((await admin.rpc("confirm_rental", { p_quote_id: a.id })).error).toBeNull();
    expect((await admin.rpc("confirm_rental", { p_quote_id: b.id })).error).toBeNull();
  });

  it("uses the daily peak, not the sum of every overlapping rental", async () => {
    const product = await createProduct(5);
    const early = await acceptedQuote(admin, product.id, 3, isoDate(50), isoDate(51));
    const late = await acceptedQuote(admin, product.id, 3, isoDate(54), isoDate(55));
    const long = await acceptedQuote(admin, product.id, 2, isoDate(50), isoDate(55));
    for (const q of [early, late, long]) {
      expect((await admin.rpc("confirm_rental", { p_quote_id: q.id })).error).toBeNull();
    }
    const { data } = await anonClient().rpc("product_availability", {
      p_product_ids: [product.id],
      p_start: isoDate(50),
      p_end: isoDate(55),
    });
    expect(data?.[0]).toMatchObject({ stock_quantity: 5, available: 0 });
    const { data: gap } = await anonClient().rpc("product_availability", {
      p_product_ids: [product.id],
      p_start: isoDate(52),
      p_end: isoDate(53),
    });
    expect(gap?.[0].available).toBe(3);
  });

  it("frees stock when a rental is cancelled or returned", async () => {
    const product = await createProduct(2);
    const first = await acceptedQuote(admin, product.id, 2, isoDate(60), isoDate(61));
    const second = await acceptedQuote(admin, product.id, 2, isoDate(60), isoDate(61));
    const { data: rentalId } = await admin.rpc("confirm_rental", { p_quote_id: first.id });
    expect((await admin.rpc("confirm_rental", { p_quote_id: second.id })).error?.message).toContain("STOCK_CONFLICT");
    await admin.from("rentals").update({ status: "cancelled" }).eq("id", rentalId!);
    expect((await admin.rpc("confirm_rental", { p_quote_id: second.id })).error).toBeNull();
  });

  it("rechecks stock when an admin extends a rental", async () => {
    const product = await createProduct(2);
    const a = await acceptedQuote(admin, product.id, 2, isoDate(70), isoDate(71));
    const b = await acceptedQuote(admin, product.id, 2, isoDate(72), isoDate(73));
    const { data: rentalA } = await admin.rpc("confirm_rental", { p_quote_id: a.id });
    await admin.rpc("confirm_rental", { p_quote_id: b.id });
    const { error } = await admin.from("rentals").update({ end_date: isoDate(72) }).eq("id", rentalA!);
    expect(error?.message).toContain("STOCK_CONFLICT");
  });

  it("only lets admins confirm, and only accepted quotes", async () => {
    const product = await createProduct(3);
    const quote = await acceptedQuote(admin, product.id, 1, isoDate(80), isoDate(80));
    const { client } = await createUser();
    expect((await client.rpc("confirm_rental", { p_quote_id: quote.id })).error?.message).toContain("FORBIDDEN");
    expect((await anonClient().rpc("confirm_rental", { p_quote_id: quote.id })).error).not.toBeNull();
    expect((await admin.rpc("confirm_rental", { p_quote_id: quote.id })).error).toBeNull();
    expect((await admin.rpc("confirm_rental", { p_quote_id: quote.id })).error?.message).toContain("RENTAL_EXISTS");

    const request = await submitRequest(anonClient(), [{ product_id: product.id, quantity: 1 }], isoDate(80), isoDate(80));
    const { data: draft } = await admin
      .from("quotes")
      .insert({ quote_request_id: request.id, valid_until: isoDate(30), start_date: isoDate(80), end_date: isoDate(80) })
      .select()
      .single();
    expect((await admin.rpc("confirm_rental", { p_quote_id: draft!.id })).error?.message).toContain("QUOTE_NOT_ACCEPTED");
  });

  it("tracks the rental lifecycle and logs stock movements", async () => {
    const product = await createProduct(4);
    const quote = await acceptedQuote(admin, product.id, 2, isoDate(90), isoDate(91));
    const { data: rentalId } = await admin.rpc("confirm_rental", { p_quote_id: quote.id });
    const { data: request } = await service.from("quote_requests").select("status").eq("id", quote.quote_request_id).single();
    expect(request?.status).toBe("confirmed");

    expect((await admin.from("rentals").update({ status: "closed" }).eq("id", rentalId!)).error?.message).toContain("INVALID_TRANSITION");
    for (const status of ["preparing", "delivered", "returned", "closed"] as const) {
      const { error } = await admin.from("rentals").update({ status }).eq("id", rentalId!);
      expect(error, status).toBeNull();
    }
    const { data: moves } = await admin
      .from("stock_movements")
      .select("reason, quantity_delta")
      .eq("rental_id", rentalId!)
      .order("created_at");
    expect(moves).toEqual([
      { reason: "rental_out", quantity_delta: -2 },
      { reason: "rental_return", quantity_delta: 2 },
    ]);
    const { data: rental } = await admin.from("rentals").select("closed_at, delivered_at").eq("id", rentalId!).single();
    expect(rental?.closed_at).not.toBeNull();
    expect(rental?.delivered_at).not.toBeNull();
  });

  it("lets only one of two truly concurrent confirmations take the last units", async () => {
    const { id: adminId, client: adminClient } = await createUser("admin");
    const product = await createProduct(5);
    const first = await acceptedQuote(adminClient, product.id, 3, isoDate(70), isoDate(72));
    const second = await acceptedQuote(adminClient, product.id, 3, isoDate(71), isoDate(73));

    // Two independent Postgres sessions, each acting as the admin through PostgREST's JWT settings.
    const [a, b, observer] = await Promise.all([pgClient(), pgClient(), pgClient()]);
    const asAdmin = async (db: Awaited<ReturnType<typeof pgClient>>) => {
      await db.query("begin");
      await db.query("select set_config('role', 'authenticated', true), set_config('request.jwt.claims', $1, true)", [
        JSON.stringify({ sub: adminId, role: "authenticated" }),
      ]);
    };
    try {
      await asAdmin(a);
      await asAdmin(b);
      const bPid = (await b.query("select pg_backend_pid() as pid")).rows[0].pid;
      // A confirms and keeps its transaction (and the product row lock) open.
      await a.query("select public.confirm_rental($1)", [first.id]);
      // B starts its confirmation while A is still running: it must wait on A's lock.
      const bResult = b.query("select public.confirm_rental($1)", [second.id]).then(
        () => ({ ok: true as const }),
        (e: Error) => ({ ok: false as const, message: e.message }),
      );
      // Deterministic: proceed only once B is observed blocked on a lock, never after a fixed delay.
      for (let i = 0; ; i++) {
        const { rows } = await observer.query("select wait_event_type from pg_stat_activity where pid = $1", [bPid]);
        if (rows[0]?.wait_event_type === "Lock") break;
        if (i > 200) throw new Error("second confirmation never waited on the first one's lock");
        await new Promise((r) => setTimeout(r, 25));
      }
      await a.query("commit");
      const outcome = await bResult;
      await b.query("rollback");
      expect(outcome).toMatchObject({ ok: false });
      expect(outcome.ok === false && outcome.message).toContain("STOCK_CONFLICT");
    } finally {
      await Promise.all([a, b, observer].map((db) => db.end()));
    }

    const { data: rentals } = await service.from("rentals").select("quote_id, rental_items(product_id, quantity)").in("quote_id", [first.id, second.id]);
    expect(rentals).toEqual([{ quote_id: first.id, rental_items: [{ product_id: product.id, quantity: 3 }] }]);
    const { data } = await anonClient().rpc("product_availability", { p_product_ids: [product.id], p_start: isoDate(70), p_end: isoDate(73) });
    expect(data?.[0]).toMatchObject({ stock_quantity: 5, available: 2 });
  });
});

describe("duration pricing parity (SQL trigger vs src/lib/pricing.ts)", () => {
  async function productWith(degressive: boolean, priceCents = 1999) {
    const product = await createProduct(10, { priceCents });
    if (!degressive) await service.from("products").update({ degressive_pricing: false }).eq("id", product.id);
    return product;
  }
  async function draftQuote() {
    const anchor = await createProduct(10);
    const request = await submitRequest(anonClient(), [{ product_id: anchor.id, quantity: 1 }], isoDate(80), isoDate(86));
    const { data, error } = await admin
      .from("quotes")
      .insert({ quote_request_id: request.id, valid_until: isoDate(30), start_date: isoDate(80), end_date: isoDate(86) })
      .select("id")
      .single();
    if (error) throw error;
    return data.id;
  }
  async function addLine(quoteId: string, productId: string | null, days: number, quantity = 3, unit = 1999) {
    const { data, error } = await admin
      .from("quote_items_pricing")
      .insert({ quote_id: quoteId, product_id: productId, label: "Ligne", quantity, unit_price_cents: unit, days })
      .select("id, billed_days, line_total_cents")
      .single();
    if (error) throw error;
    return data;
  }
  const line = async (id: string) =>
    (await service.from("quote_items_pricing").select("billed_days, line_total_cents").eq("id", id).single()).data!;

  it("bills degressive products and custom lines on the grid, other products every day, to the cent", async () => {
    const quoteId = await draftQuote();
    const degressive = await productWith(true);
    const flat = await productWith(false);
    const cases = [
      { productId: degressive.id, flag: true },
      { productId: flat.id, flag: false },
      { productId: null, flag: true }, // custom line follows the grid
    ];
    let subtotal = 0;
    for (const { productId, flag } of cases) {
      for (const days of [1, 3, 7, 8, 30]) {
        const row = await addLine(quoteId, productId, days);
        const billed = lineBilledDays(days, DEFAULT_GRID, flag);
        expect(Number(row.billed_days), `${productId} × ${days} j`).toBe(billed);
        expect(row.line_total_cents).toBe(lineTotalCents(3, 1999, billed));
        subtotal += row.line_total_cents!; // generated column, typed nullable
      }
    }
    const { data: quote } = await service.from("quotes").select("subtotal_cents").eq("id", quoteId).single();
    expect(quote?.subtotal_cents).toBe(subtotal);
  });

  it("bills a weekend product one flat rate on quote and request lines", async () => {
    const weekend = await productWith(true, 15000);
    await service.from("products").update({ weekend_pricing: true }).eq("id", weekend.id);
    const quoteId = await draftQuote();
    for (const days of [1, 3, 7]) {
      const row = await addLine(quoteId, weekend.id, days, 2, 15000);
      expect(Number(row.billed_days)).toBe(lineBilledDays(days, DEFAULT_GRID, true, true));
      expect(row.line_total_cents).toBe(30000);
    }
    const request = await submitRequest(anonClient(), [{ product_id: weekend.id, quantity: 1 }], isoDate(80), isoDate(82));
    expect(request.estimated_total_cents).toBe(estimateTotalCents([{ quantity: 1, dailyPriceCents: 15000, weekend: true }], 3, DEFAULT_GRID));
  });

  it("applies the same rule to request lines", async () => {
    const flat = await productWith(false, 1000);
    const degressive = await productWith(true, 1000);
    const request = await submitRequest(anonClient(), [{ product_id: flat.id, quantity: 1 }, { product_id: degressive.id, quantity: 1 }], isoDate(80), isoDate(86));
    expect(request.estimated_total_cents).toBe(
      estimateTotalCents([{ quantity: 1, dailyPriceCents: 1000, degressive: false }, { quantity: 1, dailyPriceCents: 1000 }], 7, DEFAULT_GRID),
    );
  });

  it("recomputes billed days when the days or the product change, not otherwise", async () => {
    const quoteId = await draftQuote();
    const degressive = await productWith(true);
    const flat = await productWith(false);
    const { id } = await addLine(quoteId, degressive.id, 7);
    expect(Number((await line(id)).billed_days)).toBe(3.5);

    await admin.from("quote_items_pricing").update({ days: 3 }).eq("id", id);
    expect(Number((await line(id)).billed_days)).toBe(2);

    await admin.from("quote_items_pricing").update({ product_id: flat.id }).eq("id", id);
    expect(await line(id)).toEqual({ billed_days: 3, line_total_cents: 3 * 1999 * 3 });

    await admin.from("quote_items_pricing").update({ product_id: null }).eq("id", id);
    expect(Number((await line(id)).billed_days)).toBe(2);

    await admin.from("quote_items_pricing").update({ quantity: 4 }).eq("id", id);
    expect(await line(id)).toEqual({ billed_days: 2, line_total_cents: lineTotalCents(4, 1999, 2) });
  });

  it("keeps stored billed days when the grid changes, until the line's days or product change", async () => {
    const quoteId = await draftQuote();
    const degressive = await productWith(true);
    const kept = await addLine(quoteId, degressive.id, 7);
    const edited = await addLine(quoteId, degressive.id, 7);
    const flatGrid = [1];
    try {
      expect((await service.from("company_settings").update({ duration_coefficients: flatGrid }).eq("id", 1)).error).toBeNull();
      expect(await line(kept.id)).toEqual({ billed_days: 3.5, line_total_cents: kept.line_total_cents });
      await admin.from("quote_items_pricing").update({ days: 6 }).eq("id", edited.id);
      expect(Number((await line(edited.id)).billed_days)).toBe(lineBilledDays(6, flatGrid, true)); // 6
    } finally {
      await service.from("company_settings").update({ duration_coefficients: DEFAULT_GRID }).eq("id", 1);
    }
  });
});
