import { describe, expect, it } from "vitest";
import { activeSeason, festiveSchema, isFestiveActive, readSeason, seasonalGreeting } from "@/lib/theme";

describe("seasonal theme settings", () => {
  it("defaults each season to its dates around the current year end, enabled", () => {
    expect(readSeason({}, "festive", "2026-12-10")).toEqual({ enabled: true, starts_on: "2026-12-10", ends_on: "2027-01-05", message: "" });
    expect(readSeason(null, "festive", "2027-01-03")).toEqual({ enabled: true, starts_on: "2026-12-10", ends_on: "2027-01-05", message: "" });
    expect(readSeason({}, "newyear", "2026-12-10")).toEqual({ enabled: true, starts_on: "2026-12-26", ends_on: "2027-01-15", message: "" });
  });

  it("reads saved settings per season", () => {
    const festive = { enabled: false, starts_on: "2026-12-01", ends_on: "2027-01-10", message: "Bonnes fêtes !" };
    expect(readSeason({ ink: "#000000", festive }, "festive", "2026-12-15")).toEqual(festive);
    expect(readSeason({ festive }, "newyear", "2026-12-15").enabled).toBe(true);
  });

  it("is active only when enabled and today is inside the dates (both ends included)", () => {
    const f = { enabled: true, starts_on: "2026-12-01", ends_on: "2027-01-10", message: "" };
    expect(isFestiveActive(f, "2026-12-01")).toBe(true);
    expect(isFestiveActive(f, "2027-01-10")).toBe(true);
    expect(isFestiveActive(f, "2027-01-11")).toBe(false);
    expect(isFestiveActive(f, "2026-11-30")).toBe(false);
    expect(isFestiveActive({ ...f, enabled: false }, "2026-12-15")).toBe(false);
  });

  it("shows New Year over Christmas when both are active, and nothing when both are off", () => {
    expect(activeSeason({}, "2026-12-15")).toBe("festive");
    expect(activeSeason({}, "2026-12-31")).toBe("newyear");
    expect(activeSeason({}, "2027-01-10")).toBe("newyear");
    const off = { enabled: false, starts_on: "2026-12-01", ends_on: "2027-01-31" };
    expect(activeSeason({ newyear: off }, "2026-12-31")).toBe("festive");
    expect(activeSeason({ festive: off, newyear: off }, "2026-12-31")).toBeNull();
  });

  it("uses the admin message, or the season default, with {année} replaced", () => {
    expect(seasonalGreeting("newyear", "", "2026-12-31")).toBe("Bonne année 2027 ! Merci pour votre confiance");
    expect(seasonalGreeting("newyear", "", "2027-01-02")).toBe("Bonne année 2027 ! Merci pour votre confiance");
    expect(seasonalGreeting("festive", "Fêtes {année} -10 %", "2026-12-15")).toBe("Fêtes 2027 -10 %");
    expect(readSeason({ newyear: { enabled: true, starts_on: "2026-12-26", ends_on: "2027-01-15" } }, "newyear").message).toBe("");
    expect(festiveSchema.safeParse({ enabled: true, starts_on: "2026-12-26", ends_on: "2027-01-15", message: "x".repeat(161) }).success).toBe(false);
  });

  it("handles Valentine's Day and Halloween within one year, rolling to next year once over", () => {
    expect(readSeason({}, "halloween", "2026-12-10")).toMatchObject({ starts_on: "2027-10-24", ends_on: "2027-11-01" });
    expect(readSeason({}, "halloween", "2026-10-28")).toMatchObject({ starts_on: "2026-10-24", ends_on: "2026-11-01" });
    expect(readSeason({}, "valentin", "2027-01-20")).toMatchObject({ starts_on: "2027-02-07", ends_on: "2027-02-15" });
    expect(readSeason({}, "festive", "2027-01-10")).toMatchObject({ starts_on: "2027-12-10", ends_on: "2028-01-05" });
    expect(activeSeason({}, "2027-02-14")).toBe("valentin");
    expect(activeSeason({}, "2026-10-31")).toBe("halloween");
    expect(activeSeason({}, "2027-03-01")).toBeNull();
  });

  it("rejects an end date before the start", () => {
    expect(festiveSchema.safeParse({ enabled: true, starts_on: "2027-01-05", ends_on: "2026-12-10" }).success).toBe(false);
  });
});
