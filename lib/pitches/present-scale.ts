/** Slide content size on the live deck. 1 is the current full-screen layout. */
export const PRESENT_SCALE_MIN = 0.6;
export const PRESENT_SCALE_MAX = 1.4;
export const PRESENT_SCALE_STEP = 0.1;
export const PRESENT_SCALE_DEFAULT = 1;
export const PRESENT_SCALE_KEY = "csc-pitch-slide-scale";

export function clampPresentScale(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return PRESENT_SCALE_DEFAULT;
  const stepped = Math.round(value / PRESENT_SCALE_STEP) * PRESENT_SCALE_STEP;
  const clamped = Math.min(PRESENT_SCALE_MAX, Math.max(PRESENT_SCALE_MIN, stepped));
  return Math.round(clamped * 10) / 10;
}

export function readPresentScale(): number {
  if (typeof window === "undefined") return PRESENT_SCALE_DEFAULT;
  try {
    const raw = window.localStorage.getItem(PRESENT_SCALE_KEY);
    if (raw == null || raw === "") return PRESENT_SCALE_DEFAULT;
    return clampPresentScale(Number(raw));
  } catch {
    return PRESENT_SCALE_DEFAULT;
  }
}

export function writePresentScale(value: number): number {
  const scale = clampPresentScale(value);
  try {
    window.localStorage.setItem(PRESENT_SCALE_KEY, String(scale));
  } catch {
    /* The live deck still uses the chosen size for this visit. */
  }
  return scale;
}
