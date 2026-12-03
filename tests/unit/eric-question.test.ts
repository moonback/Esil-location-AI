import { describe, expect, it } from "vitest";
import { ericQuestionSchema } from "@/lib/eric/config";

describe("ericQuestionSchema", () => {
  it("accepts a question with 2 to 6 options and defaults to single choice", () => {
    const parsed = ericQuestionSchema.parse({ question: " Combien d'invités ? ", options: ["Moins de 50", "Plus de 50"] });
    expect(parsed).toEqual({ question: "Combien d'invités ?", options: ["Moins de 50", "Plus de 50"], choix_multiple: false });
  });

  it("rejects an empty question, too few or too many options", () => {
    expect(ericQuestionSchema.safeParse({ question: " ", options: ["A", "B"] }).success).toBe(false);
    expect(ericQuestionSchema.safeParse({ question: "Q ?", options: ["A"] }).success).toBe(false);
    expect(ericQuestionSchema.safeParse({ question: "Q ?", options: ["A", "B", "C", "D", "E", "F", "G"] }).success).toBe(false);
  });
});
