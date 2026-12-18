import assert from "node:assert/strict";
import { acceptSlides } from "./model";
import {
  addListBlock,
  addListItem,
  addTableBlock,
  addTableColumn,
  addTableRow,
  addTextBlock,
  duplicateSlide,
  shareSlideBackground,
  insertSlide,
  blockForAddChoice,
  besideDestination,
  duplicateBlock,
  applyBlockWidth,
  blockShare,
  pairWithNext,
  placeBeside,
  releaseBlock,
  rowColumnSpans,
  setBlockSpan,
  insertBlock,
  moveBlock,
  moveSlide,
  reorderSlides,
  reorderBlocks,
  newSlide,
  removeBlock,
  removeListItem,
  removeSlide,
  renameSlide,
  removeTableRow,
} from "./structure";

const photo = { image: "/pitch/library/conductor.jpg", imageAlt: "A conductor" };
const start = [
  {
    id: "title",
    ...photo,
    blocks: [{ type: "heading" as const, text: "Open" }],
  },
  {
    id: "close",
    ...photo,
    blocks: [
      { type: "paragraph" as const, text: "End" },
      { type: "list" as const, items: ["One"] },
      { type: "table" as const, headers: ["A", "B"], rows: [["1", "2"]] },
    ],
  },
];

const inserted = insertSlide(start, "title");
if ("error" in inserted) throw new Error(inserted.error);
assert.deepEqual(
  inserted.slides.map((slide) => slide.id),
  ["title", inserted.id, "close"]
);
assert.equal(acceptSlides(inserted.slides)?.length, 3);
assert.equal(acceptSlides([newSlide("slide-9")])?.[0]?.blocks[0]?.type, "heading");

const appended = insertSlide(start, null);
assert.ok(!("error" in appended) && appended.slides.at(-1)?.id === appended.id);

const duplicatedSource = [
  {
    id: "hero",
    ...photo,
    bottom: "Closing line",
    reveal: "steps" as const,
    copyColor: "#CFFF81",
    blocks: [
      { type: "heading" as const, text: "Hero" },
      {
        type: "list" as const,
        items: ["Point A"],
        itemMedia: [{ src: "/pitch/library/chant-garden-phone-selfie.jpg", alt: "Selfie" }],
      },
    ],
  },
  start[1]!,
];
const duplicated = duplicateSlide(duplicatedSource, "hero");
if ("error" in duplicated) throw new Error(duplicated.error);
assert.equal(duplicated.slides.length, 3);
assert.equal(duplicated.slides[1]?.id, duplicated.id);
assert.notEqual(duplicated.slides[1]?.id, "hero");
assert.equal(duplicated.slides[1]?.bottom, "Closing line");
assert.equal(duplicated.slides[1]?.reveal, "steps");
assert.equal(duplicated.slides[1]?.copyColor, "#CFFF81");
assert.equal(
  duplicated.slides[1]?.blocks[1]?.type === "list"
    ? duplicated.slides[1].blocks[1].itemMedia?.[0]?.src
    : "",
  "/pitch/library/chant-garden-phone-selfie.jpg"
);
assert.equal(acceptSlides(duplicated.slides)?.length, 3);

const renamed = renameSlide(start, "title", "  Opening night  ");
if ("error" in renamed) throw new Error(renamed.error);
assert.equal(renamed.slides[0]?.name, "Opening night");
assert.equal(acceptSlides(renamed.slides)?.[0]?.name, "Opening night");
const cleared = renameSlide(renamed.slides, "title", "   ");
if ("error" in cleared) throw new Error(cleared.error);
assert.equal(cleared.slides[0]?.name, undefined);
assert.equal("error" in renameSlide(start, "missing", "Nope"), true);

const removed = removeSlide(inserted.slides, inserted.id ?? "");
if ("error" in removed) throw new Error(removed.error);
assert.deepEqual(
  removed.slides.map((slide) => slide.id),
  ["title", "close"]
);
assert.equal("error" in removeSlide([start[0]!], "title"), true);

const moved = moveSlide(start, "close", -1);
const reorderedSlides = reorderSlides(inserted.slides, 0, 2);
if ("error" in reorderedSlides) throw new Error("slide reorder failed");
assert.equal(reorderedSlides.slides[2]?.id, "title");
assert.equal(reorderedSlides.slides[0]?.id, inserted.id);
if ("error" in moved) throw new Error(moved.error);
assert.deepEqual(
  moved.slides.map((slide) => slide.id),
  ["close", "title"]
);

const text = addTextBlock(start, "title", "line");
if ("error" in text) throw new Error(text.error);
assert.equal(text.slides[0]?.blocks[1]?.type, "line");
const points = addTextBlock(start, "title", "heading2");
if ("error" in points) throw new Error(points.error);
assert.equal(points.slides[0]?.blocks.at(-1)?.type, "heading2");
assert.equal(acceptSlides(points.slides)?.[0]?.blocks.at(-1)?.type, "heading2");
const mono = addTextBlock(start, "title", "heading3");
if ("error" in mono) throw new Error(mono.error);
const withBold = {
  ...mono,
  slides: mono.slides.map((slide, index) =>
    index === 0
      ? {
          ...slide,
          blocks: slide.blocks.map((block, blockIndex) =>
            blockIndex === slide.blocks.length - 1 && block.type === "heading3"
              ? { ...block, text: "Stories. **Hopes.**", bold: true as const }
              : block
          ),
        }
      : slide
  ),
};
const saved = acceptSlides(withBold.slides);
const heading3 = saved?.[0]?.blocks.at(-1);
assert.equal(heading3?.type, "heading3");
assert.equal(heading3 && "bold" in heading3 ? heading3.bold : false, true);
assert.equal(heading3 && "text" in heading3 ? heading3.text : "", "Stories. **Hopes.**");
const shifted = moveBlock(text.slides, "title", 1, -1);
if ("error" in shifted) throw new Error(shifted.error);
assert.equal(shifted.slides[0]?.blocks[0]?.type, "line");
assert.equal("error" in removeBlock(start, "title", 0), true);
const withoutParagraph = removeBlock(text.slides, "title", 0);
if ("error" in withoutParagraph) throw new Error(withoutParagraph.error);
assert.equal(withoutParagraph.slides[0]?.blocks.length, 1);

const listed = addListBlock(start, "title");
if ("error" in listed) throw new Error(listed.error);
const listIndex = listed.slides[0]!.blocks.length - 1;
const longer = addListItem(listed.slides, "title", listIndex);
if ("error" in longer) throw new Error(longer.error);
const list = longer.slides[0]?.blocks[listIndex];
assert.equal(list?.type === "list" ? list.items.length : 0, 2);
assert.equal("error" in removeListItem(listed.slides, "title", listIndex, 0), true);

const mediaSlides = [
  {
    id: "story",
    ...photo,
    blocks: [
      {
        type: "list" as const,
        items: ["Drop me", "Fans submit their chants"],
        itemMedia: [
          null,
          { src: "/pitch/library/chant-garden-phone-selfie.jpg", alt: "Phone selfie" },
        ],
      },
    ],
  },
];
const trimmedMediaList = removeListItem(mediaSlides, "story", 0, 0);
if ("error" in trimmedMediaList) throw new Error(trimmedMediaList.error);
const keptMediaBlock = trimmedMediaList.slides[0]?.blocks[0];
assert.equal(keptMediaBlock?.type === "list" ? keptMediaBlock.items[0] : "", "Fans submit their chants");
assert.equal(
  keptMediaBlock?.type === "list" ? keptMediaBlock.itemMedia?.[0]?.src : "",
  "/pitch/library/chant-garden-phone-selfie.jpg"
);

const tabled = addTableBlock(start, "title");
if ("error" in tabled) throw new Error(tabled.error);
const tableIndex = tabled.slides[0]!.blocks.length - 1;
const rowed = addTableRow(tabled.slides, "title", tableIndex);
if ("error" in rowed) throw new Error(rowed.error);
const table = rowed.slides[0]?.blocks[tableIndex];
assert.equal(table?.type === "table" ? table.rows.length : 0, 2);
assert.equal("error" in removeTableRow(tabled.slides, "title", tableIndex, 0), true);

const columned = addTableColumn(rowed.slides, "title", tableIndex);
if ("error" in columned) throw new Error(columned.error);
const widened = columned.slides[0]?.blocks[tableIndex];
assert.equal(widened?.type === "table" ? widened.headers.length : 0, 3);
assert.equal(widened?.type === "table" ? widened.headers[2] : "missing", "");
assert.equal(widened?.type === "table" ? widened.rows.every((row) => row.length === 3 && row[2] === "") : false, true);
assert.equal(widened?.type === "table" ? widened.rows[0]?.[0] : "", "");
const acceptedColumn = acceptSlides(columned.slides);
const savedTable = acceptedColumn?.[0]?.blocks[tableIndex];
assert.equal(savedTable?.type === "table" ? savedTable.headers.length : 0, 3);

const closeIndex = start[1]!.blocks.findIndex((block) => block.type === "table");
const closeColumn = addTableColumn(start, "close", closeIndex);
if ("error" in closeColumn) throw new Error(closeColumn.error);
const closeTable = closeColumn.slides[1]?.blocks[closeIndex];
assert.deepEqual(closeTable?.type === "table" ? closeTable.headers : [], ["A", "B", ""]);
assert.deepEqual(closeTable?.type === "table" ? closeTable.rows : [], [["1", "2", ""]]);

const shortColumn = addTableColumn(
  [{ id: "short", ...photo, blocks: [{ type: "table", headers: ["A", "B"], rows: [["only"]] }] }],
  "short",
  0
);
if ("error" in shortColumn) throw new Error(shortColumn.error);
const shortTable = shortColumn.slides[0]?.blocks[0];
assert.deepEqual(shortTable?.type === "table" ? shortTable.rows : [], [["only", "", ""]]);

const fullColumns = {
  ...rowed,
  slides: rowed.slides.map((slide, index) =>
    index === 0
      ? {
          ...slide,
          blocks: slide.blocks.map((block, blockIndex) =>
            blockIndex === tableIndex && block.type === "table"
              ? { ...block, headers: Array.from({ length: 40 }, () => "Col"), rows: block.rows.map(() => Array.from({ length: 40 }, () => "")) }
              : block
          ),
        }
      : slide
  ),
};
assert.equal("error" in addTableColumn(fullColumns.slides, "title", tableIndex), true);

const full = Array.from({ length: 40 }, (_, index) => ({
  id: `slide-${index + 1}`,
  ...photo,
  blocks: [{ type: "line" as const, text: "Full" }],
}));
assert.equal("error" in insertSlide(full, null), true);

const reordered = reorderBlocks(start, "close", 2, 0);
if ("error" in reordered) throw new Error("reorder failed");
assert.equal(reordered.slides[1]?.blocks[0]?.type, "table");
assert.equal(reordered.slides[1]?.blocks[2]?.type, "list");

const duplicatedBlock = duplicateBlock(start, "close", 0);
if ("error" in duplicatedBlock) throw new Error("duplicate failed");
assert.equal(duplicatedBlock.slides[1]?.blocks.length, 4);
assert.equal(duplicatedBlock.slides[1]?.blocks[1]?.type, "paragraph");

const photoOnly = blockForAddChoice("photo");
assert.equal(photoOnly.type, "image");
assert.equal("text" in photoOnly, false);
const videoOnly = blockForAddChoice("video");
assert.equal(videoOnly.type, "video");
assert.equal("src" in videoOnly ? videoOnly.src : "missing", "");
const dividerOnly = blockForAddChoice("divider");
assert.equal(dividerOnly.type, "divider");

const insertedBlock = insertBlock(start, "close", 1, blockForAddChoice("kicker"));
if ("error" in insertedBlock) throw new Error(insertedBlock.error);
assert.equal(insertedBlock.slides[1]?.blocks[1]?.type, "kicker");

const paired = pairWithNext(start, "close", 0);
if ("error" in paired) throw new Error("pair failed");
const pairLeft = paired.slides[1]?.blocks[0];
const pairRight = paired.slides[1]?.blocks[1];
assert.equal(pairLeft?.row, pairRight?.row);
assert.equal(Boolean(pairLeft?.row), true);
assert.equal(paired.slides[1]?.blocks[2]?.row, undefined);
const savedPair = acceptSlides(paired.slides);
assert.equal(savedPair?.[1]?.blocks[0]?.row, savedPair?.[1]?.blocks[1]?.row);

const released = releaseBlock(paired.slides, "close", 0);
if ("error" in released) throw new Error("release failed");
assert.equal(released.slides[1]?.blocks[0]?.row, undefined);
assert.equal(released.slides[1]?.blocks[1]?.row, undefined);

const beside = placeBeside(start, "close", 2, 0, "right");
if ("error" in beside) throw new Error("beside failed");
assert.equal(besideDestination(2, 0, "right"), 1);
assert.equal(beside.slides[1]?.blocks[0]?.type, "paragraph");
assert.equal(beside.slides[1]?.blocks[1]?.row, beside.slides[1]?.blocks[0]?.row);
assert.equal(beside.slides[1]?.blocks[2]?.row, undefined);

const unpaired = reorderBlocks(beside.slides, "close", 1, 2);
if ("error" in unpaired) throw new Error("unpair reorder failed");
assert.equal(unpaired.slides[1]?.blocks.every((block) => block.row === undefined), true);

const half = setBlockSpan(start, "close", 0, 50);
if ("error" in half) throw new Error("half failed");
assert.equal(half.slides[1]?.blocks[0]?.span, 50);
assert.equal(half.slides[1]?.blocks[0]?.row, undefined);
assert.equal(half.slides[1]?.blocks[1]?.row, undefined);
assert.equal(acceptSlides(half.slides)?.[1]?.blocks[0]?.span, 50);

const twoThirds = applyBlockWidth(start, "close", 0, "two-thirds");
if ("error" in twoThirds) throw new Error("two thirds failed");
assert.equal(twoThirds.slides[1]?.blocks[0]?.span, 66);
assert.equal(twoThirds.slides[1]?.blocks[1]?.row, undefined);

const snapped = setBlockSpan(start, "close", 0, 65);
if ("error" in snapped) throw new Error("snap failed");
assert.equal(snapped.slides[1]?.blocks[0]?.span, 66);
const almostFull = setBlockSpan(start, "close", 0, 99);
if ("error" in almostFull) throw new Error("full snap failed");
assert.equal(almostFull.slides[1]?.blocks[0]?.span, undefined);

const filled = applyBlockWidth(half.slides, "close", 0, "full");
if ("error" in filled) throw new Error("fill failed");
assert.equal(filled.slides[1]?.blocks[0]?.span, undefined);

const sharedNarrow = applyBlockWidth(twoThirds.slides, "close", 0, "share");
if ("error" in sharedNarrow) throw new Error("share narrow failed");
assert.equal(sharedNarrow.slides[1]?.blocks[0]?.row, sharedNarrow.slides[1]?.blocks[1]?.row);
assert.deepEqual(
  rowColumnSpans(sharedNarrow.slides[1]!.blocks[0]!, sharedNarrow.slides[1]!.blocks[1]!),
  [66, 34]
);
const rightWider = setBlockSpan(sharedNarrow.slides, "close", 1, 66);
if ("error" in rightWider) throw new Error("right span failed");
assert.equal(rightWider.slides[1]?.blocks[0]?.span, 34);
assert.equal(blockShare(rightWider.slides[1]!.blocks, 1), 66);

const owned = applyBlockWidth(sharedNarrow.slides, "close", 0, "own");
if ("error" in owned) throw new Error("own failed");
assert.equal(owned.slides[1]?.blocks[0]?.row, undefined);
assert.equal(owned.slides[1]?.blocks[1]?.row, undefined);
assert.equal(owned.slides[1]?.blocks[0]?.span, 66);
assert.equal(owned.slides[1]?.blocks[1]?.span, 34);

const besideNarrow = placeBeside(twoThirds.slides, "close", 2, 0, "right");
if ("error" in besideNarrow) throw new Error("beside narrow failed");
assert.equal(besideNarrow.slides[1]?.blocks[0]?.span, 66);
assert.equal(besideNarrow.slides[1]?.blocks[0]?.row, besideNarrow.slides[1]?.blocks[1]?.row);
assert.equal(besideNarrow.slides[1]?.blocks[1]?.span, undefined);

const clamped = acceptSlides([
  {
    id: "title",
    ...photo,
    blocks: [
      { type: "heading", text: "Wide", span: 10 },
      { type: "heading", text: "Full", span: 100 },
    ],
  },
]);
assert.equal(clamped?.[0]?.blocks[0]?.span, 25);
assert.equal(clamped?.[0]?.blocks[1]?.span, undefined);

const sharedBackground = shareSlideBackground(
  [
    { id: "one", image: "/a.jpg", imageAlt: "A", video: "/a.mp4", videoLabel: "A", wash: 0.4, blocks: [{ type: "line", text: "One" }] },
    { id: "two", image: "/b.jpg", imageAlt: "B", video: "/b.mp4", blocks: [{ type: "line", text: "Two" }] },
  ],
  "one"
);
assert.equal(sharedBackground[1]?.image, "/a.jpg");
assert.equal(sharedBackground[1]?.video, "/a.mp4");
assert.equal(sharedBackground[1]?.blocks[0] && "text" in sharedBackground[1].blocks[0] ? sharedBackground[1].blocks[0].text : "", "Two");
const clearedBackground = shareSlideBackground(
  [
    { id: "one", image: "/a.jpg", imageAlt: "A", blocks: [{ type: "line", text: "One" }] },
    { id: "two", image: "/b.jpg", imageAlt: "B", video: "/b.mp4", blocks: [{ type: "line", text: "Two" }] },
  ],
  "one"
);
assert.equal(clearedBackground[1]?.video, undefined);

console.log("pitch structure tests ok");
