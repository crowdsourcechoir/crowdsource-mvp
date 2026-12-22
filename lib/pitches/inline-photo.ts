/** Width of an inline supporting photo, as a percent of its text row. */
export const INLINE_PHOTO_WIDTH_MIN = 12;
export const INLINE_PHOTO_WIDTH_MAX = 80;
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

/** Width of a photo that stands alone on the page, as a percent of the page. */
export const PAGE_PHOTO_WIDTH_MIN = 16;
export const PAGE_PHOTO_WIDTH_MAX = 100;
export const PAGE_PHOTO_WIDTH_DEFAULT = 100;
export const PAGE_PHOTO_WIDTH_STEP = 2;

/** The full-page size is omitted so an existing photo stays as wide as the page. */
export function clampPagePhotoWidth(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const stepped = Math.round(value / PAGE_PHOTO_WIDTH_STEP) * PAGE_PHOTO_WIDTH_STEP;
  const clamped = Math.min(PAGE_PHOTO_WIDTH_MAX, Math.max(PAGE_PHOTO_WIDTH_MIN, stepped));
  return clamped === PAGE_PHOTO_WIDTH_DEFAULT ? undefined : clamped;
}

export function resolvePagePhotoWidth(value: unknown): number {
  return clampPagePhotoWidth(value) ?? PAGE_PHOTO_WIDTH_DEFAULT;
}

/**
 * Height of a video frame, as a percent of that video's width.
 * Omitted videos keep the file's own shape. A taller frame scales the picture up to fill it.
 */
export const PAGE_VIDEO_HEIGHT_MIN = 40;
export const PAGE_VIDEO_HEIGHT_MAX = 320;
export const PAGE_VIDEO_HEIGHT_STEP = 2;

export function clampPageVideoHeight(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const stepped = Math.round(value / PAGE_VIDEO_HEIGHT_STEP) * PAGE_VIDEO_HEIGHT_STEP;
  return Math.min(PAGE_VIDEO_HEIGHT_MAX, Math.max(PAGE_VIDEO_HEIGHT_MIN, stepped));
}
