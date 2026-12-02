import { describe, expect, it } from "vitest";
import { pagesUsingMedia } from "@/lib/cms/media-usage";

const IMG = "media/1111.jpg";
const now = Date.parse("2026-12-02T12:00:00Z");
const v = (page_id: string, publish_at: string, withImage: boolean) => ({ page_id, publish_at, content: { blocks: withImage ? [{ image: { url: `https://x/${IMG}` } }] : [] } });

describe("pagesUsingMedia", () => {
  it("ignores old history once the image was removed and republished", () => {
    const versions = [v("p1", "2026-11-01T00:00:00Z", true), v("p1", "2026-12-01T00:00:00Z", false)];
    expect(pagesUsingMedia(IMG, [{ id: "p1", draft: {} }], versions, now).size).toBe(0);
  });

  it("blocks when the live version still uses it", () => {
    const versions = [v("p1", "2026-11-01T00:00:00Z", false), v("p1", "2026-12-01T00:00:00Z", true)];
    expect([...pagesUsingMedia(IMG, [{ id: "p1", draft: {} }], versions, now)]).toEqual(["p1"]);
  });

  it("blocks when a scheduled version or the draft uses it", () => {
    const scheduled = [v("p1", "2026-12-01T00:00:00Z", false), v("p1", "2027-01-01T00:00:00Z", true)];
    expect(pagesUsingMedia(IMG, [{ id: "p1", draft: {} }], scheduled, now).has("p1")).toBe(true);
    expect(pagesUsingMedia(IMG, [{ id: "p2", draft: { image: IMG } }], [], now).has("p2")).toBe(true);
  });
});
