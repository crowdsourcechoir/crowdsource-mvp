/** Pitch photos stay modest. Square videos for a deck can be a full clip. */
export const PITCH_IMAGE_MAX_BYTES = 20 * 1024 * 1024;
export const PITCH_VIDEO_MAX_BYTES = 200 * 1024 * 1024;

export function pitchUploadLimitError(kind: "image" | "video", size: number): string | null {
  const max = kind === "video" ? PITCH_VIDEO_MAX_BYTES : PITCH_IMAGE_MAX_BYTES;
  if (size > 0 && size <= max) return null;
  const label = kind === "video" ? "Video" : "Photo";
  const mb = Math.round(max / (1024 * 1024));
  return `${label} must be under ${mb}MB.`;
}
