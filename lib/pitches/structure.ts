import type { CopyBlock, PitchSlide } from "@/app/sobeca-song-garden/content";
import { libraryPhoto } from "@/lib/pitches/photo-library";

export const MAX_PITCH_SLIDES = 40;
export const MAX_SLIDE_BLOCKS = 40;
const MAX_LIST_ITEMS = 40;
const MAX_TABLE_ROWS = 40;
const MAX_TABLE_COLUMNS = 40;

export type TextBlockType = "title" | "heading" | "heading2" | "heading3" | "kicker" | "line" | "paragraph";

export type SlideEdit = { slides: PitchSlide[]; id?: string } | { error: string };

export function newSlideId(slides: { id: string }[]): string {
  const taken = new Set(slides.map((slide) => slide.id));
  for (let n = 1; n < 1000; n += 1) {
    const id = `slide-${n}`;
    if (!taken.has(id)) return id;
  }
  return `slide-${taken.size + 1}`.slice(0, 40);
}

/** Copy one slide’s stage photo or video onto every slide. Blocks stay put. */
export function shareSlideBackground(slides: PitchSlide[], sourceId: string): PitchSlide[] {
  const source = slides.find((slide) => slide.id === sourceId);
  if (!source) return slides;
  return slides.map((slide) => {
    if (slide.id === source.id) return slide;
    return {
      ...slide,
      image: source.image,
      imageAlt: source.imageAlt,
      video: source.video,
      videoLabel: source.videoLabel,
      wash: source.wash,
      photoOverlay: source.photoOverlay,
      photoOverlayAmount: source.photoOverlayAmount,
      photoOverlayColor: source.photoOverlayColor,
    };
  });
}

export function newSlide(id: string): PitchSlide {
  const photo = libraryPhoto("conductor");
  return {
    id,
    image: photo.src,
    imageAlt: photo.alt,
    wash: 0.28,
    blocks: [{ type: "heading", text: "New slide" }],
  };
}

export function insertSlide(slides: PitchSlide[], afterId: string | null): SlideEdit {
  if (slides.length >= MAX_PITCH_SLIDES) return { error: "This pitch already has 40 slides." };
  const id = newSlideId(slides);
  const slide = newSlide(id);
  if (!afterId) return { slides: [...slides, slide], id };
  const index = slides.findIndex((item) => item.id === afterId);
  if (index < 0) return { slides: [...slides, slide], id };
  const next = slides.slice();
  next.splice(index + 1, 0, slide);
  return { slides: next, id };
}

function withoutRow(block: CopyBlock): CopyBlock {
  if (!block.row) return block;
  const next = { ...block };
  delete next.row;
  return next;
}

function newRowId(): string {
  return `r-${Math.random().toString(36).slice(2, 8)}`;
}

/** A row is two neighboring blocks that share an id. A block can also be narrower on its own. */
export const BLOCK_SPAN_MIN = 25;
export const BLOCK_SPAN_MAX = 100;
export const BLOCK_SPAN_HALF = 50;
export const BLOCK_SPAN_TWO_THIRDS = 66;

export type BlockWidthMode = "full" | "half" | "two-thirds" | "share" | "own";

/** Stored width. 100 and invalid values are omitted so a block fills its column. */
export function clampBlockSpan(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const rounded = Math.round(value);
  if (rounded >= BLOCK_SPAN_MAX) return undefined;
  return Math.min(BLOCK_SPAN_MAX - 1, Math.max(BLOCK_SPAN_MIN, rounded));
}

function withSpan(block: CopyBlock, span: number | undefined): CopyBlock {
  const next = { ...block };
  if (span === undefined) delete next.span;
  else next.span = span;
  return next;
}

function pairIndexes(blocks: CopyBlock[], index: number): { left: number; right: number } | null {
  const row = blocks[index]?.row;
  if (!row) return null;
  if (blocks[index + 1]?.row === row) return { left: index, right: index + 1 };
  if (blocks[index - 1]?.row === row) return { left: index - 1, right: index };
  return null;
}

/** True when this block sits beside a neighbor. */
export function blockSharesRow(blocks: CopyBlock[], index: number): boolean {
  return pairIndexes(blocks, index) !== null;
}

/**
 * Column shares for a pair. An omitted span is an even split.
 * A span on the left block is its percent of the row.
 */
export function rowColumnSpans(left: CopyBlock, right: CopyBlock): [number, number] {
  const leftSet = clampBlockSpan(left.span);
  const rightSet = clampBlockSpan(right.span);
  if (leftSet !== undefined && rightSet !== undefined) {
    const total = leftSet + rightSet || 1;
    const leftPct = Math.min(75, Math.max(25, Math.round((leftSet / total) * 100)));
    return [leftPct, 100 - leftPct];
  }
  if (leftSet !== undefined) {
    const clamped = Math.min(75, Math.max(25, leftSet));
    return [clamped, 100 - clamped];
  }
  if (rightSet !== undefined) {
    const clamped = Math.min(75, Math.max(25, rightSet));
    return [100 - clamped, clamped];
  }
  return [50, 50];
}

/** This block's percent of its column, or of the shared row when it has a partner. */
export function blockShare(blocks: CopyBlock[], index: number): number {
  const pair = pairIndexes(blocks, index);
  if (!pair) return clampBlockSpan(blocks[index]?.span) ?? 100;
  const [left, right] = rowColumnSpans(blocks[pair.left]!, blocks[pair.right]!);
  return pair.left === index ? left : right;
}

export function blockWidthLabel(blocks: CopyBlock[], index: number): string {
  const share = blockShare(blocks, index);
  if (blockSharesRow(blocks, index)) return share === 50 ? "Shared" : `Shared ${share}%`;
  if (share === 100) return "Width";
  if (share === BLOCK_SPAN_HALF) return "Half";
  if (share === BLOCK_SPAN_TWO_THIRDS) return "Two thirds";
  return `${share}%`;
}

function snapBlockSpan(span: number, paired: boolean): number {
  const marks = paired ? [34, 50, 66] : [50, 66, 100];
  const rounded = Math.round(span);
  let value = rounded;
  for (const mark of marks) {
    if (Math.abs(rounded - mark) <= 2) {
      value = mark;
      break;
    }
  }
  if (paired) return Math.min(75, Math.max(BLOCK_SPAN_MIN, value));
  return Math.min(BLOCK_SPAN_MAX, Math.max(BLOCK_SPAN_MIN, value));
}

function pairShare(leftSpan: number | undefined, rightSpan: number | undefined): number | undefined {
  let share = leftSpan;
  if (share === undefined && rightSpan !== undefined) share = 100 - rightSpan;
  if (share === undefined) return undefined;
  share = Math.min(75, Math.max(BLOCK_SPAN_MIN, share));
  return share === 50 ? undefined : share;
}

/** A row is two neighboring blocks that share an id. Anything else keeps its own width. */
export function normalizeRows(blocks: CopyBlock[]): CopyBlock[] {
  const counts = new Map<string, number>();
  for (const block of blocks) {
    if (block.row) counts.set(block.row, (counts.get(block.row) ?? 0) + 1);
  }
  return blocks.map((block, index) => {
    const id = block.row;
    if (!id || counts.get(id) !== 2) return withoutRow(block);
    const neighbor = blocks[index - 1]?.row === id || blocks[index + 1]?.row === id;
    return neighbor ? block : withoutRow(block);
  });
}

function settle(slide: PitchSlide, blocks: CopyBlock[]): PitchSlide {
  return { ...slide, blocks: normalizeRows(blocks) };
}

function cloneBlock(block: CopyBlock): CopyBlock {
  if (block.type === "list") {
    return {
      ...block,
      items: block.items.slice(),
      ...(block.itemMedia
        ? { itemMedia: block.itemMedia.map((media) => (media ? { ...media } : null)) }
        : {}),
    };
  }
  if (block.type === "table") {
    return {
      ...block,
      headers: block.headers.slice(),
      rows: block.rows.map((row) => row.slice()),
    };
  }
  return { ...block };
}

export const SLIDE_NAME_MAX = 80;

/** A slide's outline name. Blank clears it so the title or id shows again. */
export function slideNameFrom(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim().replace(/\s+/g, " ");
  if (!text) return undefined;
  return text.slice(0, SLIDE_NAME_MAX);
}

export function renameSlide(slides: PitchSlide[], id: string, name: string): SlideEdit {
  const index = slides.findIndex((slide) => slide.id === id);
  if (index < 0) return { error: "That slide is gone." };
  const next = slides.slice();
  const slide = { ...next[index]! };
  const named = slideNameFrom(name);
  if (named) slide.name = named;
  else delete slide.name;
  next[index] = slide;
  return { slides: next, id };
}

export function duplicateSlide(slides: PitchSlide[], id: string): SlideEdit {
  const index = slides.findIndex((slide) => slide.id === id);
  if (index < 0) return { slides };
  if (slides.length >= MAX_PITCH_SLIDES) return { error: "This pitch already has 40 slides." };
  const source = slides[index]!;
  const copyId = newSlideId(slides);
  const copy: PitchSlide = {
    ...source,
    id: copyId,
    blocks: source.blocks.map(cloneBlock),
  };
  const next = slides.slice();
  next.splice(index + 1, 0, copy);
  return { slides: next, id: copyId };
}

export function removeSlide(slides: PitchSlide[], id: string): SlideEdit {
  if (!slides.some((slide) => slide.id === id)) return { slides };
  if (slides.length <= 1) return { error: "A pitch needs at least one slide." };
  return { slides: slides.filter((slide) => slide.id !== id) };
}

export function moveSlide(slides: PitchSlide[], id: string, direction: -1 | 1): SlideEdit {
  const index = slides.findIndex((slide) => slide.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= slides.length) return { slides };
  return reorderSlides(slides, index, target);
}

export function reorderSlides(slides: PitchSlide[], from: number, to: number): SlideEdit {
  if (from === to || from < 0 || to < 0 || from >= slides.length || to >= slides.length) return { slides };
  const next = slides.slice();
  const [slide] = next.splice(from, 1);
  next.splice(to, 0, slide!);
  return { slides: next };
}

function addBlock(slides: PitchSlide[], slideId: string, block: CopyBlock): SlideEdit {
  const slide = slides.find((item) => item.id === slideId);
  if (!slide) return { slides };
  if (slide.blocks.length >= MAX_SLIDE_BLOCKS) return { error: "This slide already has 40 blocks." };
  return {
    slides: slides.map((item) => (item.id === slideId ? { ...item, blocks: [...item.blocks, block] } : item)),
  };
}

export function addTextBlock(slides: PitchSlide[], slideId: string, type: TextBlockType = "paragraph"): SlideEdit {
  return addBlock(slides, slideId, { type, text: "" });
}

export function insertBlock(slides: PitchSlide[], slideId: string, index: number, block: CopyBlock): SlideEdit {
  const slide = slides.find((item) => item.id === slideId);
  if (!slide) return { slides };
  if (slide.blocks.length >= MAX_SLIDE_BLOCKS) return { error: "This slide already has 40 blocks." };
  const at = Math.max(0, Math.min(index, slide.blocks.length));
  return {
    slides: slides.map((item) => {
      if (item.id !== slideId) return item;
      const blocks = item.blocks.slice();
      blocks.splice(at, 0, block);
      return settle(item, blocks);
    }),
  };
}

export function blockForAddChoice(choice: TextBlockType | "list" | "table" | "photo" | "video" | "divider"): CopyBlock {
  if (choice === "list") return { type: "list", items: [""] };
  if (choice === "table") return { type: "table", headers: ["Column", "Detail"], rows: [["", ""]] };
  if (choice === "photo") return { type: "image", src: "", alt: "" };
  if (choice === "video") return { type: "video", src: "", alt: "" };
  if (choice === "divider") return { type: "divider" };
  return { type: choice, text: "" };
}

export function duplicateBlock(slides: PitchSlide[], slideId: string, index: number): SlideEdit {
  const slide = slides.find((item) => item.id === slideId);
  const block = slide?.blocks[index];
  if (!slide || !block) return { slides };
  return insertBlock(slides, slideId, index + 1, withoutRow(cloneBlock(block)));
}

export function besideDestination(from: number, target: number, side: "left" | "right"): number {
  if (from === target || from < 0 || target < 0) return from;
  const adjusted = from < target ? target - 1 : target;
  return side === "right" ? adjusted + 1 : adjusted;
}

/** Move one block to the left or right edge of another and put them on one row. */
export function placeBeside(
  slides: PitchSlide[],
  slideId: string,
  from: number,
  target: number,
  side: "left" | "right"
): SlideEdit {
  const slide = slides.find((item) => item.id === slideId);
  if (!slide || from === target) return { slides };
  if (from < 0 || target < 0 || from >= slide.blocks.length || target >= slide.blocks.length) return { slides };
  const blocks = slide.blocks.map(cloneBlock);
  const moving = blocks[from];
  if (!moving) return { slides };
  const movingSpan = clampBlockSpan(moving.span);
  const targetSpan = clampBlockSpan(blocks[target]?.span);
  const oldRow = moving.row;
  const targetRow = blocks[target]?.row;
  blocks.splice(from, 1);
  const adjusted = from < target ? target - 1 : target;
  const at = side === "right" ? adjusted + 1 : adjusted;
  const id = newRowId();
  blocks.splice(at, 0, { ...withoutRow(moving), row: id });
  const partner = side === "right" ? at - 1 : at + 1;
  const partnerBlock = blocks[partner];
  if (!partnerBlock) return { slides };
  blocks[partner] = { ...partnerBlock, row: id };
  const leftIndex = Math.min(at, partner);
  const rightIndex = Math.max(at, partner);
  const leftWasTarget = side === "right";
  const leftShare = pairShare(leftWasTarget ? targetSpan : movingSpan, leftWasTarget ? movingSpan : targetSpan);
  blocks[leftIndex] = withSpan(blocks[leftIndex]!, leftShare);
  blocks[rightIndex] = withSpan(blocks[rightIndex]!, undefined);
  for (let index = 0; index < blocks.length; index += 1) {
    if (index === at || index === partner) continue;
    const row = blocks[index]?.row;
    if (row && (row === oldRow || row === targetRow)) blocks[index] = withoutRow(blocks[index]!);
  }
  return {
    slides: slides.map((item) => (item.id === slideId ? settle(item, blocks) : item)),
  };
}

/** Put this block and the next one on the same row, keeping their order. */
export function pairWithNext(slides: PitchSlide[], slideId: string, index: number): SlideEdit {
  const slide = slides.find((item) => item.id === slideId);
  if (!slide || index < 0 || index + 1 >= slide.blocks.length) return { slides };
  const id = newRowId();
  const leftRow = slide.blocks[index]?.row;
  const rightRow = slide.blocks[index + 1]?.row;
  const leftSpan = clampBlockSpan(slide.blocks[index]?.span);
  const rightSpan = clampBlockSpan(slide.blocks[index + 1]?.span);
  const blocks = slide.blocks.map((block, blockIndex) => {
    if (blockIndex === index || blockIndex === index + 1) return { ...block, row: id };
    if (block.row && (block.row === leftRow || block.row === rightRow)) return withoutRow(block);
    return block;
  });
  const left = blocks[index];
  const right = blocks[index + 1];
  if (left && right) {
    blocks[index] = withSpan(left, pairShare(leftSpan, rightSpan));
    blocks[index + 1] = withSpan(right, undefined);
  }
  return {
    slides: slides.map((item) => (item.id === slideId ? settle(item, blocks) : item)),
  };
}

export function releaseBlock(slides: PitchSlide[], slideId: string, index: number): SlideEdit {
  const slide = slides.find((item) => item.id === slideId);
  if (!slide || index < 0 || index >= slide.blocks.length) return { slides };
  const blocks = slide.blocks.map(cloneBlock);
  const pair = pairIndexes(blocks, index);
  if (!pair) {
    const block = blocks[index];
    if (block) blocks[index] = withoutRow(block);
  } else {
    const left = blocks[pair.left]!;
    const right = blocks[pair.right]!;
    const explicit = clampBlockSpan(left.span) !== undefined || clampBlockSpan(right.span) !== undefined;
    if (!explicit) {
      blocks[pair.left] = withSpan(withoutRow(left), undefined);
      blocks[pair.right] = withSpan(withoutRow(right), undefined);
    } else {
      const [leftShare, rightShare] = rowColumnSpans(left, right);
      blocks[pair.left] = withSpan(withoutRow(left), leftShare >= 100 ? undefined : leftShare);
      blocks[pair.right] = withSpan(withoutRow(right), rightShare >= 100 ? undefined : rightShare);
    }
  }
  return {
    slides: slides.map((item) => (item.id === slideId ? settle(item, blocks) : item)),
  };
}

/** Clear a custom width. A shared row separates and both blocks fill the column. */
export function fillBlock(slides: PitchSlide[], slideId: string, index: number): SlideEdit {
  const slide = slides.find((item) => item.id === slideId);
  if (!slide || index < 0 || index >= slide.blocks.length) return { slides };
  const blocks = slide.blocks.map(cloneBlock);
  const pair = pairIndexes(blocks, index);
  if (pair) {
    blocks[pair.left] = withSpan(withoutRow(blocks[pair.left]!), undefined);
    blocks[pair.right] = withSpan(withoutRow(blocks[pair.right]!), undefined);
  } else {
    const block = blocks[index];
    if (block) blocks[index] = withSpan(block, undefined);
  }
  return {
    slides: slides.map((item) => (item.id === slideId ? settle(item, blocks) : item)),
  };
}

/**
 * Set this block's share of its column. On a shared row the number is this
 * block's share of the row, and the partner takes the rest.
 */
export function setBlockSpan(slides: PitchSlide[], slideId: string, index: number, span: number): SlideEdit {
  const slide = slides.find((item) => item.id === slideId);
  if (!slide || index < 0 || index >= slide.blocks.length) return { slides };
  if (typeof span !== "number" || !Number.isFinite(span)) return { slides };
  const blocks = slide.blocks.map(cloneBlock);
  const pair = pairIndexes(blocks, index);
  const snapped = snapBlockSpan(span, pair !== null);
  if (!pair) {
    const block = blocks[index];
    if (block) blocks[index] = withSpan(block, snapped >= BLOCK_SPAN_MAX ? undefined : snapped);
  } else {
    const selectedShare = snapped;
    const leftShare = pair.left === index ? selectedShare : 100 - selectedShare;
    blocks[pair.left] = withSpan(blocks[pair.left]!, leftShare === 50 ? undefined : leftShare);
    blocks[pair.right] = withSpan(blocks[pair.right]!, undefined);
  }
  return {
    slides: slides.map((item) => (item.id === slideId ? settle(item, blocks) : item)),
  };
}

export function applyBlockWidth(
  slides: PitchSlide[],
  slideId: string,
  index: number,
  mode: BlockWidthMode
): SlideEdit {
  if (mode === "share") return pairWithNext(slides, slideId, index);
  if (mode === "own") return releaseBlock(slides, slideId, index);
  if (mode === "full") return fillBlock(slides, slideId, index);
  if (mode === "half") return setBlockSpan(slides, slideId, index, BLOCK_SPAN_HALF);
  return setBlockSpan(slides, slideId, index, BLOCK_SPAN_TWO_THIRDS);
}

export function reorderBlocks(slides: PitchSlide[], slideId: string, from: number, to: number): SlideEdit {
  return {
    slides: slides.map((slide) => {
      if (slide.id !== slideId) return slide;
      if (from === to || from < 0 || to < 0 || from >= slide.blocks.length || to >= slide.blocks.length) return slide;
      const blocks = slide.blocks.slice();
      const [block] = blocks.splice(from, 1);
      blocks.splice(to, 0, withoutRow(block!));
      return settle(slide, blocks);
    }),
  };
}

export function addListBlock(slides: PitchSlide[], slideId: string): SlideEdit {
  return addBlock(slides, slideId, { type: "list", items: [""] });
}

export function addTableBlock(slides: PitchSlide[], slideId: string): SlideEdit {
  return addBlock(slides, slideId, { type: "table", headers: ["Column", "Detail"], rows: [["", ""]] });
}

export function removeBlock(slides: PitchSlide[], slideId: string, index: number): SlideEdit {
  const slide = slides.find((item) => item.id === slideId);
  if (!slide || index < 0 || index >= slide.blocks.length) return { slides };
  if (slide.blocks.length <= 1) return { error: "A slide needs at least one block. Delete the slide to remove it." };
  return {
    slides: slides.map((item) =>
      item.id === slideId ? settle(item, item.blocks.filter((_, blockIndex) => blockIndex !== index)) : item
    ),
  };
}

export function moveBlock(slides: PitchSlide[], slideId: string, index: number, direction: -1 | 1): SlideEdit {
  return {
    slides: slides.map((slide) => {
      if (slide.id !== slideId) return slide;
      const target = index + direction;
      if (index < 0 || target < 0 || index >= slide.blocks.length || target >= slide.blocks.length) return slide;
      const blocks = slide.blocks.slice();
      const [block] = blocks.splice(index, 1);
      blocks.splice(target, 0, withoutRow(block!));
      return settle(slide, blocks);
    }),
  };
}

function mapBlock(
  slides: PitchSlide[],
  slideId: string,
  blockIndex: number,
  recipe: (block: CopyBlock) => CopyBlock | { error: string }
): SlideEdit {
  const slide = slides.find((item) => item.id === slideId);
  const block = slide?.blocks[blockIndex];
  if (!slide || !block) return { slides };
  const next = recipe(block);
  if ("error" in next) return next;
  return {
    slides: slides.map((item) => {
      if (item.id !== slideId) return item;
      const blocks = item.blocks.slice();
      blocks[blockIndex] = next;
      return { ...item, blocks };
    }),
  };
}

export function addListItem(
  slides: PitchSlide[],
  slideId: string,
  blockIndex: number,
  afterIndex?: number
): SlideEdit {
  return mapBlock(slides, slideId, blockIndex, (block) => {
    if (block.type !== "list") return block;
    if (block.items.length >= MAX_LIST_ITEMS) return { error: "This list already has 40 lines." };
    if (typeof afterIndex !== "number" || afterIndex < 0 || afterIndex >= block.items.length) {
      return { ...block, items: [...block.items, ""] };
    }
    const at = afterIndex + 1;
    const items = block.items.slice();
    items.splice(at, 0, "");
    const itemMedia = block.itemMedia
      ? Array.from({ length: items.length }, (_, index) => {
          const sourceIndex = index < at ? index : index - 1;
          return index === at ? null : block.itemMedia?.[sourceIndex] ?? null;
        })
      : undefined;
    return itemMedia ? { ...block, items, itemMedia } : { ...block, items };
  });
}

export function removeListItem(slides: PitchSlide[], slideId: string, blockIndex: number, itemIndex: number): SlideEdit {
  return mapBlock(slides, slideId, blockIndex, (block) => {
    if (block.type !== "list") return block;
    if (block.items.length <= 1) return { error: "A list needs at least one line. Delete the list to remove it." };
    const items = block.items.filter((_, index) => index !== itemIndex);
    const nextMedia = block.itemMedia
      ? Array.from({ length: items.length }, (_, index) => {
          const sourceIndex = index < itemIndex ? index : index + 1;
          return block.itemMedia?.[sourceIndex] ?? null;
        })
      : undefined;
    const hasMedia = Boolean(nextMedia?.some((media) => Boolean(media?.src)));
    return hasMedia && nextMedia ? { type: "list", items, itemMedia: nextMedia } : { type: "list", items };
  });
}

export function addTableRow(slides: PitchSlide[], slideId: string, blockIndex: number): SlideEdit {
  return mapBlock(slides, slideId, blockIndex, (block) => {
    if (block.type !== "table") return block;
    if (block.rows.length >= MAX_TABLE_ROWS) return { error: "This table already has 40 rows." };
    return { ...block, rows: [...block.rows, block.headers.map(() => "")] };
  });
}

/** One empty header, and one empty cell on every row. Same blank default as a new row. */
export function addTableColumn(slides: PitchSlide[], slideId: string, blockIndex: number): SlideEdit {
  return mapBlock(slides, slideId, blockIndex, (block) => {
    if (block.type !== "table") return block;
    if (block.headers.length >= MAX_TABLE_COLUMNS) return { error: "This table already has 40 columns." };
    const width = block.headers.length + 1;
    return {
      ...block,
      headers: [...block.headers, ""],
      rows: block.rows.map((row) => {
        const next = row.slice();
        while (next.length < width) next.push("");
        return next;
      }),
    };
  });
}

export function removeTableRow(slides: PitchSlide[], slideId: string, blockIndex: number, rowIndex: number): SlideEdit {
  return mapBlock(slides, slideId, blockIndex, (block) => {
    if (block.type !== "table") return block;
    if (block.rows.length <= 1) return { error: "A table needs at least one row. Delete the table to remove it." };
    return { ...block, rows: block.rows.filter((_, index) => index !== rowIndex) };
  });
}
