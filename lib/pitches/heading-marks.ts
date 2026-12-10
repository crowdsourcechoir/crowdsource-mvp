import type { CopyBlock } from "@/app/sobeca-song-garden/content";
import { plainPitchText } from "@/lib/pitches/rich-text";
import { paragraphDrawsIndent, sectionOwner } from "@/lib/pitches/section-indent";

/** Lime marks for the four season headings. */
export type HeadingMark = "rocket" | "ritual" | "dates" | "season";

/**
 * Launch is a rocket. Build the ritual is a loop. Special dates is a calendar.
 * Celebrate the season is a star. Other headings keep the lime bar.
 */
export function headingMarkFor(text: string): HeadingMark | null {
  const line = plainPitchText(text).replace(/\s+/g, " ").trim();
  if (/^launch\b/i.test(line)) return "rocket";
  if (/\britual\b/i.test(line)) return "ritual";
  if (/special dates/i.test(line)) return "dates";
  if (/celebrate the season/i.test(line)) return "season";
  return null;
}

/** Body under a marked heading lines up with the words, past the icon. */
export function paragraphUsesHeadingMark(blocks: CopyBlock[], index: number): boolean {
  if (!paragraphDrawsIndent(blocks, index)) return false;
  const owner = sectionOwner(blocks, index);
  if (!owner || owner.type !== "heading2") return false;
  return headingMarkFor(owner.text) !== null;
}
