import { describe, expect, it } from "vitest";
import { safeRedirectPath } from "@/lib/safe-redirect";

describe("safeRedirectPath", () => {
  it("keeps same-site paths", () => {
    expect(safeRedirectPath("/compte/devis")).toBe("/compte/devis");
    expect(safeRedirectPath("/admin?statut=pending")).toBe("/admin?statut=pending");
  });

  it("rejects every off-site form", () => {
    for (const bad of ["//evil.com", "/\\evil.com", "/\\/evil.com", "https://evil.com", "evil.com", "/\t/evil.com", "", undefined, 42]) {
      expect(safeRedirectPath(bad), String(bad)).toBe("/compte");
    }
  });
});
