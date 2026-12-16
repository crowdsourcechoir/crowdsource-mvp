import type { CopyBlock, HeadingIcon } from "@/app/sobeca-song-garden/content";
import { plainPitchText } from "@/lib/pitches/rich-text";
import { paragraphDrawsIndent, sectionOwner } from "@/lib/pitches/section-indent";

/** Lime marks a Heading 2 can wear. */
export type HeadingMark = HeadingIcon;

export const HEADING_MARKS: readonly HeadingMark[] = [
  "rocket",
  "ritual",
  "dates",
  "season",
  "connection",
  "vision",
  "opening",
  "momentum",
];

export const HEADING_MARK_LABEL: Record<HeadingMark, string> = {
  rocket: "Rocket",
  ritual: "Loop",
  dates: "Calendar",
  season: "Star",
  connection: "Link",
  vision: "Eye",
  opening: "Mic",
  momentum: "Arrow",
};

const MARKS = new Set<string>(HEADING_MARKS);

export function headingIconFrom(value: unknown): HeadingIcon | "none" | undefined {
  if (value === "none") return "none";
  if (typeof value === "string" && MARKS.has(value)) return value as HeadingIcon;
  return undefined;
}

/**
 * Launch is a rocket. Build the ritual is a loop. Special dates is a calendar.
 * Celebrate the season is a star. The Human+Tech Week value points pick a link,
 * an eye, a microphone, and an arrow.
 */
export function headingMarkFor(text: string): HeadingMark | null {
  const line = plainPitchText(text).replace(/\s+/g, " ").trim();
  if (/^launch\b/i.test(line)) return "rocket";
  if (/\britual\b/i.test(line)) return "ritual";
  if (/special dates/i.test(line)) return "dates";
  if (/celebrate the season/i.test(line)) return "season";
  if (/connection across disciplines/i.test(line)) return "connection";
  if (/vision people can feel/i.test(line)) return "vision";
  if (/signature opening/i.test(line)) return "opening";
  if (/momentum for the week/i.test(line)) return "momentum";
  return null;
}

/** Chosen mark wins. "none" keeps the bar. Otherwise the words can still pick a mark. */
export function resolveHeadingMark(block: CopyBlock): HeadingMark | null {
  if (block.type !== "heading2") return null;
  if (block.icon === "none") return null;
  if (block.icon) return block.icon;
  return headingMarkFor(block.text);
}

/** Body under a marked heading lines up with the words, past the icon. */
export function paragraphUsesHeadingMark(blocks: CopyBlock[], index: number): boolean {
  if (!paragraphDrawsIndent(blocks, index)) return false;
  const owner = sectionOwner(blocks, index);
  if (!owner) return false;
  return resolveHeadingMark(owner) !== null;
}
