import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc }) }));

const { getAvailability } = await import("@/app/actions/cart");
const { AVAILABILITY_UNVERIFIED, availabilityError, currentAvailability, freeUnits } = await import("@/lib/availability");

const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";

describe("getAvailability", () => {
  beforeEach(() => {
    rpc.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("rejects invalid input without calling the RPC", async () => {
    for (const [ids, start, end] of [
      [[], "2027-01-01", "2027-01-02"],
      [["not-a-uuid"], "2027-01-01", "2027-01-02"],
      [[A], "2027-01-05", "2027-01-01"],
      [[A], "", "2027-01-01"],
    ] as const) {
      expect(await getAvailability([...ids], start, end)).toEqual({ ok: false, error: AVAILABILITY_UNVERIFIED });
    }
    expect(rpc).not.toHaveBeenCalled();
  });

  it("returns the free units per product, zero included", async () => {
    rpc.mockResolvedValue({ data: [{ product_id: A, stock_quantity: 5, available: 2 }, { product_id: B, stock_quantity: 3, available: 0 }], error: null });
    expect(await getAvailability([A, B], "2027-01-01", "2027-01-03")).toEqual({ ok: true, data: { [A]: 2, [B]: 0 } });
  });

  it("reports an RPC error as unverified, never as an empty map", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "INVALID_DATES", code: "P0001" } });
    expect(await getAvailability([A], "2027-01-01", "2027-01-03")).toEqual({ ok: false, error: AVAILABILITY_UNVERIFIED });
  });

  it("reports missing or malformed data as unverified", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    expect((await getAvailability([A], "2027-01-01", "2027-01-03")).ok).toBe(false);
    rpc.mockResolvedValue({ data: [{ product_id: A, available: "2" }], error: null });
    expect((await getAvailability([A], "2027-01-01", "2027-01-03")).ok).toBe(false);
  });
});

describe("availability state", () => {
  const success = { ok: true as const, data: { [A]: 2, [B]: 0 } };

  it("is null without a valid period and loading until the matching response arrives", () => {
    expect(currentAvailability(null, null)).toBeNull();
    expect(currentAvailability(null, "k1")).toEqual({ loading: true });
  });

  it("ignores a response fetched for an older period or item list", () => {
    const stored = { key: "2027-01-01_2027-01-03_a", result: success };
    expect(currentAvailability(stored, "2027-01-02_2027-01-04_a")).toEqual({ loading: true });
    expect(currentAvailability(stored, "2027-01-01_2027-01-03_a")).toBe(success);
  });

  it("distinguishes enough, too few, zero, unknown and failed", () => {
    expect(freeUnits(success, A)).toBe(2); // 2 free: shortage only if more than 2 are requested
    expect(freeUnits(success, B)).toBe(0);
    expect(freeUnits(success, "missing")).toBeNull(); // incomplete response: no invented quantity
    expect(freeUnits({ loading: true }, A)).toBeNull();
    const failed = { ok: false as const, error: AVAILABILITY_UNVERIFIED };
    expect(freeUnits(failed, A)).toBeNull();
    expect(availabilityError(failed)).toBe(AVAILABILITY_UNVERIFIED);
    expect(availabilityError(success)).toBeNull();
    expect(availabilityError({ loading: true })).toBeNull();
  });
});
