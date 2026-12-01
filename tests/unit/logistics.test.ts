import { describe, expect, it } from "vitest";
import { logisticsDetails } from "@/lib/email/templates";
import { joinAddress, quoteRequestContactSchema, quoteRequestFormSchema } from "@/lib/validation";

describe("quote request addresses", () => {
  const form = {
    delivery_mode: "delivery", first_name: "A", last_name: "B", email: "a@b.fr", phone: "0601020304", event_type: "Mariage",
    event_street: "12 rue des Lilas", event_postcode: "78520", event_city: "Limay",
    delivery_street: "", delivery_postcode: "", delivery_city: "",
    delivery_time: "", return_time: "", access_floor: "", access_lift: "", access_easy: false, access_wide_door: false, access_stairs: false, comment: "",
  };

  it("joins the parts into one complete address the server accepts", () => {
    const address = joinAddress(" 12 rue des Lilas ", "78520", "Limay");
    expect(address).toBe("12 rue des Lilas, 78520 Limay");
    expect(quoteRequestContactSchema.shape.event_address.safeParse(address).success).toBe(true);
    expect(quoteRequestContactSchema.shape.event_address.safeParse("12 rue des Lilas").success).toBe(false);
  });

  it("requires a complete delivery address once started, unless picking up", () => {
    expect(quoteRequestFormSchema.safeParse(form).success).toBe(true);
    expect(quoteRequestFormSchema.safeParse({ ...form, event_postcode: "785" }).success).toBe(false);
    expect(quoteRequestFormSchema.safeParse({ ...form, delivery_street: "3 rue Haute" }).success).toBe(false);
    expect(quoteRequestFormSchema.safeParse({ ...form, delivery_mode: "pickup", delivery_street: "3 rue Haute" }).success).toBe(true);
  });
});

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
