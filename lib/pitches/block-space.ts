import type { CopyBlock } from "@/app/sobeca-song-garden/content";
import { plainPitchText } from "@/lib/pitches/rich-text";

/** Blank text is not a line of space. A divider, photo, or real sentence still counts. */
export function pitchBlockCountsForSpace(block: CopyBlock): boolean {
  if (block.type === "divider" || block.type === "table") return true;
  if (block.type === "image" || block.type === "video") return Boolean(block.src.trim());
  if (block.type === "list") return block.items.some((item) => item.trim());
  if ("image" in block && block.image) return true;
  if ("text" in block) return Boolean(plainPitchText(block.text).trim());
  return true;
}

/**
 * Keep a description with the bullet above it, and leave a larger gap before the next bullet.
 * The gap under the bullet is small, but not tight enough to touch the letters.
 */
export function pitchFollowMargin(
  type: CopyBlock["type"],
  previous?: CopyBlock["type"],
  footer = false,
  grouped = false,
): string {
  if (footer && type === "paragraph") return "";
  // A divider is only the line. The next block needs a break of space under it.
  if (previous === "divider" && (type === "title" || type === "heading" || type === "heading2" || type === "heading3" || type === "paragraph")) {
    return "mt-6 sm:mt-8";
  }
  // The first line under a subhead, and every indented line after it, stay with that header.
  if (type === "paragraph" && (previous === "heading2" || grouped)) return "mt-2 sm:mt-3";
  if (type === "heading2" && (previous === "paragraph" || previous === "heading3")) return "mt-8 sm:mt-11";
  if (type === "heading2") return "mt-4";
  if (type === "heading3" && previous === "heading2") return "mt-1";
  if (type === "paragraph") return "mt-5";
  if (type === "heading3") return "mt-3";
  return "";
}
