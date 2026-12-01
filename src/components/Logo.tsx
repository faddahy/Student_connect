import { APP_NAME } from "@/lib/config";

/**
 * Letter green on the navy header (#0b1220).
 * Light enough to stay green and readable; the key stays white.
 */
export const LUCKEY_GREEN = "#3DDC97";
const KEY = "#FFFFFF";

/**
 * The k is the key: ring bow above the stem, the k arm and leg off the shaft,
 * and the key bit below the baseline. Geometry follows the designed wordmark.
 */
export function Logo({ small = false }: { small?: boolean }) {
  return (
    <span
      role="img"
      aria-label={APP_NAME}
      className={`inline-flex items-baseline font-extrabold leading-none tracking-[-0.04em] ${small ? "text-[1.65rem]" : "text-[2.75rem]"}`}
      style={{ color: LUCKEY_GREEN }}
    >
      <span>Luc</span>
      <span className="relative inline-block h-[0.72em] w-[0.72em] shrink-0" aria-hidden>
        <svg
          viewBox="0 0 90 160"
          className="absolute left-0 overflow-visible"
          style={{ width: "0.72em", height: "1.58em", bottom: "-0.42em" }}
        >
          <circle cx="34" cy="28" r="17.5" fill="none" stroke={KEY} strokeWidth="13" />
          <path fill={KEY} d={KEY_PATH} />
        </svg>
      </span>
      <span>ey</span>
    </span>
  );
}

/**
 * Local box: letter cap at y=50, baseline at y=118.
 * Bow sits above the cap. Teeth sit below the baseline.
 * The arm and leg are as heavy as the stem so the shape reads as a bold k.
 */
const KEY_PATH = [
  // Stem, overlapping the bottom of the bow stroke, through the baseline into the bit.
  "M 24 40",
  "h 20",
  "v 86",
  "h -20",
  "z",
  // Upper arm: heavy k-stroke, blunt tip, joined into the shaft.
  "M 36 68",
  "L 86 42",
  "L 90 70",
  "L 42 96",
  "z",
  // Lower leg: heavy k-stroke down to the baseline, joined into the shaft.
  "M 36 80",
  "L 90 106",
  "L 74 122",
  "L 36 98",
  "z",
  // Key bit under the baseline: a bar wider than the shaft, then a short tip.
  "M 10 112",
  "h 48",
  "v 14",
  "h -14",
  "v 14",
  "h -20",
  "v -14",
  "h -14",
  "z",
].join(" ");
