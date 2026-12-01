import { describe, expect, it } from "vitest";
import { validateTeasers } from "../src/lib/teasers";

describe("18+ teaser rules", () => {
  it("accepts 4 images and 1 short video only after the coverage rule is accepted", () => {
    expect(validateTeasers({ images: 4, videos: 1, attested: true, videoSeconds: 12, videoBytes: 1000 }).ok).toBe(true);
    const nude = validateTeasers({ images: 1, videos: 0, attested: false });
    expect(nude.ok).toBe(false);
    if (!nude.ok) expect(nude.error).toMatch(/underwear/i);
  });

  it("rejects a fifth image, a second video, and a long clip", () => {
    expect(validateTeasers({ images: 5, videos: 0, attested: true }).ok).toBe(false);
    expect(validateTeasers({ images: 1, videos: 2, attested: true }).ok).toBe(false);
    expect(validateTeasers({ images: 0, videos: 1, attested: true, videoSeconds: 21 }).ok).toBe(false);
  });
});
