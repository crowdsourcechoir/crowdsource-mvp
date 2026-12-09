import assert from "node:assert/strict";
import {
  buildSlidePreviewFrames,
  clampPreviewFrameIndex,
  previewFrameIndexForTarget,
} from "./preview-steps";

// 1. Show all without closing reveal -> single frame
const simpleFrames = buildSlidePreviewFrames({
  blocks: [
    { type: "heading", text: "Fan Chant" },
    { type: "paragraph", text: "Turn fans into the soundtrack." },
  ],
});
assert.equal(simpleFrames.length, 1);
assert.equal(simpleFrames[0]?.arrived, null);
assert.equal(simpleFrames[0]?.revealed, false);
assert.equal(simpleFrames[0]?.label, "Step 1 of 1");

// 2. Show all WITH closing reveal -> 2 frames
const showAllWithBottom = buildSlidePreviewFrames({
  bottom: "Make the moment undeniable.",
  blocks: [{ type: "heading", text: "Fan Chant" }],
});
assert.equal(showAllWithBottom.length, 2);
assert.equal(showAllWithBottom[0]?.revealed, false);
assert.equal(showAllWithBottom[0]?.label, "Step 1 of 2");
assert.equal(showAllWithBottom[1]?.revealed, true);
assert.equal(showAllWithBottom[1]?.isClosingReveal, true);
assert.equal(showAllWithBottom[1]?.label, "Step 2 of 2");

// 3. Step by step with heading + 2 list bullets + closing reveal -> Opening (0) + 3 body clicks + 1 closing click = 5 frames
const steppedFrames = buildSlidePreviewFrames({
  reveal: "steps",
  bottom: "One voice. Fifty thousand strong.",
  blocks: [
    { type: "heading", text: "How it works" },
    { type: "list", items: ["Fans submit chants", "Composer shapes the hook"] },
  ],
});
assert.equal(steppedFrames.length, 5);
assert.equal(steppedFrames[0]?.isOpeningBlank, true);
assert.equal(steppedFrames[0]?.arrived, 0);
assert.equal(steppedFrames[0]?.label, "Opening · 0 of 4");
assert.equal(steppedFrames[1]?.arrived, 1);
assert.equal(steppedFrames[1]?.label, "Step 1 of 4");
assert.equal(steppedFrames[2]?.arrived, 2);
assert.equal(steppedFrames[2]?.detail, "Bullet 1");
assert.equal(steppedFrames[3]?.arrived, 3);
assert.equal(steppedFrames[3]?.detail, "Bullet 2");
assert.equal(steppedFrames[4]?.arrived, 3);
assert.equal(steppedFrames[4]?.revealed, true);
assert.equal(steppedFrames[4]?.label, "Step 4 of 4");

// 4. Target-to-step resolution so typing inside a stepped slide shows that step
assert.equal(
  previewFrameIndexForTarget(steppedFrames, { kind: "block", blockIndex: 0 }),
  1
);
assert.equal(
  previewFrameIndexForTarget(steppedFrames, { kind: "list-item", blockIndex: 1, itemIndex: 0 }),
  2
);
assert.equal(
  previewFrameIndexForTarget(steppedFrames, { kind: "list-item", blockIndex: 1, itemIndex: 1 }),
  3
);
assert.equal(
  previewFrameIndexForTarget(steppedFrames, { kind: "closing" }),
  4
);

assert.equal(clampPreviewFrameIndex(9, steppedFrames.length), 4);
assert.equal(clampPreviewFrameIndex(-2, steppedFrames.length), 0);

console.log("pitch preview steps tests ok");
