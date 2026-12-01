import { describe, expect, it } from "vitest";
import { logisticsDetails } from "@/lib/email/templates";

describe("logisticsDetails", () => {
  it("lists delivery hours and site access, skipping unanswered items", () => {
    expect(
      logisticsDetails({ delivery_time: "09:30:00", return_time: null, access_floor: 0, access_lift: "freight", access_easy: false, access_wide_door: true, access_stairs: null }),
    ).toEqual(["Livraison souhaitée à 09h30", "Rez-de-chaussée", "Monte-charge", "Porte assez large"]);
  });

  it("uses pickup wording at the depot", () => {
    expect(logisticsDetails({ delivery_mode: "pickup", delivery_time: "08:00", return_time: "18:15" })).toEqual(["Retrait souhaité à 08h00", "Retour souhaité à 18h15"]);
  });

  it("returns nothing when no answer was given", () => {
    expect(logisticsDetails({})).toEqual([]);
  });
});
