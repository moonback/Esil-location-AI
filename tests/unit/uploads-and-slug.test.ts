import { describe, expect, it } from "vitest";
import { slugify } from "@/lib/slug";
import { sniffImageType, validateImage } from "@/lib/uploads";

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0];
const file = (bytes: number[], name: string, type: string) => new File([new Uint8Array(bytes)], name, { type });

describe("image upload validation", () => {
  it("recognises real formats from their signature", () => {
    expect(sniffImageType(new Uint8Array(PNG))).toBe("image/png");
    expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    const webp = [..."RIFF"].map((c) => c.charCodeAt(0)).concat([0, 0, 0, 0], [..."WEBP"].map((c) => c.charCodeAt(0)));
    expect(sniffImageType(new Uint8Array(webp))).toBe("image/webp");
  });

  it("rejects a script renamed as an image", async () => {
    const fake = file([...new TextEncoder().encode("<svg onload=alert(1)>")], "photo.png", "image/png");
    const result = await validateImage(fake, ["image/png", "image/jpeg"], 1024);
    expect(result.ok).toBe(false);
  });

  it("enforces size and allowed types", async () => {
    expect((await validateImage(file(PNG, "a.png", "image/png"), ["image/png"], 4)).ok).toBe(false);
    expect((await validateImage(file(PNG, "a.png", "image/png"), ["image/jpeg"], 1024)).ok).toBe(false);
    const ok = await validateImage(file(PNG, "a.png", "image/png"), ["image/png"], 1024);
    expect(ok.ok && ok.image.ext).toBe("png");
    expect((await validateImage("not a file", ["image/png"], 1024)).ok).toBe(false);
  });
});

describe("slugify", () => {
  it("produces database-valid slugs", () => {
    expect(slugify("Chaise Napoléon III")).toBe("chaise-napoleon-iii");
    expect(slugify("  Table 180 × 75 cm !! ")).toBe("table-180-75-cm");
    expect(slugify("Œuvre & Décor")).toBe("oeuvre-decor");
    expect(slugify("Été")).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });
});
