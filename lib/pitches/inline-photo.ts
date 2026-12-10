/** Width of an inline supporting photo, as a percent of its text row. */
export const INLINE_PHOTO_WIDTH_MIN = 12;
export const INLINE_PHOTO_WIDTH_MAX = 56;
export const INLINE_PHOTO_WIDTH_DEFAULT = 24;
export const INLINE_PHOTO_WIDTH_STEP = 2;

/**
 * Clamps a stored photo width onto the slider steps.
 * The default size is omitted so existing decks keep the standard photo.
 */
export function clampInlinePhotoWidth(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const stepped = Math.round(value / INLINE_PHOTO_WIDTH_STEP) * INLINE_PHOTO_WIDTH_STEP;
  const clamped = Math.min(INLINE_PHOTO_WIDTH_MAX, Math.max(INLINE_PHOTO_WIDTH_MIN, stepped));
  return clamped === INLINE_PHOTO_WIDTH_DEFAULT ? undefined : clamped;
}

export function resolveInlinePhotoWidth(value: unknown): number {
  return clampInlinePhotoWidth(value) ?? INLINE_PHOTO_WIDTH_DEFAULT;
}
