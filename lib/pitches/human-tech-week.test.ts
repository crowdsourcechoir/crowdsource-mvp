import assert from "node:assert/strict";
import { humanTechWeekSlides } from "./human-tech-week";

const older = [
  "/pitch/library/conductor.jpg",
  "/pitch/library/hands.jpg",
  "/pitch/library/audience.jpg",
  "/pitch/library/anthem.jpg",
  "/pitch/library/piano.jpg",
  "/pitch/library/circle.jpg",
  "/pitch/library/leaders.jpg",
  "/pitch/library/wide-crowd.jpg",
  "/pitch/library/gather-stage-screens.jpg",
];

assert.equal(humanTechWeekSlides.length, 8);
assert.deepEqual(
  humanTechWeekSlides.map((slide) => slide.id),
  ["promise", "potential", "participation", "experience", "process", "possibilities", "value", "invitation"]
);
assert.equal(humanTechWeekSlides[0]?.image, "/pitch/library/human-tech-grand-opening.jpg");
for (const slide of humanTechWeekSlides) {
  assert.equal(older.includes(slide.image), false, slide.id);
}
const text = humanTechWeekSlides
  .flatMap((slide) => slide.blocks)
  .map((block) => ("text" in block ? block.text : ""))
  .join("\n");
assert.match(text, /grand opening/i);
assert.match(text, /Monday, May 10/);
assert.match(text, /945 Market Street/);
assert.match(text, /IMAGINE/);
assert.match(text, /Build a World Where Humanity Flourishes/);

console.log("human tech week pitch ok");
