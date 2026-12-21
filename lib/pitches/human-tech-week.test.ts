import assert from "node:assert/strict";
import { resolveHeadingMark } from "./heading-marks";
import { humanTechWeekSlides, withHumanTechDeck, withHumanTechPhone } from "./human-tech-week";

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

assert.equal(humanTechWeekSlides.length, 4);
assert.deepEqual(
  humanTechWeekSlides.map((slide) => slide.id),
  ["opportunity", "experience", "value", "investment"]
);
assert.equal(humanTechWeekSlides[0]?.image, "/pitch/library/human-tech-grand-opening.jpg");
assert.equal(humanTechWeekSlides[0]?.photoOverlay, undefined);
for (const slide of humanTechWeekSlides.slice(1)) {
  assert.equal(slide.photoOverlay, "salmon", slide.id);
  assert.equal(slide.reveal, undefined, slide.id);
}
for (const slide of humanTechWeekSlides) {
  assert.equal(older.includes(slide.image), false, slide.id);
}
const steps = humanTechWeekSlides[1]?.blocks.filter((block) => block.type === "heading2") ?? [];
assert.deepEqual(
  steps.map((block) => ("image" in block ? block.image : "")),
  [
    "/pitch/library/human-tech-week-phone.jpg",
    "/pitch/library/composing-the-anthem.jpg",
    "/pitch/library/anthem-undeniable-moment.jpg",
    "/pitch/library/let-it-live-on.jpg",
  ]
);
const text = humanTechWeekSlides
  .flatMap((slide) => slide.blocks)
  .map((block) => ("text" in block ? block.text : ""))
  .join("\n");
assert.match(text, /grand opening/i);
assert.match(text, /Monday, May 10/);
assert.match(text, /945 Market Street/);
assert.match(text, /IMAGINE/);
assert.match(text, /Build a World Where Humanity Flourishes/);
assert.match(text, /\$15,000–\$30,000/);
assert.match(text, /sing@crowdsourcechoir\.com/);
const valueMarks = (humanTechWeekSlides[2]?.blocks ?? [])
  .filter((block) => block.type === "heading2")
  .map((block) => resolveHeadingMark(block));
assert.deepEqual(valueMarks, ["connection", "vision", "opening", "momentum"]);

const saved = withHumanTechPhone([
  {
    id: "experience",
    blocks: [
      {
        type: "heading2",
        text: "1. SOURCE — Invite their voices.",
        image: "/pitch/library/song-garden-phone-selfie.jpg",
        imageAlt:
          "Phone screen with the Crowdsource Choir Song Garden logo showing a person recording a selfie video singing",
      },
    ],
  },
]);
const savedImage = saved[0]?.blocks[0];
assert.equal(
  savedImage && "image" in savedImage ? savedImage.image : "",
  "/pitch/library/human-tech-week-phone.jpg"
);
assert.equal(
  savedImage && "imageAlt" in savedImage ? savedImage.imageAlt : "",
  "Phone screen with a lime Song Garden kicker above the Human+Tech Week logo, showing a person recording a selfie video singing"
);

const enhancements = withHumanTechDeck([
  {
    id: "imagine",
    image: "/pitch/library/stage-wide-company.jpg",
    imageAlt: "Stage",
    blocks: [
      {
        type: "heading2",
        text: "Synchronized Audience Lighting",
        image: "/pitch/library/human-tech-week-phone.jpg",
        imageAlt: "Phone",
      },
      {
        type: "heading2",
        text: "Immersive Acoustics",
        image: "/pitch/library/composing-the-anthem.jpg",
      },
      {
        type: "heading2",
        text: "Live Recording",
        image: "/pitch/library/faces-mural-djembe.jpg",
      },
      {
        type: "heading2",
        text: "Next-day Anthem release",
        image: "/pitch/library/let-it-live-on.jpg",
      },
      {
        type: "heading2",
        text: "Digital Streaming Release",
        image: "/pitch/library/let-it-live-on.jpg",
      },
      {
        type: "heading2",
        text: "1. SOURCE — Invite the week.",
        image: "/pitch/library/human-tech-week-phone.jpg",
      },
      {
        type: "heading2",
        text: "Live Recording",
        image: "/uploads/custom-recording.jpg",
        imageAlt: "A photo chosen in the editor",
      },
    ],
  },
]);
const enhancementImages = (enhancements[0]?.blocks ?? []).map((block) => ("image" in block ? block.image : ""));
assert.deepEqual(enhancementImages, [
  "/pitch/library/htw-audience-lighting.jpg",
  "/pitch/library/htw-immersive-acoustics.jpg",
  "/pitch/library/htw-live-recording.jpg",
  "/pitch/library/htw-next-day-release.jpg",
  "/pitch/library/htw-streaming-release.jpg",
  "/pitch/library/human-tech-week-phone.jpg",
  "/uploads/custom-recording.jpg",
]);

console.log("human tech week pitch ok");
