import { describe, expect, it } from "vitest";
import { motionCompositionSchema } from "@/lib/motion/schema";

describe("motionCompositionSchema", () => {
  it("accepts a bounded storyboard scene", () => {
    const result = motionCompositionSchema.safeParse({
      scenes: [{
        durationFrames: 150,
        background: "#171613",
        accent: "#c7a45b",
        headline: "Votre événement, notre matériel",
        body: "Découvrez notre sélection pour vos réceptions.",
        layout: "center",
      }],
    });
    expect(result.success).toBe(true);
  });

  it("rejects executable or unsupported scene structures", () => {
    const result = motionCompositionSchema.safeParse({
      scenes: [{
        durationFrames: 150,
        background: "url(javascript:alert(1))",
        accent: "#c7a45b",
        headline: "Test",
        body: "",
        layout: "center",
        code: "alert(1)",
      }],
    });
    expect(result.success).toBe(false);
  });

  it("limits the number of scenes", () => {
    const scene = { durationFrames: 60, background: "#000000", accent: "#ffffff", headline: "Scene", body: "", layout: "center" };
    expect(motionCompositionSchema.safeParse({ scenes: Array.from({ length: 9 }, () => scene) }).success).toBe(false);
  });
});
