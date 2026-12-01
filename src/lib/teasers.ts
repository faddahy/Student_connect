/** Shown before a creator can save 18+ teasers. This is a rule, not a picture. */
export const TEASER_RULE =
  "Teasers are a preview of a subscription. No naked picture. Underwear must cover the major genitals, no matter how small.";

export const TEASER_IMAGE_SLOTS = 4;
export const TEASER_VIDEO_SLOTS = 1;
export const TEASER_VIDEO_MAX_SECONDS = 20;
export const TEASER_VIDEO_MAX_BYTES = 8 * 1024 * 1024;

export function validateTeasers(input: {
  images: number;
  videos: number;
  attested: boolean;
  videoSeconds?: number | null;
  videoBytes?: number | null;
}): { ok: true } | { ok: false; error: string } {
  if (input.images < 0 || input.videos < 0) return { ok: false, error: "Upload real files." };
  if (input.images > TEASER_IMAGE_SLOTS) return { ok: false, error: "Use at most 4 teaser images." };
  if (input.videos > TEASER_VIDEO_SLOTS) return { ok: false, error: "Use one short video." };
  if (input.images + input.videos < 1) return { ok: false, error: "Add a teaser image or a short video." };
  if (input.videoSeconds != null && input.videoSeconds > TEASER_VIDEO_MAX_SECONDS) {
    return { ok: false, error: "The teaser video must be 20 seconds or shorter." };
  }
  if (input.videoBytes != null && input.videoBytes > TEASER_VIDEO_MAX_BYTES) {
    return { ok: false, error: "The teaser video must be 8 MB or smaller." };
  }
  if (!input.attested) return { ok: false, error: TEASER_RULE };
  return { ok: true };
}
