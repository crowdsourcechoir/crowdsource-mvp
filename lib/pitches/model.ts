import type { CopyBlock, InlineMediaSide, ListItemMedia, PitchSlide } from "@/app/sobeca-song-garden/content";
import { CONFERENCE_BELLEVUE_NAME, CONFERENCE_BELLEVUE_PROMPT, conferenceBellevueSlides } from "@/lib/pitches/conference-bellevue";
import { GATHER_PITCH_NAME, GATHER_PITCH_PROMPT, gatherSlides } from "@/lib/pitches/gather";
import { INITIAL_MEETING_NAME, INITIAL_MEETING_PROMPT, initialMeetingSlides } from "@/lib/pitches/initial-meeting";
import {
  HUMAN_TECH_WEEK_NAME,
  HUMAN_TECH_WEEK_PROMPT,
  humanTechWeekSlides,
  withHumanTechDeck,
} from "@/lib/pitches/human-tech-week";
import { NAFSA_LA_NAME, NAFSA_LA_PROMPT, nafsaLaSlides } from "@/lib/pitches/nafsa-la";
import { NAFSA_NAME, NAFSA_PROMPT, nafsaSlides } from "@/lib/pitches/nafsa";
import {
  FAN_CHANT_NAME,
  FAN_CHANT_PROMPT,
  fanChantGameDaySlide,
  fanChantSlides,
} from "@/lib/pitches/fan-chant";
import { STRATEGY_NAME, STRATEGY_PROMPT, strategySlides } from "@/lib/pitches/strategy";
import { YEAR_IN_REVIEW_NAME, YEAR_IN_REVIEW_PROMPT, yearInReviewSlides } from "@/lib/pitches/year-in-review";
import { WRAPPED_2026_NAME, WRAPPED_2026_PROMPT, wrapped2026Slides } from "@/lib/pitches/wrapped-2026";
import { VISIT_BELLEVUE_NAME, VISIT_BELLEVUE_PROMPT, visitBellevueSlides } from "@/lib/pitches/visit-bellevue";
import { pitchCategoryFrom, pitchWorkFrom } from "@/lib/pitches/library";
import { slideNameFrom } from "@/lib/pitches/structure";
import {
  allPitchLogos,
  defaultPitchLogoId,
  FENWAY_PITCH_ID,
  FENWAY_PITCH_SLUG,
  logoLabelFromFilename,
  resolvePitchLogo,
  sanitizeCustomPitchLogos,
  sanitizePitchLogoId,
  type CustomPitchLogo,
  type PitchLogo,
  type PitchLogoTone,
} from "@/lib/pitches/logo-library";
import { headingIconFrom } from "@/lib/pitches/heading-marks";
import { clampInlinePhotoWidth, clampPagePhotoWidth, clampPageVideoHeight } from "@/lib/pitches/inline-photo";
import { clampBlockSpan, normalizeRows } from "@/lib/pitches/structure";
import { overlayColor as storedOverlayColor } from "@/lib/pitches/photo-overlay";

const DEFAULT_COPY_COLOR = "#FFFFFF";

function safeCopyColor(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_COPY_COLOR;
  const color = value.trim();
  return /^#([0-9a-fA-F]{6})$/.test(color) ? color.toUpperCase() : DEFAULT_COPY_COLOR;
}

export const SOBECA_PITCH_ID = "sobeca-song-garden";
export const INITIAL_MEETING_ID = "initial-meeting";
export const STRATEGY_ID = "strategy";
export const VISIT_BELLEVUE_ID = "visit-bellevue";
export const CONFERENCE_BELLEVUE_ID = "conference-pitch-bellevue";
export const NAFSA_ID = "nafsa-anthem";
export const NAFSA_LA_ID = "nafsa-la-2027";
export const HUMAN_TECH_WEEK_ID = "human-tech-week";
export const GATHER_PITCH_ID = "gather";
export const FAN_CHANT_ID = "fan-chant";
export const YEAR_IN_REVIEW_ID = "year-in-review";
export const WRAPPED_2026_ID = "2026-wrapped";

export const SOBECA_PITCH_PROMPT =
  "Public pitch for the SoBECA Song Garden: a living participatory arts initiative for the arts district, and an invitation to create it together.";

/** Client workspaces file a deck per deal. The shelf has room for that. */
const MAX_CUSTOM = 400;
const MAX_TEXT = 4000;
const MAX_PROMPT = 2000;
const MAX_NAME = 80;

/** Untouched built-in decks stay in the order they were added. A save moves that deck to the top. */
const BUILTIN_UPDATED_AT: Record<string, string> = {
  [WRAPPED_2026_ID]: "2026-12-17T18:00:00.000Z",
  [HUMAN_TECH_WEEK_ID]: "2026-12-15T20:30:00.000Z",
  [YEAR_IN_REVIEW_ID]: "2026-12-13T18:00:00.000Z",
  [FAN_CHANT_ID]: "2026-12-08T21:00:00.000Z",
  [GATHER_PITCH_ID]: "2026-11-13T01:55:00.000Z",
  [NAFSA_LA_ID]: "2026-11-13T01:45:00.000Z",
  [NAFSA_ID]: "2026-11-13T01:30:00.000Z",
  [CONFERENCE_BELLEVUE_ID]: "2026-11-12T20:00:00.000Z",
  [VISIT_BELLEVUE_ID]: "2026-11-08T20:00:00.000Z",
  [STRATEGY_ID]: "2026-10-15T20:00:00.000Z",
  [INITIAL_MEETING_ID]: "2026-09-01T20:00:00.000Z",
  [SOBECA_PITCH_ID]: "2026-06-01T20:00:00.000Z",
};

export type PitchAdmin = {
  id: string;
  slug: string;
  name: string;
  title: string;
  prompt: string;
  live: boolean;
  protected: boolean;
  href: string;
  builtin: boolean;
  organizationId: string | null;
  /** Resolved when the pitch is read for admin. Not stored on the pitch. */
  organizationName: string | null;
  /** Sales category key. Null when the pitch is uncategorized. */
  category: string | null;
  /** Sales workstream key. Null when the pitch is not filed under work. */
  workstream: string | null;
  /** Selected master logo id. Defaults to Crowdsource Choir (or Fan Chant Retro White on Fenway). */
  logo: string;
  /** Last save, or the built-in deck's introduction time. Newest sorts first. */
  updatedAt: string;
  slides: PitchSlide[];
};

export type LoadedPitch = Omit<PitchAdmin, "protected" | "organizationName"> & {
  passwordHash: string | null;
  logoAsset: PitchLogo;
};

export type PitchOverride = {
  name?: string;
  prompt?: string;
  /** Public address segment. Default page is /pitch/{slug}, unless publicPath says otherwise. */
  slug?: string;
  /** Exact visitor path, such as /2026-wrapped. Omitted when the default path is enough. */
  publicPath?: string;
  live?: boolean;
  slides?: PitchSlide[] | null;
  passwordHash?: string | null;
  /** Sales organization. Null clears a previous link. */
  organizationId?: string | null;
  /** Sales category key. Null clears it. */
  category?: string | null;
  /** Sales workstream key. Null clears it. */
  workstream?: string | null;
  /** Master logo id override. Null restores the deck's default logo. */
  logo?: string | null;
  updatedAt?: string;
};

export type CustomPitch = {
  id: string;
  slug: string;
  /** Exact visitor path when it is not /pitch/{slug}. */
  publicPath?: string;
  name: string;
  prompt: string;
  live: boolean;
  passwordHash: string | null;
  organizationId: string | null;
  category: string | null;
  workstream: string | null;
  logo?: string | null;
  slides: PitchSlide[];
  createdAt: string;
  updatedAt: string;
};

export type WebPitchesState = {
  overrides: Record<string, PitchOverride>;
  custom: CustomPitch[];
  logos?: CustomPitchLogo[];
};

export const EMPTY_WEB_PITCHES: WebPitchesState = { overrides: {}, custom: [] };

const WASH = "/pitch/shared/wash.jpg";
const SEED_PHOTO = "/pitch/initial-meeting/concert.jpg";

export function slugify(value: string): string {
  const slug = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || "pitch";
}

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** First segments that already belong to the site, so a pitch cannot take them over. */
const RESERVED_ROOTS = new Set([
  "admin",
  "api",
  "e",
  "events",
  "fan-chant",
  "for",
  "forgot",
  "g",
  "gather",
  "invite",
  "lab",
  "live",
  "p",
  "pitch",
  "reset-password",
  "reset-root-password",
  "resonance",
  "show",
  "sites",
  "sobeca-song-garden",
  "subscribe",
]);

/** Default public path. SoBECA, Gather, and Fan Chant keep their own pages until the address changes. */
export function hrefForPitch(id: string, slug: string): string {
  if (id === SOBECA_PITCH_ID && slug === SOBECA_PITCH_ID) return "/sobeca-song-garden";
  if (id === GATHER_PITCH_ID && slug === GATHER_PITCH_ID) return "/gather";
  if (id === FAN_CHANT_ID && slug === FAN_CHANT_ID) return "/fan-chant";
  return `/pitch/${slug}`;
}

/** Visitor path. A stored publicPath such as /2026-wrapped wins over the default. */
export function resolvePublicHref(id: string, slug: string, publicPath?: string | null): string {
  const fallback = hrefForPitch(id, slug);
  if (!publicPath) return fallback;
  const parsed = parsePitchUrl(publicPath, id);
  if ("error" in parsed || parsed.slug !== slug) return fallback;
  return parsed.href;
}

/**
 * Accept a full URL, a root path, a /pitch/slug, or a bare slug.
 * A bare slug stays at /pitch/{slug}. A path like /2026-wrapped is used as written.
 * SoBECA, Gather, and Fan Chant may also keep their own pages.
 */
export function parsePitchUrl(input: string, pitchId: string): { slug: string; href: string } | { error: string } {
  const raw = input.trim();
  const explicitPath = raw.startsWith("/") || /^https?:\/\//i.test(raw);
  let path = raw.toLowerCase();
  path = path.replace(/^https?:\/\/[^/]+/i, "");
  const query = path.search(/[?#]/);
  if (query >= 0) path = path.slice(0, query);
  if (!path.startsWith("/")) path = `/${path}`;
  path = path.replace(/\/+$/, "") || "/";
  if (pitchId === SOBECA_PITCH_ID && path === "/sobeca-song-garden") {
    return { slug: SOBECA_PITCH_ID, href: "/sobeca-song-garden" };
  }
  if (pitchId === GATHER_PITCH_ID && path === "/gather") return { slug: GATHER_PITCH_ID, href: "/gather" };
  if (pitchId === FAN_CHANT_ID && path === "/fan-chant") return { slug: FAN_CHANT_ID, href: "/fan-chant" };
  const prefixed = path.match(/^\/pitch\/([a-z0-9]+(?:-[a-z0-9]+)*)$/);
  if (prefixed) return { slug: prefixed[1], href: `/pitch/${prefixed[1]}` };
  const root = path.match(/^\/([a-z0-9]+(?:-[a-z0-9]+)*)$/);
  if (!root || root[1].length > 60) {
    return { error: "Use a path like /2026-wrapped or /pitch/anthem." };
  }
  const slug = root[1];
  if (slug === SOBECA_PITCH_ID && pitchId !== SOBECA_PITCH_ID) {
    return { error: "That address belongs to SoBECA Song Garden." };
  }
  if (slug === GATHER_PITCH_ID && pitchId !== GATHER_PITCH_ID) {
    return { error: "That address belongs to Gather Case Study." };
  }
  if (slug === FAN_CHANT_ID && pitchId !== FAN_CHANT_ID) {
    return { error: "That address belongs to Fan Chant." };
  }
  if (RESERVED_ROOTS.has(slug)) return { error: "That address is already part of the site." };
  if (!explicitPath) return { slug, href: `/pitch/${slug}` };
  return { slug, href: `/${slug}` };
}

export function uniqueSlug(base: string, taken: Set<string>): string {
  const root = base || "pitch";
  if (!taken.has(root)) return root;
  for (let n = 2; n < 1000; n += 1) {
    const next = `${root.slice(0, 56)}-${n}`;
    if (!taken.has(next)) return next;
  }
  return `${root.slice(0, 40)}-${taken.size + 2}`;
}

export function pitchTitle(slides: PitchSlide[], fallback: string): string {
  for (const slide of slides) {
    for (const block of slide.blocks) {
      if ((block.type === "title" || block.type === "heading") && block.text.trim()) {
        return block.text.trim().slice(0, 140);
      }
    }
  }
  return fallback;
}

export function pitchDescription(slides: PitchSlide[], fallback: string): string {
  for (const slide of slides) {
    for (const block of slide.blocks) {
      if ((block.type === "paragraph" || block.type === "line") && block.text.trim()) {
        return block.text.trim().slice(0, 180);
      }
    }
  }
  return fallback;
}

export function toAdmin(pitch: LoadedPitch): PitchAdmin {
  return {
    id: pitch.id,
    slug: pitch.slug,
    name: pitch.name,
    title: pitch.title,
    prompt: pitch.prompt,
    live: pitch.live,
    protected: Boolean(pitch.passwordHash),
    href: pitch.href,
    builtin: pitch.builtin,
    organizationId: pitch.organizationId,
    organizationName: null,
    category: pitch.category,
    workstream: pitch.workstream,
    logo: pitch.logo,
    updatedAt: pitch.updatedAt,
    slides: pitch.slides,
  };
}

function safeImage(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const url = value.trim();
  if (url.startsWith("/") && !url.startsWith("//") && !url.includes("..")) return url;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:") return url;
  } catch {
    return fallback;
  }
  return fallback;
}

/** Optional slide video. Same URL rules as photos; blank clears the field. */
function safeVideo(value: unknown): string | undefined {
  if (value == null) return undefined;
  if (typeof value !== "string") return undefined;
  const url = value.trim();
  if (!url) return undefined;
  return safeImage(url, "") || undefined;
}

function clip(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text) return null;
  return text.slice(0, max);
}

function washFrom(value: unknown, fallback?: number): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  if (value < 0 || value > 0.85) return fallback;
  return Math.round(value * 100) / 100;
}

function isValidInlineMediaEntry(entry: unknown): boolean {
  if (entry === null || entry === undefined) return true;
  if (typeof entry !== "object") return false;
  const media = entry as Partial<ListItemMedia>;
  if (typeof media.src !== "string" || media.src.length > 500) return false;
  if (media.alt !== undefined && (typeof media.alt !== "string" || media.alt.length > 300)) return false;
  if (media.side !== undefined && media.side !== "left" && media.side !== "right") return false;
  if (media.width !== undefined && (typeof media.width !== "number" || !Number.isFinite(media.width))) return false;
  if (media.video !== undefined && typeof media.video !== "boolean") return false;
  if (media.height !== undefined && (typeof media.height !== "number" || !Number.isFinite(media.height))) return false;
  return true;
}

function rowOk(value: unknown): boolean {
  if (value === undefined) return true;
  return typeof value === "string" && /^r-[a-z0-9]{4,12}$/.test(value);
}

function stampRow(block: CopyBlock, row: unknown): CopyBlock {
  if (typeof row !== "string" || !/^r-[a-z0-9]{4,12}$/.test(row)) {
    if (!block.row) return block;
    const next = { ...block };
    delete next.row;
    return next;
  }
  return { ...block, row };
}

function spanOk(value: unknown): boolean {
  return value === undefined || (typeof value === "number" && Number.isFinite(value));
}

function stampSpan(block: CopyBlock, span: unknown): CopyBlock {
  const next = clampBlockSpan(span);
  if (next === undefined) {
    if (block.span === undefined) return block;
    const copy = { ...block };
    delete copy.span;
    return copy;
  }
  if (block.span === next) return block;
  return { ...block, span: next };
}

function layoutFrom(block: CopyBlock): { row?: string; span?: number } {
  const span = clampBlockSpan(block.span);
  const row = typeof block.row === "string" && /^r-[a-z0-9]{4,12}$/.test(block.row) ? block.row : undefined;
  return { ...(row ? { row } : {}), ...(span !== undefined ? { span } : {}) };
}

function isBlock(value: unknown): value is CopyBlock {
  if (!value || typeof value !== "object") return false;
  const block = value as CopyBlock;
  if (!rowOk(block.row) || !spanOk(block.span)) return false;
  if (block.type === "list") {
    if (!Array.isArray(block.items) || !block.items.every((item) => typeof item === "string" && item.length <= MAX_TEXT)) {
      return false;
    }
    if (block.itemMedia !== undefined) {
      if (!Array.isArray(block.itemMedia) || block.itemMedia.length > 40 || !block.itemMedia.every(isValidInlineMediaEntry)) {
        return false;
      }
    }
    return true;
  }
  if (block.type === "table") {
    return (
      Array.isArray(block.headers) &&
      block.headers.every((header) => typeof header === "string" && header.length <= 200) &&
      Array.isArray(block.rows) &&
      block.rows.every(
        (row) => Array.isArray(row) && row.every((cell) => typeof cell === "string" && cell.length <= MAX_TEXT)
      )
    );
  }
  if (block.type === "image") {
    if (typeof block.src !== "string" || typeof block.alt !== "string" || block.alt.length > 300) return false;
    if (block.width !== undefined && (typeof block.width !== "number" || !Number.isFinite(block.width))) return false;
    return true;
  }
  if (block.type === "video") {
    if (typeof block.src !== "string" || block.src.length > 500 || typeof block.alt !== "string" || block.alt.length > 300) {
      return false;
    }
    if (block.width !== undefined && (typeof block.width !== "number" || !Number.isFinite(block.width))) return false;
    if (block.height !== undefined && (typeof block.height !== "number" || !Number.isFinite(block.height))) return false;
    return true;
  }
  if (block.type === "divider") return true;
  if (!("text" in block) || typeof block.text !== "string" || block.text.length > MAX_TEXT) return false;
  if (block.image !== undefined && (typeof block.image !== "string" || block.image.length > 500)) return false;
  if (block.imageAlt !== undefined && (typeof block.imageAlt !== "string" || block.imageAlt.length > 300)) return false;
  if (block.imageSide !== undefined && block.imageSide !== "left" && block.imageSide !== "right") return false;
  if (block.imageWidth !== undefined && (typeof block.imageWidth !== "number" || !Number.isFinite(block.imageWidth))) {
    return false;
  }
  if (block.imageVideo !== undefined && typeof block.imageVideo !== "boolean") return false;
  if (block.imageHeight !== undefined && (typeof block.imageHeight !== "number" || !Number.isFinite(block.imageHeight))) {
    return false;
  }
  return true;
}

export function isPitchSlide(value: unknown): value is PitchSlide {
  if (!value || typeof value !== "object") return false;
  const slide = value as PitchSlide;
  return (
    typeof slide.id === "string" &&
    /^[a-z0-9-]{1,40}$/.test(slide.id) &&
    typeof slide.image === "string" &&
    typeof slide.imageAlt === "string" &&
    slide.imageAlt.length <= 300 &&
    Array.isArray(slide.blocks) &&
    slide.blocks.length > 0 &&
    slide.blocks.length <= 40 &&
    slide.blocks.every(isBlock)
  );
}

function revealMode(value: unknown): "steps" | undefined {
  return value === "steps" ? "steps" : undefined;
}

function bottomCopy(value: unknown): string | undefined {
  return clip(value, MAX_TEXT) ?? undefined;
}

function salmonOverlay(value: unknown): "salmon" | undefined {
  return value === "salmon" ? "salmon" : undefined;
}

function overlayAmount(value: unknown, overlay: "salmon" | undefined): number | undefined {
  if (overlay !== "salmon" || typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const clamped = Math.min(1, Math.max(0, value));
  return Math.round(clamped * 100) / 100;
}

function explicitIndent(block: { indent?: boolean }): { indent: true } | { indent: false } | Record<string, never> {
  if (block.indent === true) return { indent: true };
  if (block.indent === false) return { indent: false };
  return {};
}

function sanitizeInlineMediaFields(block: {
  image?: unknown;
  imageAlt?: unknown;
  imageSide?: unknown;
  imageWidth?: unknown;
  imageVideo?: unknown;
  imageHeight?: unknown;
}): {
  image?: string;
  imageAlt?: string;
  imageSide?: InlineMediaSide;
  imageWidth?: number;
  imageVideo?: true;
  imageHeight?: number;
} {
  const src = safeImage(block.image, "");
  if (!src) return {};
  const alt = clip(block.imageAlt, 300) ?? undefined;
  const side: InlineMediaSide | undefined = block.imageSide === "right" ? "right" : undefined;
  const imageWidth = clampInlinePhotoWidth(block.imageWidth);
  const imageHeight = block.imageVideo === true ? clampPageVideoHeight(block.imageHeight) : undefined;
  return {
    image: src,
    ...(alt ? { imageAlt: alt } : {}),
    ...(side ? { imageSide: side } : {}),
    ...(imageWidth ? { imageWidth } : {}),
    ...(block.imageVideo === true ? { imageVideo: true as const } : {}),
    ...(imageHeight ? { imageHeight } : {}),
  };
}

function sanitizeListItemMedia(
  raw: unknown,
  itemCount: number
): Array<ListItemMedia | null> | undefined {
  if (!Array.isArray(raw) || itemCount <= 0) return undefined;
  let anyValid = false;
  const normalized: Array<ListItemMedia | null> = Array.from({ length: itemCount }, (_, index) => {
    const entry = raw[index];
    if (!entry || typeof entry !== "object") return null;
    const candidate = entry as Partial<ListItemMedia>;
    const src = safeImage(candidate.src, "");
    if (!src) return null;
    anyValid = true;
    const alt = clip(candidate.alt, 300) ?? undefined;
    const side: InlineMediaSide | undefined = candidate.side === "right" ? "right" : undefined;
    const width = clampInlinePhotoWidth(candidate.width);
    const height = candidate.video === true ? clampPageVideoHeight(candidate.height) : undefined;
    return {
      src,
      ...(alt ? { alt } : {}),
      ...(side ? { side } : {}),
      ...(width ? { width } : {}),
      ...(candidate.video === true ? { video: true as const } : {}),
      ...(height ? { height } : {}),
    };
  });
  return anyValid ? normalized : undefined;
}

function copyBlock(block: CopyBlock): CopyBlock {
  if (block.type === "list") {
    const items = block.items.slice();
    const itemMedia = sanitizeListItemMedia(block.itemMedia, items.length);
    return itemMedia ? { type: "list", items, itemMedia } : { type: "list", items };
  }
  if (block.type === "table") {
    return { ...block, headers: block.headers.slice(), rows: block.rows.map((row) => row.slice()) };
  }
  if (block.type === "image") {
    const width = clampPagePhotoWidth(block.width);
    return {
      type: "image",
      src: safeImage(block.src, SEED_PHOTO),
      alt: typeof block.alt === "string" ? block.alt.slice(0, 300) : "",
      ...(width ? { width } : {}),
    };
  }
  if (block.type === "video") {
    const width = clampPagePhotoWidth(block.width);
    const height = clampPageVideoHeight(block.height);
    return {
      type: "video",
      src: safeVideo(block.src) ?? "",
      alt: typeof block.alt === "string" ? block.alt.trim().slice(0, 300) : "",
      ...(width ? { width } : {}),
      ...(height ? { height } : {}),
    };
  }
  if (block.type === "divider") return { type: "divider" };
  if (!("text" in block)) return block;
  const bold = block.bold === true ? { bold: true as const } : {};
  const inlineMedia = sanitizeInlineMediaFields(block);
  if (block.type === "paragraph") {
    return {
      type: "paragraph",
      text: block.text,
      ...bold,
      ...(block.rule === true ? { rule: true as const } : {}),
      ...explicitIndent(block),
      ...inlineMedia,
    };
  }
  if (block.type === "heading2" || block.type === "heading3") {
    const icon = block.type === "heading2" ? headingIconFrom(block.icon) : undefined;
    return {
      type: block.type,
      text: block.text,
      ...bold,
      ...explicitIndent(block),
      ...inlineMedia,
      ...(icon ? { icon } : {}),
    };
  }
  return { type: block.type, text: block.text, ...bold, ...inlineMedia };
}

function sanitizeSlides(value: unknown): PitchSlide[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 40) return null;
  const slides = value.filter(isPitchSlide).map((slide) => {
    const grade = salmonOverlay(slide.photoOverlay);
    const video = safeVideo(slide.video);
    const videoLabel = video ? clip(slide.videoLabel, 120) ?? undefined : undefined;
    return {
      ...slide,
      image: safeImage(slide.image, SEED_PHOTO),
      ...(video ? { video, ...(videoLabel ? { videoLabel } : { videoLabel: undefined }) } : { video: undefined, videoLabel: undefined }),
      name: slideNameFrom(slide.name),
      wash: washFrom(slide.wash),
      copyColor: typeof slide.copyColor === "string" ? safeCopyColor(slide.copyColor) : undefined,
      reveal: revealMode(slide.reveal),
      bottom: bottomCopy(slide.bottom),
      photoOverlay: grade,
      photoOverlayAmount: overlayAmount(slide.photoOverlayAmount, grade),
      photoOverlayColor: grade ? storedOverlayColor(slide.photoOverlayColor) : undefined,
      blocks: normalizeRows(slide.blocks.map((block) => stampSpan(stampRow(copyBlock(block), block.row), block.span))),
    };
  });
  if (slides.length !== value.length) return null;
  const ids = new Set(slides.map((slide) => slide.id));
  if (ids.size !== slides.length) return null;
  return slides;
}

/** The editor's full deck: added and deleted slides and blocks are kept. */
export function acceptSlides(value: unknown): PitchSlide[] | null {
  return sanitizeSlides(value);
}

const TEXT_STYLES = new Set(["kicker", "title", "heading", "heading2", "heading3", "paragraph", "line"]);

function overlayBlock(base: CopyBlock, incoming: unknown): CopyBlock {
  if (!incoming || typeof incoming !== "object") return base;
  const next = incoming as CopyBlock;
  if (
    TEXT_STYLES.has(base.type) &&
    TEXT_STYLES.has(next.type) &&
    "text" in next &&
    typeof next.text === "string"
  ) {
    const indent =
      (next.type === "paragraph" || next.type === "heading2" || next.type === "heading3") &&
      (next.indent === true || next.indent === false)
        ? { indent: next.indent }
        : {};
    const inlineMedia = sanitizeInlineMediaFields(next);
    const icon = next.type === "heading2" ? headingIconFrom(next.icon) : undefined;
    return {
      type: next.type,
      text: next.text.slice(0, MAX_TEXT),
      ...(next.bold === true ? { bold: true as const } : {}),
      ...(next.type === "paragraph" && next.rule === true ? { rule: true as const } : {}),
      ...(icon ? { icon } : {}),
      ...indent,
      ...inlineMedia,
      ...layoutFrom(next),
    } as CopyBlock;
  }
  if (next.type !== base.type) return base;

  if (base.type === "list" && next.type === "list" && Array.isArray(next.items) && next.items.length === base.items.length) {
    const items = base.items.map((item, index) =>
      typeof next.items[index] === "string" ? next.items[index].slice(0, MAX_TEXT) : item
    );
    const itemMedia = sanitizeListItemMedia(next.itemMedia ?? base.itemMedia, items.length);
    const layout = layoutFrom(next);
    return itemMedia ? { type: "list", items, itemMedia, ...layout } : { type: "list", items, ...layout };
  }

  if (base.type === "table" && next.type === "table" && Array.isArray(next.rows)) {
    return {
      ...base,
      headers: base.headers.map((header, index) =>
        typeof next.headers?.[index] === "string" ? next.headers[index].slice(0, 200) : header
      ),
      rows: base.rows.map((row, rowIndex) =>
        row.map((cell, cellIndex) => {
          const value = next.rows?.[rowIndex]?.[cellIndex];
          return typeof value === "string" ? value.slice(0, MAX_TEXT) : cell;
        })
      ),
      ...layoutFrom(next),
    };
  }

  if ("text" in base && "text" in next && typeof next.text === "string") {
    return { ...base, text: next.text.slice(0, MAX_TEXT) };
  }

  if (base.type === "image" && next.type === "image") {
    const width = clampPagePhotoWidth(next.width ?? base.width);
    return {
      ...base,
      alt: typeof next.alt === "string" ? next.alt.slice(0, 300) : base.alt,
      src: safeImage(next.src, base.src),
      ...(width ? { width } : { width: undefined }),
      ...layoutFrom(next),
    };
  }

  if (base.type === "video" && next.type === "video") {
    const width = clampPagePhotoWidth(next.width ?? base.width);
    const height = clampPageVideoHeight("height" in next ? next.height : base.height);
    return {
      ...base,
      alt: typeof next.alt === "string" ? next.alt.trim().slice(0, 300) : base.alt,
      src: safeVideo(next.src) ?? base.src,
      ...(width ? { width } : { width: undefined }),
      ...(height ? { height } : { height: undefined }),
      ...layoutFrom(next),
    };
  }

  if (base.type === "divider" && next.type === "divider") {
    return { type: "divider", ...layoutFrom(next) };
  }

  return base;
}

/** Keep the deck's structure. Saved words, photos, and copy color replace the defaults. */
export function mergeSlides(base: PitchSlide[], incoming: unknown): PitchSlide[] {
  const stored = Array.isArray(incoming) ? incoming : [];
  return base.map((slide) => {
    const match = stored.find(
      (item) => item && typeof item === "object" && (item as PitchSlide).id === slide.id
    ) as PitchSlide | undefined;
    if (!match) return { ...slide, blocks: slide.blocks.map((block) => ({ ...block })) };
    const video = Object.prototype.hasOwnProperty.call(match, "video")
      ? safeVideo(match.video)
      : slide.video;
    const videoLabel = video
      ? clip(match.videoLabel, 120) ?? (Object.prototype.hasOwnProperty.call(match, "videoLabel") ? undefined : slide.videoLabel)
      : undefined;
    return {
      ...slide,
      image: safeImage(match.image, slide.image),
      imageAlt: typeof match.imageAlt === "string" && match.imageAlt.trim() ? match.imageAlt.trim().slice(0, 300) : slide.imageAlt,
      ...(video ? { video, ...(videoLabel ? { videoLabel } : { videoLabel: undefined }) } : { video: undefined, videoLabel: undefined }),
      copyColor: typeof match.copyColor === "string" ? safeCopyColor(match.copyColor) : slide.copyColor,
      bottom: bottomCopy(match.bottom),
      wash: washFrom(match.wash, slide.wash),
      blocks: slide.blocks.map((block, index) => overlayBlock(block, match.blocks?.[index])),
    };
  });
}

export function seedSlides(name: string, prompt: string): PitchSlide[] {
  const title = name.trim().slice(0, MAX_NAME) || "New pitch";
  const brief = prompt.trim().slice(0, MAX_PROMPT) || "A new Crowdsource Choir pitch.";
  return [
    {
      id: "title",
      image: SEED_PHOTO,
      imageAlt: "A concert crowd with hands raised toward a band and neon screens",
      wash: 0.28,
      blocks: [
        { type: "title", text: title },
        { type: "kicker", text: "Pitch" },
        { type: "paragraph", text: brief },
        { type: "line", text: title },
      ],
    },
    {
      id: "invitation",
      image: WASH,
      imageAlt: "Magenta and teal color washing across a dark field",
      wash: 0.45,
      blocks: [
        { type: "heading", text: "What could we create together?" },
        { type: "paragraph", text: brief },
        { type: "line", text: "Make the moment undeniable." },
      ],
    },
  ];
}

function cloneSlides(slides: PitchSlide[]): PitchSlide[] {
  return slides.map((slide) => ({
    ...slide,
    blocks: slide.blocks.map((block) =>
      block.type === "list"
        ? {
            type: "list" as const,
            items: block.items.slice(),
            ...(block.itemMedia
              ? { itemMedia: block.itemMedia.map((media) => (media ? { ...media } : null)) }
              : {}),
          }
        : block.type === "table"
          ? { ...block, headers: block.headers.slice(), rows: block.rows.map((row) => row.slice()) }
          : { ...block }
    ),
  }));
}

function hashOrNull(value: unknown): string | null {
  return typeof value === "string" && value.includes(":") ? value : null;
}

const ORG_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A sales organization id, null when the link is cleared, or undefined when the value is absent. */
export function organizationIdFrom(value: unknown): string | null | undefined {
  if (value == null) return value === null ? null : undefined;
  if (typeof value !== "string") return undefined;
  const id = value.trim().toLowerCase();
  if (!id) return undefined;
  return ORG_ID.test(id) ? id : undefined;
}

/** A sales category key, or null when the pitch is left uncategorized. */
export function categoryFrom(value: unknown): string | null {
  return pitchCategoryFrom(value);
}

/** A sales workstream key, or null when the pitch is not filed under work. */
export function workstreamFrom(value: unknown): string | null {
  return pitchWorkFrom(value);
}

function timeFrom(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return null;
  return new Date(time).toISOString();
}

function libraryFields(
  id: string,
  slug: string,
  name: string,
  stored: { category?: string | null; workstream?: string | null; logo?: string | null; updatedAt?: string } | undefined,
  logos?: readonly CustomPitchLogo[]
): {
  category: string | null;
  workstream: string | null;
  logo: string;
  logoAsset: PitchLogo;
  updatedAt: string;
} {
  const logo =
    sanitizePitchLogoId(stored?.logo, logos) ??
    defaultPitchLogoId({ id, slug, name });
  return {
    category: categoryFrom(stored?.category ?? null),
    workstream: workstreamFrom(stored?.workstream ?? null),
    logo,
    logoAsset: resolvePitchLogo(logo, logos),
    updatedAt: timeFrom(stored?.updatedAt) ?? BUILTIN_UPDATED_AT[id] ?? "2026-01-01T00:00:00.000Z",
  };
}

function sanitizeOverride(value: unknown, id: string, logos?: readonly CustomPitchLogo[]): PitchOverride | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const source = value as PitchOverride;
  const override: PitchOverride = {};
  const name = clip(source.name, MAX_NAME);
  const prompt = clip(source.prompt, MAX_PROMPT);
  if (name) override.name = name;
  if (prompt) override.prompt = prompt;
  if (typeof source.slug === "string" && source.slug.trim()) {
    const slug = slugify(source.slug);
    if (SLUG_PATTERN.test(slug)) override.slug = slug;
  }
  if (typeof source.publicPath === "string" && source.publicPath.trim()) {
    const parsed = parsePitchUrl(source.publicPath, id);
    if (!("error" in parsed) && (!override.slug || override.slug === parsed.slug)) {
      override.slug = parsed.slug;
      if (parsed.href !== hrefForPitch(id, parsed.slug)) override.publicPath = parsed.href;
    }
  }
  if (typeof source.live === "boolean") override.live = source.live;
  if (source.passwordHash === null) override.passwordHash = null;
  else if (hashOrNull(source.passwordHash)) override.passwordHash = hashOrNull(source.passwordHash);
  const organizationId = organizationIdFrom(source.organizationId);
  if (organizationId !== undefined) override.organizationId = organizationId;
  if (Object.prototype.hasOwnProperty.call(source, "category")) override.category = categoryFrom(source.category);
  if (Object.prototype.hasOwnProperty.call(source, "workstream")) override.workstream = workstreamFrom(source.workstream);
  if (Object.prototype.hasOwnProperty.call(source, "logo")) {
    override.logo = source.logo === null ? null : sanitizePitchLogoId(source.logo, logos);
  }
  const updatedAt = timeFrom(source.updatedAt);
  if (updatedAt) override.updatedAt = updatedAt;
  if (source.slides === null) override.slides = null;
  else {
    const slides = sanitizeSlides(source.slides);
    if (slides) override.slides = slides;
  }
  return Object.keys(override).length ? override : null;
}

const FENWAY_STORY_IMAGES_SEEDED_AT = "2026-12-09T20:20:00.000Z";
const FENWAY_GAME_DAY_IMAGES_SEEDED_AT = "2026-12-09T21:30:00.000Z";
const FAN_CHANT_GAME_DAY_SLIDE_SEEDED_AT = "2026-12-09T21:30:00.000Z";

function slideHasInlineMedia(blocks: CopyBlock[]): boolean {
  return blocks.some(
    (block) =>
      ("image" in block && Boolean(block.image)) ||
      (block.type === "list" && Boolean(block.itemMedia?.some(Boolean))) ||
      block.type === "image"
  );
}

const FENWAY_GAME_DAY_MEDIA: ReadonlyArray<{ image: string; imageAlt: string }> = [
  {
    image: "/pitch/library/fenway-celebrates-the-fan.jpg",
    imageAlt:
      "Fenway ballpark Jumbotron spotlighting the smiling fan creator alongside their original smartphone chant video",
  },
  {
    image: "/pitch/library/fenway-fan-leads-chant.jpg",
    imageAlt:
      "Baseball fan standing in the middle of the Fenway infield with a microphone hyping the roaring ballpark crowd",
  },
  {
    image: "/pitch/library/fenway-ballpark-goes-nuts.jpg",
    imageAlt:
      "Fenway fans with hands raised roaring as the ballpark Jumbotron decibel meter maxes out at 118 dB",
  },
];

function upgradeFenwayIdeaSlide(idea: PitchSlide): PitchSlide {
  if (slideHasInlineMedia(idea.blocks)) return idea;
  const paragraphIndexes = idea.blocks
    .map((block, index) => (block.type === "paragraph" ? index : -1))
    .filter((index) => index !== -1);
  if (paragraphIndexes.length < 2) return idea;

  const firstIdx = paragraphIndexes[0]!;
  const secondIdx = paragraphIndexes[1]!;
  const thirdIdx = paragraphIndexes[2];
  const nextBlocks: CopyBlock[] = [];

  for (let i = 0; i < idea.blocks.length; i += 1) {
    const block = idea.blocks[i]!;
    if (i === firstIdx && block.type === "paragraph") {
      nextBlocks.push({
        ...block,
        text: block.text.trim(),
        image: "/pitch/library/fenway-chant-garden-phone.jpg",
        imageAlt:
          "Phone screen with the Fan Chant logo showing a baseball fan at Fenway recording a selfie video singing a chant",
      });
      continue;
    }
    if (i === secondIdx && block.type === "paragraph") {
      nextBlocks.push({
        ...block,
        text: block.text.trim(),
        image: "/pitch/library/fenway-composing-the-chant.jpg",
        imageAlt:
          "Composing the chant in the Fan Chant studio from Fenway fan vocal submissions and ballpark instrumentation",
      });
      if (thirdIdx === undefined) {
        nextBlocks.push({
          type: "paragraph",
          text: "On game day, the winning chant lights up the board and the whole ballpark sings it together.",
          rule: true,
          image: "/pitch/library/fenway-in-game-moment.jpg",
          imageAlt:
            "Packed night game at Fenway with Red Sox fans raising their fists and singing beneath a glowing soundwave scoreboard",
        });
      }
      continue;
    }
    if (thirdIdx !== undefined && i === thirdIdx && block.type === "paragraph") {
      nextBlocks.push({
        ...block,
        text: block.text.trim(),
        image: "/pitch/library/fenway-in-game-moment.jpg",
        imageAlt:
          "Packed night game at Fenway with Red Sox fans raising their fists and singing beneath a glowing soundwave scoreboard",
      });
      continue;
    }
    nextBlocks.push(block);
  }
  return { ...idea, blocks: nextBlocks };
}

function upgradeFenwayGameDaySlide(gameDay: PitchSlide): PitchSlide {
  if (slideHasInlineMedia(gameDay.blocks)) return gameDay;
  const heading2Indexes = gameDay.blocks
    .map((block, index) => (block.type === "heading2" ? index : -1))
    .filter((index) => index !== -1);
  if (heading2Indexes.length < 3) return gameDay;

  const targetByIndex = new Map<number, { image: string; imageAlt: string }>();
  for (let n = 0; n < 3; n += 1) {
    targetByIndex.set(heading2Indexes[n]!, FENWAY_GAME_DAY_MEDIA[n]!);
  }

  const nextBlocks: CopyBlock[] = gameDay.blocks.map((block, index) => {
    const media = targetByIndex.get(index);
    if (media && block.type === "heading2") {
      return {
        ...block,
        image: media.image,
        imageAlt: media.imageAlt,
      };
    }
    return block;
  });

  return { ...gameDay, blocks: nextBlocks };
}

function upgradeFenwayPitch(pitch: CustomPitch): CustomPitch {
  if (pitch.id !== FENWAY_PITCH_ID && pitch.slug !== FENWAY_PITCH_SLUG) return pitch;
  const updatedMs = Date.parse(pitch.updatedAt);
  const canSeedIdea =
    !Number.isFinite(updatedMs) || updatedMs < Date.parse(FENWAY_STORY_IMAGES_SEEDED_AT);
  const canSeedGameDay =
    !Number.isFinite(updatedMs) || updatedMs < Date.parse(FENWAY_GAME_DAY_IMAGES_SEEDED_AT);
  if (!canSeedIdea && !canSeedGameDay) return pitch;

  let changed = false;
  const nextSlides = pitch.slides.map((slide) => {
    if (canSeedIdea && slide.id === "idea") {
      const upgraded = upgradeFenwayIdeaSlide(slide);
      if (upgraded !== slide) changed = true;
      return upgraded;
    }
    if (canSeedGameDay && slide.id === "game-day") {
      const upgraded = upgradeFenwayGameDaySlide(slide);
      if (upgraded !== slide) changed = true;
      return upgraded;
    }
    return slide;
  });
  return changed ? { ...pitch, slides: nextSlides } : pitch;
}

function upgradeFanChantOverride(override: PitchOverride): PitchOverride {
  if (!Array.isArray(override.slides) || override.slides.length === 0) return override;
  if (override.slides.length >= 40) return override;
  const updatedMs = override.updatedAt ? Date.parse(override.updatedAt) : Number.NaN;
  if (Number.isFinite(updatedMs) && updatedMs >= Date.parse(FAN_CHANT_GAME_DAY_SLIDE_SEEDED_AT)) {
    return override;
  }
  const alreadyHasSlide = override.slides.some(
    (slide) =>
      slide.id === fanChantGameDaySlide.id ||
      slide.blocks.some(
        (block) =>
          "image" in block &&
          typeof block.image === "string" &&
          block.image.includes("fan-chant-celebrates-the-fan")
      )
  );
  if (alreadyHasSlide) return override;

  const seededSlide = cloneSlides([fanChantGameDaySlide])[0]!;
  const createIndex = override.slides.findIndex((slide) => slide.id === "create");
  const insertAt = createIndex !== -1 ? createIndex + 1 : Math.min(2, override.slides.length);
  const nextSlides = [
    ...override.slides.slice(0, insertAt),
    seededSlide,
    ...override.slides.slice(insertAt),
  ];
  return { ...override, slides: nextSlides };
}

function sanitizeCustom(value: unknown, logos?: readonly CustomPitchLogo[]): CustomPitch | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const source = value as CustomPitch;
  if (typeof source.id !== "string" || !/^pitch_[a-z0-9]{4,24}$/.test(source.id)) return null;
  const name = clip(source.name, MAX_NAME);
  const prompt = clip(source.prompt, MAX_PROMPT);
  const slug = slugify(typeof source.slug === "string" ? source.slug : "");
  const slides = sanitizeSlides(source.slides);
  if (!name || !prompt || !slides) return null;
  const explicitLogo =
    source.logo === null ? null : sanitizePitchLogoId(source.logo, logos);
  let publicPath: string | undefined;
  if (typeof source.publicPath === "string" && source.publicPath.trim()) {
    const parsed = parsePitchUrl(source.publicPath, source.id);
    if (!("error" in parsed) && parsed.slug === slug && parsed.href !== hrefForPitch(source.id, slug)) {
      publicPath = parsed.href;
    }
  }
  return upgradeFenwayPitch({
    id: source.id,
    slug,
    ...(publicPath ? { publicPath } : {}),
    name,
    prompt,
    live: source.live !== false,
    passwordHash: hashOrNull(source.passwordHash),
    organizationId: organizationIdFrom(source.organizationId) ?? null,
    category: categoryFrom(source.category),
    workstream: workstreamFrom(source.workstream),
    ...(explicitLogo !== null ? { logo: explicitLogo } : source.logo === null ? { logo: null } : {}),
    slides,
    createdAt: typeof source.createdAt === "string" ? source.createdAt : new Date(0).toISOString(),
    updatedAt: typeof source.updatedAt === "string" ? source.updatedAt : new Date(0).toISOString(),
  });
}

export function normalizeWebPitches(raw: unknown): WebPitchesState {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { overrides: {}, custom: [] };
  const source = raw as { overrides?: unknown; custom?: unknown; logos?: unknown };
  const logos = sanitizeCustomPitchLogos(source.logos);
  const overrides: Record<string, PitchOverride> = {};
  if (source.overrides && typeof source.overrides === "object" && !Array.isArray(source.overrides)) {
    for (const [id, value] of Object.entries(source.overrides)) {
      if (
        id !== SOBECA_PITCH_ID &&
        id !== INITIAL_MEETING_ID &&
        id !== STRATEGY_ID &&
        id !== VISIT_BELLEVUE_ID &&
        id !== CONFERENCE_BELLEVUE_ID &&
        id !== NAFSA_ID &&
        id !== NAFSA_LA_ID &&
        id !== HUMAN_TECH_WEEK_ID &&
        id !== GATHER_PITCH_ID &&
        id !== FAN_CHANT_ID &&
        id !== YEAR_IN_REVIEW_ID &&
        id !== WRAPPED_2026_ID
      ) {
        continue;
      }
      const override = sanitizeOverride(value, id, logos);
      if (override) {
        overrides[id] = id === FAN_CHANT_ID ? upgradeFanChantOverride(override) : override;
      }
    }
  }
  const custom = Array.isArray(source.custom)
    ? source.custom
        .map((item) => sanitizeCustom(item, logos))
        .filter((pitch): pitch is CustomPitch => Boolean(pitch))
        .slice(0, MAX_CUSTOM)
    : [];
  const seen = new Set<string>();
  const unique = custom.filter((pitch) => {
    if (seen.has(pitch.id) || seen.has(pitch.slug) || (pitch.publicPath && seen.has(pitch.publicPath))) return false;
    seen.add(pitch.id);
    seen.add(pitch.slug);
    if (pitch.publicPath) seen.add(pitch.publicPath);
    return true;
  });
  return logos.length > 0 ? { overrides, custom: unique, logos } : { overrides, custom: unique };
}

function storedSlug(state: WebPitchesState, id: string, fallback: string): string {
  const slug = state.overrides[id]?.slug;
  return slug && SLUG_PATTERN.test(slug) ? slug : fallback;
}

function takenSlugs(state: WebPitchesState, exceptId?: string): Set<string> {
  const taken = new Set<string>();
  if (exceptId !== SOBECA_PITCH_ID) {
    taken.add(SOBECA_PITCH_ID);
    taken.add(storedSlug(state, SOBECA_PITCH_ID, SOBECA_PITCH_ID));
  }
  if (exceptId !== INITIAL_MEETING_ID) {
    taken.add(INITIAL_MEETING_ID);
    taken.add(storedSlug(state, INITIAL_MEETING_ID, INITIAL_MEETING_ID));
  }
  if (exceptId !== STRATEGY_ID) {
    taken.add(STRATEGY_ID);
    taken.add(storedSlug(state, STRATEGY_ID, STRATEGY_ID));
  }
  if (exceptId !== VISIT_BELLEVUE_ID) {
    taken.add(VISIT_BELLEVUE_ID);
    taken.add(storedSlug(state, VISIT_BELLEVUE_ID, VISIT_BELLEVUE_ID));
  }
  if (exceptId !== CONFERENCE_BELLEVUE_ID) {
    taken.add(CONFERENCE_BELLEVUE_ID);
    taken.add(storedSlug(state, CONFERENCE_BELLEVUE_ID, CONFERENCE_BELLEVUE_ID));
  }
  if (exceptId !== NAFSA_ID) {
    taken.add(NAFSA_ID);
    taken.add(storedSlug(state, NAFSA_ID, NAFSA_ID));
  }
  if (exceptId !== NAFSA_LA_ID) {
    taken.add(NAFSA_LA_ID);
    taken.add(storedSlug(state, NAFSA_LA_ID, NAFSA_LA_ID));
  }
  if (exceptId !== HUMAN_TECH_WEEK_ID) {
    taken.add(HUMAN_TECH_WEEK_ID);
    taken.add(storedSlug(state, HUMAN_TECH_WEEK_ID, HUMAN_TECH_WEEK_ID));
  }
  if (exceptId !== GATHER_PITCH_ID) {
    taken.add(GATHER_PITCH_ID);
    taken.add(storedSlug(state, GATHER_PITCH_ID, GATHER_PITCH_ID));
  }
  if (exceptId !== FAN_CHANT_ID) {
    taken.add(FAN_CHANT_ID);
    taken.add(storedSlug(state, FAN_CHANT_ID, FAN_CHANT_ID));
  }
  if (exceptId !== YEAR_IN_REVIEW_ID) {
    taken.add(YEAR_IN_REVIEW_ID);
    taken.add(storedSlug(state, YEAR_IN_REVIEW_ID, YEAR_IN_REVIEW_ID));
  }
  if (exceptId !== WRAPPED_2026_ID) {
    taken.add(WRAPPED_2026_ID);
    taken.add(storedSlug(state, WRAPPED_2026_ID, WRAPPED_2026_ID));
  }
  for (const pitch of state.custom) {
    if (pitch.id !== exceptId) taken.add(pitch.slug);
  }
  return taken;
}

function presentCustom(pitch: CustomPitch, logos?: readonly CustomPitchLogo[]): LoadedPitch {
  const logo =
    sanitizePitchLogoId(pitch.logo, logos) ??
    defaultPitchLogoId({ id: pitch.id, slug: pitch.slug, name: pitch.name });
  return {
    id: pitch.id,
    slug: pitch.slug,
    name: pitch.name,
    title: pitchTitle(pitch.slides, pitch.name),
    prompt: pitch.prompt,
    live: pitch.live,
    passwordHash: pitch.passwordHash,
    href: resolvePublicHref(pitch.id, pitch.slug, pitch.publicPath),
    builtin: false,
    organizationId: pitch.organizationId,
    category: categoryFrom(pitch.category),
    workstream: workstreamFrom(pitch.workstream),
    logo,
    logoAsset: resolvePitchLogo(logo, logos),
    updatedAt: timeFrom(pitch.updatedAt) ?? timeFrom(pitch.createdAt) ?? "2026-01-01T00:00:00.000Z",
    slides: pitch.slides,
  };
}

export function listLoadedPitches(
  state: WebPitchesState,
  sobeca: { slides: PitchSlide[]; passwordHash: string | null }
): LoadedPitch[] {
  const logos = state.logos;
  const sobecaOverride = state.overrides[SOBECA_PITCH_ID];
  const meetingOverride = state.overrides[INITIAL_MEETING_ID];
  const strategyOverride = state.overrides[STRATEGY_ID];
  const bellevueOverride = state.overrides[VISIT_BELLEVUE_ID];
  const conferenceOverride = state.overrides[CONFERENCE_BELLEVUE_ID];
  const nafsaOverride = state.overrides[NAFSA_ID];
  const nafsaLaOverride = state.overrides[NAFSA_LA_ID];
  const humanTechOverride = state.overrides[HUMAN_TECH_WEEK_ID];
  const gatherOverride = state.overrides[GATHER_PITCH_ID];
  const fanChantOverride = state.overrides[FAN_CHANT_ID];
  const yearOverride = state.overrides[YEAR_IN_REVIEW_ID];
  const wrappedOverride = state.overrides[WRAPPED_2026_ID];
  const meetingSlides =
    meetingOverride?.slides && meetingOverride.slides.length > 0
      ? cloneSlides(meetingOverride.slides)
      : cloneSlides(initialMeetingSlides);
  const strategyDeck =
    strategyOverride?.slides && strategyOverride.slides.length > 0
      ? cloneSlides(strategyOverride.slides)
      : cloneSlides(strategySlides);
  const sobecaSlug = storedSlug(state, SOBECA_PITCH_ID, SOBECA_PITCH_ID);
  const meetingSlug = storedSlug(state, INITIAL_MEETING_ID, INITIAL_MEETING_ID);
  const strategySlug = storedSlug(state, STRATEGY_ID, STRATEGY_ID);
  const bellevueSlug = storedSlug(state, VISIT_BELLEVUE_ID, VISIT_BELLEVUE_ID);
  const conferenceSlug = storedSlug(state, CONFERENCE_BELLEVUE_ID, CONFERENCE_BELLEVUE_ID);
  const nafsaSlug = storedSlug(state, NAFSA_ID, NAFSA_ID);
  const nafsaLaSlug = storedSlug(state, NAFSA_LA_ID, NAFSA_LA_ID);
  const humanTechSlug = storedSlug(state, HUMAN_TECH_WEEK_ID, HUMAN_TECH_WEEK_ID);
  const gatherSlug = storedSlug(state, GATHER_PITCH_ID, GATHER_PITCH_ID);
  const fanChantSlug = storedSlug(state, FAN_CHANT_ID, FAN_CHANT_ID);
  const yearSlug = storedSlug(state, YEAR_IN_REVIEW_ID, YEAR_IN_REVIEW_ID);
  const wrappedSlug = storedSlug(state, WRAPPED_2026_ID, WRAPPED_2026_ID);
  const yearDeck =
    yearOverride?.slides && yearOverride.slides.length > 0
      ? cloneSlides(yearOverride.slides)
      : cloneSlides(yearInReviewSlides);
  const wrappedDeck =
    wrappedOverride?.slides && wrappedOverride.slides.length > 0
      ? cloneSlides(wrappedOverride.slides)
      : cloneSlides(wrapped2026Slides);
  const bellevueDeck =
    bellevueOverride?.slides && bellevueOverride.slides.length > 0
      ? cloneSlides(bellevueOverride.slides)
      : cloneSlides(visitBellevueSlides);
  const conferenceDeck =
    conferenceOverride?.slides && conferenceOverride.slides.length > 0
      ? cloneSlides(conferenceOverride.slides)
      : cloneSlides(conferenceBellevueSlides);
  const nafsaDeck =
    nafsaOverride?.slides && nafsaOverride.slides.length > 0 ? cloneSlides(nafsaOverride.slides) : cloneSlides(nafsaSlides);
  const nafsaLaDeck =
    nafsaLaOverride?.slides && nafsaLaOverride.slides.length > 0
      ? cloneSlides(nafsaLaOverride.slides)
      : cloneSlides(nafsaLaSlides);
  const humanTechDeck = withHumanTechDeck(
    humanTechOverride?.slides && humanTechOverride.slides.length > 0
      ? cloneSlides(humanTechOverride.slides)
      : cloneSlides(humanTechWeekSlides)
  );
  const gatherDeck =
    gatherOverride?.slides && gatherOverride.slides.length > 0
      ? cloneSlides(gatherOverride.slides)
      : cloneSlides(gatherSlides);
  const fanChantDeck =
    fanChantOverride?.slides && fanChantOverride.slides.length > 0
      ? cloneSlides(fanChantOverride.slides)
      : cloneSlides(fanChantSlides);
  const previousNafsa = state.custom.find((pitch) => pitch.slug === NAFSA_ID);
  const sobecaName = sobecaOverride?.name || "SoBECA Song Garden";
  const sobecaPitch: LoadedPitch = {
    id: SOBECA_PITCH_ID,
    slug: sobecaSlug,
    name: sobecaName,
    title: pitchTitle(sobeca.slides, "SoBECA Song Garden"),
    prompt: sobecaOverride?.prompt || SOBECA_PITCH_PROMPT,
    live: sobecaOverride?.live !== false,
    passwordHash: sobeca.passwordHash,
    href: resolvePublicHref(SOBECA_PITCH_ID, sobecaSlug, sobecaOverride?.publicPath),
    builtin: true,
    organizationId: organizationIdFrom(sobecaOverride?.organizationId) ?? null,
    ...libraryFields(SOBECA_PITCH_ID, sobecaSlug, sobecaName, sobecaOverride, logos),
    slides: sobeca.slides,
  };
  const meetingName = meetingOverride?.name || INITIAL_MEETING_NAME;
  const meeting: LoadedPitch = {
    id: INITIAL_MEETING_ID,
    slug: meetingSlug,
    name: meetingName,
    title: pitchTitle(meetingSlides, INITIAL_MEETING_NAME),
    prompt: meetingOverride?.prompt || INITIAL_MEETING_PROMPT,
    live: meetingOverride?.live !== false,
    passwordHash: hashOrNull(meetingOverride?.passwordHash) ,
    href: resolvePublicHref(INITIAL_MEETING_ID, meetingSlug, meetingOverride?.publicPath),
    builtin: true,
    organizationId: organizationIdFrom(meetingOverride?.organizationId) ?? null,
    ...libraryFields(INITIAL_MEETING_ID, meetingSlug, meetingName, meetingOverride, logos),
    slides: meetingSlides,
  };
  const strategyName = strategyOverride?.name || STRATEGY_NAME;
  const strategy: LoadedPitch = {
    id: STRATEGY_ID,
    slug: strategySlug,
    name: strategyName,
    title: pitchTitle(strategyDeck, STRATEGY_NAME),
    prompt: strategyOverride?.prompt || STRATEGY_PROMPT,
    live: strategyOverride?.live !== false,
    passwordHash: hashOrNull(strategyOverride?.passwordHash),
    href: resolvePublicHref(STRATEGY_ID, strategySlug, strategyOverride?.publicPath),
    builtin: true,
    organizationId: organizationIdFrom(strategyOverride?.organizationId) ?? null,
    ...libraryFields(STRATEGY_ID, strategySlug, strategyName, strategyOverride, logos),
    slides: strategyDeck,
  };
  const bellevueName = bellevueOverride?.name || VISIT_BELLEVUE_NAME;
  const bellevue: LoadedPitch = {
    id: VISIT_BELLEVUE_ID,
    slug: bellevueSlug,
    name: bellevueName,
    title: pitchTitle(bellevueDeck, VISIT_BELLEVUE_NAME),
    prompt: bellevueOverride?.prompt || VISIT_BELLEVUE_PROMPT,
    live: bellevueOverride?.live !== false,
    passwordHash: hashOrNull(bellevueOverride?.passwordHash),
    href: resolvePublicHref(VISIT_BELLEVUE_ID, bellevueSlug, bellevueOverride?.publicPath),
    builtin: true,
    organizationId: organizationIdFrom(bellevueOverride?.organizationId) ?? null,
    ...libraryFields(VISIT_BELLEVUE_ID, bellevueSlug, bellevueName, bellevueOverride, logos),
    slides: bellevueDeck,
  };
  const conferenceName = conferenceOverride?.name || CONFERENCE_BELLEVUE_NAME;
  const conference: LoadedPitch = {
    id: CONFERENCE_BELLEVUE_ID,
    slug: conferenceSlug,
    name: conferenceName,
    title: pitchTitle(conferenceDeck, CONFERENCE_BELLEVUE_NAME),
    prompt: conferenceOverride?.prompt || CONFERENCE_BELLEVUE_PROMPT,
    live: conferenceOverride?.live !== false,
    passwordHash: hashOrNull(conferenceOverride?.passwordHash),
    href: resolvePublicHref(CONFERENCE_BELLEVUE_ID, conferenceSlug, conferenceOverride?.publicPath),
    builtin: true,
    organizationId: organizationIdFrom(conferenceOverride?.organizationId) ?? null,
    ...libraryFields(CONFERENCE_BELLEVUE_ID, conferenceSlug, conferenceName, conferenceOverride, logos),
    slides: conferenceDeck,
  };
  const nafsaName = nafsaOverride?.name || NAFSA_NAME;
  const nafsaFiled = libraryFields(NAFSA_ID, nafsaSlug, nafsaName, nafsaOverride, logos);
  const nafsaKeeps = (key: "passwordHash" | "category" | "workstream" | "organizationId" | "logo") =>
    Boolean(nafsaOverride && Object.prototype.hasOwnProperty.call(nafsaOverride, key));
  const nafsaLogo = nafsaKeeps("logo")
    ? nafsaFiled.logo
    : sanitizePitchLogoId(previousNafsa?.logo, logos) ?? nafsaFiled.logo;
  const nafsa: LoadedPitch = {
    id: NAFSA_ID,
    slug: nafsaSlug,
    name: nafsaName,
    title: pitchTitle(nafsaDeck, NAFSA_NAME),
    prompt: nafsaOverride?.prompt || NAFSA_PROMPT,
    live: typeof nafsaOverride?.live === "boolean" ? nafsaOverride.live : previousNafsa ? previousNafsa.live : true,
    passwordHash: nafsaKeeps("passwordHash")
      ? hashOrNull(nafsaOverride?.passwordHash)
      : previousNafsa?.passwordHash ?? null,
    href: resolvePublicHref(NAFSA_ID, nafsaSlug, nafsaOverride?.publicPath),
    builtin: true,
    organizationId: nafsaKeeps("organizationId")
      ? organizationIdFrom(nafsaOverride?.organizationId) ?? null
      : previousNafsa?.organizationId ?? null,
    category: nafsaKeeps("category") ? nafsaFiled.category : previousNafsa?.category ?? null,
    workstream: nafsaKeeps("workstream") ? nafsaFiled.workstream : previousNafsa?.workstream ?? null,
    logo: nafsaLogo,
    logoAsset: resolvePitchLogo(nafsaLogo, logos),
    updatedAt: nafsaFiled.updatedAt,
    slides: nafsaDeck,
  };
  const nafsaLaName = nafsaLaOverride?.name || NAFSA_LA_NAME;
  const nafsaLa: LoadedPitch = {
    id: NAFSA_LA_ID,
    slug: nafsaLaSlug,
    name: nafsaLaName,
    title: pitchTitle(nafsaLaDeck, NAFSA_LA_NAME),
    prompt: nafsaLaOverride?.prompt || NAFSA_LA_PROMPT,
    live: nafsaLaOverride?.live !== false,
    passwordHash: hashOrNull(nafsaLaOverride?.passwordHash),
    href: resolvePublicHref(NAFSA_LA_ID, nafsaLaSlug, nafsaLaOverride?.publicPath),
    builtin: true,
    organizationId: organizationIdFrom(nafsaLaOverride?.organizationId) ?? null,
    ...libraryFields(NAFSA_LA_ID, nafsaLaSlug, nafsaLaName, nafsaLaOverride, logos),
    slides: nafsaLaDeck,
  };
  const humanTechName = humanTechOverride?.name || HUMAN_TECH_WEEK_NAME;
  const humanTechFiled = libraryFields(HUMAN_TECH_WEEK_ID, humanTechSlug, humanTechName, humanTechOverride, logos);
  const humanTechKeeps = (key: "category" | "workstream") =>
    Boolean(humanTechOverride && Object.prototype.hasOwnProperty.call(humanTechOverride, key));
  const humanTech: LoadedPitch = {
    id: HUMAN_TECH_WEEK_ID,
    slug: humanTechSlug,
    name: humanTechName,
    title: pitchTitle(humanTechDeck, HUMAN_TECH_WEEK_NAME),
    prompt: humanTechOverride?.prompt || HUMAN_TECH_WEEK_PROMPT,
    live: humanTechOverride?.live !== false,
    passwordHash: hashOrNull(humanTechOverride?.passwordHash),
    href: resolvePublicHref(HUMAN_TECH_WEEK_ID, humanTechSlug, humanTechOverride?.publicPath),
    builtin: true,
    organizationId: organizationIdFrom(humanTechOverride?.organizationId) ?? null,
    ...humanTechFiled,
    category: humanTechKeeps("category") ? humanTechFiled.category : "conferences",
    workstream: humanTechKeeps("workstream") ? humanTechFiled.workstream : "premium",
    slides: humanTechDeck,
  };
  const gatherName = gatherOverride?.name || GATHER_PITCH_NAME;
  const gatherFiled = libraryFields(GATHER_PITCH_ID, gatherSlug, gatherName, gatherOverride, logos);
  const gatherKeeps = (key: "category" | "workstream") =>
    Boolean(gatherOverride && Object.prototype.hasOwnProperty.call(gatherOverride, key));
  const gather: LoadedPitch = {
    id: GATHER_PITCH_ID,
    slug: gatherSlug,
    name: gatherName,
    title: pitchTitle(gatherDeck, GATHER_PITCH_NAME),
    prompt: gatherOverride?.prompt || GATHER_PITCH_PROMPT,
    live: gatherOverride?.live !== false,
    passwordHash: hashOrNull(gatherOverride?.passwordHash),
    href: resolvePublicHref(GATHER_PITCH_ID, gatherSlug, gatherOverride?.publicPath),
    builtin: true,
    organizationId: organizationIdFrom(gatherOverride?.organizationId) ?? null,
    ...gatherFiled,
    category: gatherKeeps("category") ? gatherFiled.category : "conferences",
    workstream: gatherKeeps("workstream") ? gatherFiled.workstream : "premium",
    slides: gatherDeck,
  };
  const fanChantName = fanChantOverride?.name || FAN_CHANT_NAME;
  const fanChantFiled = libraryFields(FAN_CHANT_ID, fanChantSlug, fanChantName, fanChantOverride, logos);
  const fanChant: LoadedPitch = {
    id: FAN_CHANT_ID,
    slug: fanChantSlug,
    name: fanChantName,
    title: pitchTitle(fanChantDeck, FAN_CHANT_NAME),
    prompt: fanChantOverride?.prompt || FAN_CHANT_PROMPT,
    live: fanChantOverride?.live !== false,
    passwordHash: hashOrNull(fanChantOverride?.passwordHash),
    href: resolvePublicHref(FAN_CHANT_ID, fanChantSlug, fanChantOverride?.publicPath),
    builtin: true,
    organizationId: organizationIdFrom(fanChantOverride?.organizationId) ?? null,
    ...fanChantFiled,
    category:
      fanChantOverride && Object.prototype.hasOwnProperty.call(fanChantOverride, "category")
        ? fanChantFiled.category
        : "sports",
    workstream:
      fanChantOverride && Object.prototype.hasOwnProperty.call(fanChantOverride, "workstream")
        ? fanChantFiled.workstream
        : "partnership",
    slides: fanChantDeck,
  };
  const yearName = yearOverride?.name || YEAR_IN_REVIEW_NAME;
  const year: LoadedPitch = {
    id: YEAR_IN_REVIEW_ID,
    slug: yearSlug,
    name: yearName,
    title: pitchTitle(yearDeck, YEAR_IN_REVIEW_NAME),
    prompt: yearOverride?.prompt || YEAR_IN_REVIEW_PROMPT,
    live: yearOverride?.live === true,
    passwordHash: hashOrNull(yearOverride?.passwordHash),
    href: resolvePublicHref(YEAR_IN_REVIEW_ID, yearSlug, yearOverride?.publicPath),
    builtin: true,
    organizationId: organizationIdFrom(yearOverride?.organizationId) ?? null,
    ...libraryFields(YEAR_IN_REVIEW_ID, yearSlug, yearName, yearOverride, logos),
    slides: yearDeck,
  };
  const wrappedName = wrappedOverride?.name || WRAPPED_2026_NAME;
  const wrapped: LoadedPitch = {
    id: WRAPPED_2026_ID,
    slug: wrappedSlug,
    name: wrappedName,
    title: pitchTitle(wrappedDeck, WRAPPED_2026_NAME),
    prompt: wrappedOverride?.prompt || WRAPPED_2026_PROMPT,
    live: wrappedOverride?.live !== false,
    passwordHash: hashOrNull(wrappedOverride?.passwordHash),
    href: resolvePublicHref(WRAPPED_2026_ID, wrappedSlug, wrappedOverride?.publicPath),
    builtin: true,
    organizationId: organizationIdFrom(wrappedOverride?.organizationId) ?? null,
    ...libraryFields(WRAPPED_2026_ID, wrappedSlug, wrappedName, wrappedOverride, logos),
    slides: wrappedDeck,
  };
  const retiredNafsa = new Set([NAFSA_ID, nafsaSlug]);
  const custom = state.custom
    .filter((pitch) => !retiredNafsa.has(pitch.slug))
    .map((pitch) => presentCustom(pitch, logos));
  return [sobecaPitch, meeting, strategy, bellevue, conference, nafsa, nafsaLa, humanTech, gather, fanChant, year, wrapped, ...custom].sort((a, b) => {
    if (a.updatedAt !== b.updatedAt) return a.updatedAt < b.updatedAt ? 1 : -1;
    return a.name.localeCompare(b.name);
  });
}

export function findLoadedPitch(
  state: WebPitchesState,
  idOrSlug: string,
  sobeca: { slides: PitchSlide[]; passwordHash: string | null }
): LoadedPitch | null {
  return listLoadedPitches(state, sobeca).find((pitch) => pitch.id === idOrSlug || pitch.slug === idOrSlug) ?? null;
}

function requireText(value: string, label: string, max: number): string | { error: string } {
  const text = value.trim();
  if (!text) return { error: `${label} is required.` };
  if (text.length > max) return { error: `Keep the ${label.toLowerCase()} under ${max} characters.` };
  return text;
}

export function createCustomPitch(
  state: WebPitchesState,
  input: {
    name: string;
    prompt: string;
    live: boolean;
    passwordHash: string | null;
    organizationId?: string | null;
    category?: string | null;
    workstream?: string | null;
    logo?: string | null;
  },
  deps: { id: string; now: string }
): { state: WebPitchesState; pitch: CustomPitch } | { error: string } {
  if (state.custom.length >= MAX_CUSTOM) return { error: "The pitch library is full." };
  const name = requireText(input.name, "Name", MAX_NAME);
  if (typeof name !== "string") return name;
  const prompt = requireText(input.prompt, "Prompt", MAX_PROMPT);
  if (typeof prompt !== "string") return prompt;
  let organizationId: string | null = null;
  if (input.organizationId) {
    const parsed = organizationIdFrom(input.organizationId);
    if (!parsed) return { error: "Choose an organization from search." };
    organizationId = parsed;
  }
  let logo: string | undefined;
  if (typeof input.logo === "string" && input.logo.trim()) {
    const valid = sanitizePitchLogoId(input.logo, state.logos);
    if (!valid) return { error: "Choose a logo from the library." };
    logo = valid;
  }
  const slug = uniqueSlug(slugify(name), takenSlugs(state));
  const pitch: CustomPitch = {
    id: deps.id,
    slug,
    name,
    prompt,
    live: input.live,
    passwordHash: input.passwordHash,
    organizationId,
    category: categoryFrom(input.category),
    workstream: workstreamFrom(input.workstream),
    ...(logo ? { logo } : {}),
    slides: seedSlides(name, prompt),
    createdAt: deps.now,
    updatedAt: deps.now,
  };
  return { state: { ...state, custom: [pitch, ...state.custom] }, pitch };
}

export function duplicatePitch(
  state: WebPitchesState,
  source: LoadedPitch,
  deps: { id: string; now: string }
): { state: WebPitchesState; pitch: CustomPitch } | { error: string } {
  if (state.custom.length >= MAX_CUSTOM) return { error: "The pitch library is full." };
  const name = `Copy of ${source.name}`.slice(0, MAX_NAME);
  const slug = uniqueSlug(slugify(name), takenSlugs(state));
  const copiedLogo = sanitizePitchLogoId(source.logo, state.logos);
  const pitch: CustomPitch = {
    id: deps.id,
    slug,
    name,
    prompt: source.prompt,
    live: source.live,
    passwordHash: source.passwordHash,
    organizationId: source.organizationId,
    category: categoryFrom(source.category),
    workstream: workstreamFrom(source.workstream),
    ...(copiedLogo ? { logo: copiedLogo } : {}),
    slides: cloneSlides(source.slides),
    createdAt: deps.now,
    updatedAt: deps.now,
  };
  return { state: { ...state, custom: [pitch, ...state.custom] }, pitch };
}

function hrefTaken(state: WebPitchesState, exceptId: string, href: string): boolean {
  return listLoadedPitches(state, { slides: [], passwordHash: null }).some(
    (pitch) => pitch.id !== exceptId && pitch.href === href
  );
}

export function applyPitchPatch(
  state: WebPitchesState,
  current: LoadedPitch,
  patch: {
    name?: string;
    prompt?: string;
    slug?: string;
    live?: boolean;
    slides?: unknown;
    reset?: boolean;
    organizationId?: string | null;
    category?: string | null;
    workstream?: string | null;
    logo?: string | null;
  },
  now: string
): { state: WebPitchesState; pitch: LoadedPitch } | { error: string } {
  let name = current.name;
  let prompt = current.prompt;
  let slug = current.slug;
  let publicPath = current.href === hrefForPitch(current.id, current.slug) ? undefined : current.href;
  if (typeof patch.slug === "string") {
    const parsed = parsePitchUrl(patch.slug, current.id);
    if ("error" in parsed) return parsed;
    if (takenSlugs(state, current.id).has(parsed.slug)) return { error: "That address is already in use." };
    const nextPublic = parsed.href === hrefForPitch(current.id, parsed.slug) ? undefined : parsed.href;
    const href = nextPublic ?? parsed.href;
    if (hrefTaken(state, current.id, href)) return { error: "That address is already in use." };
    slug = parsed.slug;
    publicPath = nextPublic;
  }
  if (typeof patch.name === "string") {
    const next = requireText(patch.name, "Name", MAX_NAME);
    if (typeof next !== "string") return next;
    name = next;
  }
  if (typeof patch.prompt === "string") {
    const next = requireText(patch.prompt, "Prompt", MAX_PROMPT);
    if (typeof next !== "string") return next;
    prompt = next;
  }
  const live = typeof patch.live === "boolean" ? patch.live : current.live;
  const category = patch.category === undefined ? current.category : categoryFrom(patch.category);
  const workstream = patch.workstream === undefined ? current.workstream : workstreamFrom(patch.workstream);
  let explicitLogoChange: string | null | undefined = undefined;
  let logo = current.logo;
  if (patch.logo !== undefined) {
    if (patch.logo === null || (typeof patch.logo === "string" && !patch.logo.trim())) {
      explicitLogoChange = null;
      logo = defaultPitchLogoId({ id: current.id, slug, name });
    } else {
      const valid = sanitizePitchLogoId(patch.logo, state.logos);
      if (!valid) return { error: "Choose a logo from the library." };
      explicitLogoChange = valid;
      logo = valid;
    }
  }
  let organizationId = current.organizationId;
  if (patch.organizationId !== undefined) {
    if (patch.organizationId === null) organizationId = null;
    else {
      const parsed = organizationIdFrom(patch.organizationId);
      if (!parsed) return { error: "Choose an organization from search." };
      organizationId = parsed;
    }
  }
  let slides = current.slides;
  if (patch.reset) {
    slides =
      current.id === INITIAL_MEETING_ID
        ? cloneSlides(initialMeetingSlides)
        : current.id === STRATEGY_ID
          ? cloneSlides(strategySlides)
          : current.id === VISIT_BELLEVUE_ID
            ? cloneSlides(visitBellevueSlides)
            : current.id === CONFERENCE_BELLEVUE_ID
              ? cloneSlides(conferenceBellevueSlides)
              : current.id === NAFSA_ID
                ? cloneSlides(nafsaSlides)
                : current.id === NAFSA_LA_ID
                  ? cloneSlides(nafsaLaSlides)
                  : current.id === HUMAN_TECH_WEEK_ID
                    ? cloneSlides(humanTechWeekSlides)
                    : current.id === GATHER_PITCH_ID
                    ? cloneSlides(gatherSlides)
                    : current.id === FAN_CHANT_ID
                      ? cloneSlides(fanChantSlides)
                      : current.id === YEAR_IN_REVIEW_ID
                        ? cloneSlides(yearInReviewSlides)
                        : current.id === WRAPPED_2026_ID
                          ? cloneSlides(wrapped2026Slides)
                        : current.builtin
                        ? current.slides
                        : seedSlides(name, prompt);
    if (current.id === SOBECA_PITCH_ID) slides = current.slides;
  } else if (patch.slides !== undefined) {
    if (current.id === SOBECA_PITCH_ID) {
      slides = current.slides;
    } else if (Array.isArray(patch.slides) && patch.slides.length === 0) {
      return { error: "A pitch needs at least one slide." };
    } else {
      const accepted = acceptSlides(patch.slides);
      if (!accepted) {
        return { error: "Each slide needs a photo and at least one block, with no duplicate ids." };
      }
      slides = accepted;
    }
  }

  const nextPitch: LoadedPitch = {
    ...current,
    name,
    prompt,
    slug,
    href: resolvePublicHref(current.id, slug, publicPath),
    live,
    organizationId,
    category,
    workstream,
    logo,
    logoAsset: resolvePitchLogo(logo, state.logos),
    updatedAt: now,
    slides,
    title: pitchTitle(slides, name),
  };

  if (!current.builtin) {
    const custom = state.custom.map((pitch) => {
      if (pitch.id !== current.id) return pitch;
      const nextStoredLogo =
        explicitLogoChange === undefined ? pitch.logo : explicitLogoChange;
      const { publicPath: _previousPath, ...kept } = pitch;
      return {
        ...kept,
        name,
        prompt,
        slug,
        ...(publicPath ? { publicPath } : {}),
        live,
        organizationId,
        category,
        workstream,
        ...(nextStoredLogo ? { logo: nextStoredLogo } : { logo: undefined }),
        slides,
        updatedAt: now,
      };
    });
    return { state: { ...state, custom }, pitch: nextPitch };
  }

  const previous = state.overrides[current.id] ?? {};
  const nextOverrideLogo =
    explicitLogoChange === undefined ? previous.logo : explicitLogoChange;
  const override: PitchOverride = {
    ...previous,
    name,
    prompt,
    slug,
    live,
    organizationId,
    category,
    workstream,
    ...(nextOverrideLogo !== undefined ? { logo: nextOverrideLogo } : {}),
    updatedAt: now,
  };
  if (publicPath) override.publicPath = publicPath;
  else delete override.publicPath;
  if (
    current.id === INITIAL_MEETING_ID ||
    current.id === STRATEGY_ID ||
    current.id === VISIT_BELLEVUE_ID ||
    current.id === CONFERENCE_BELLEVUE_ID ||
    current.id === NAFSA_ID ||
    current.id === NAFSA_LA_ID ||
    current.id === HUMAN_TECH_WEEK_ID ||
    current.id === GATHER_PITCH_ID ||
    current.id === FAN_CHANT_ID ||
    current.id === YEAR_IN_REVIEW_ID ||
    current.id === WRAPPED_2026_ID
  ) {
    if (patch.reset) override.slides = null;
    else if (patch.slides !== undefined) override.slides = slides;
  }
  return {
    state: { ...state, overrides: { ...state.overrides, [current.id]: override } },
    pitch: nextPitch,
  };
}

export function listMasterPitchLogos(state: WebPitchesState): PitchLogo[] {
  return allPitchLogos(state.logos);
}

export function addCustomPitchLogo(
  state: WebPitchesState,
  input: { label?: string; filename?: string; src: string; tone?: PitchLogoTone },
  deps: { id: string; now: string }
): { state: WebPitchesState; logo: PitchLogo } | { error: string } {
  const src = safeImage(input.src, "");
  if (!src) return { error: "Invalid logo file URL." };
  const label =
    (typeof input.label === "string" && input.label.trim()
      ? input.label.trim().slice(0, 80)
      : logoLabelFromFilename(input.filename ?? "")) || "Uploaded logo";
  const tone: PitchLogoTone = input.tone === "dark" ? "dark" : "light";
  const current = sanitizeCustomPitchLogos(state.logos);
  const entry: CustomPitchLogo = {
    id: deps.id,
    label,
    src,
    tone,
    createdAt: deps.now,
  };
  const logos = sanitizeCustomPitchLogos([...current, entry]);
  const nextState: WebPitchesState = { ...state, logos };
  return {
    state: nextState,
    logo: resolvePitchLogo(entry.id, logos),
  };
}

export function applyPassword(
  state: WebPitchesState,
  current: LoadedPitch,
  passwordHash: string | null
): { state: WebPitchesState; pitch: LoadedPitch } {
  const pitch = { ...current, passwordHash };
  if (!current.builtin) {
    return {
      pitch,
      state: {
        ...state,
        custom: state.custom.map((item) => (item.id === current.id ? { ...item, passwordHash } : item)),
      },
    };
  }
  if (current.id === SOBECA_PITCH_ID) return { state, pitch };
  const previous = state.overrides[current.id] ?? {};
  return {
    pitch,
    state: {
      ...state,
      overrides: { ...state.overrides, [current.id]: { ...previous, passwordHash } },
    },
  };
}
