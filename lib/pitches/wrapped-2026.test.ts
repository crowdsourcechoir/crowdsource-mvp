import assert from "node:assert/strict";
import { WRAPPED_BACKGROUND, wrapped2026Slides, wrappedFrame, wrappedKickers, wrappedStageBackground } from "./wrapped-2026";

assert.equal(wrapped2026Slides.length, 15);
assert.ok(wrapped2026Slides.every((slide) => slide.image === WRAPPED_BACKGROUND.src));
assert.deepEqual(wrappedStageBackground(wrapped2026Slides[0]!), {
  kind: "image",
  src: WRAPPED_BACKGROUND.src,
});
const replaced = structuredClone(wrapped2026Slides[0]!);
replaced.image = "https://example.com/stage.jpg";
assert.deepEqual(wrappedStageBackground(replaced), { kind: "image", src: "https://example.com/stage.jpg" });
replaced.video = "https://example.com/stage.mp4";
assert.deepEqual(wrappedStageBackground(replaced), { kind: "video", src: "https://example.com/stage.mp4" });

const frames = wrapped2026Slides.map(wrappedFrame);
const uploaded = structuredClone(wrapped2026Slides[1]!);
const slot = uploaded.blocks.find((block) => block.type === "video");
if (slot && slot.type === "video") slot.src = "/pitch/library/square.mp4";
assert.deepEqual(wrappedFrame(uploaded), {
  kind: "video",
  src: "/pitch/library/square.mp4",
  alt: "Square video 1",
});

assert.deepEqual(wrappedKickers(wrapped2026Slides[0]!), []);
const credited = structuredClone(wrapped2026Slides[0]!);
credited.blocks = [...credited.blocks, { type: "kicker", text: "Photo: Ralph Alswang" }, { type: "kicker", text: "  " }];
assert.deepEqual(wrappedKickers(credited), ["Photo: Ralph Alswang"]);

assert.equal(frames[0]?.kind, "image");
assert.equal(frames[0]?.kind === "image" ? frames[0].src : "", "/pitch/2026-wrapped/01-title.png");
assert.deepEqual(
  [1, 2, 10].map((index) => frames[index]),
  [
    { kind: "video", src: "", alt: "Square video 1" },
    { kind: "video", src: "", alt: "Square video 2" },
    { kind: "video", src: "", alt: "Square video 3" },
  ]
);
assert.deepEqual(
  frames.filter((frame) => frame.kind === "image").map((frame) => frame.src),
  [
    "/pitch/2026-wrapped/01-title.png",
    "/pitch/2026-wrapped/02-boulder.png",
    "/pitch/2026-wrapped/03-anthem.png",
    "/pitch/2026-wrapped/04-turn.png",
    "/pitch/2026-wrapped/05-garden.png",
    "/pitch/2026-wrapped/06-solstice.png",
    "/pitch/2026-wrapped/07-park.png",
    "/pitch/2026-wrapped/08-bloom.png",
    "/pitch/2026-wrapped/09-wfea.png",
    "/pitch/2026-wrapped/10-boston.png",
    "/pitch/2026-wrapped/11-ken.png",
    "/pitch/2026-wrapped/12-show.png",
  ]
);

console.log("2026 wrapped pitch ok");
