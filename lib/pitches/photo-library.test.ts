import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { fanChantSlides } from "./fan-chant";
import { initialMeetingSlides } from "./initial-meeting";
import { PHOTO_LIBRARY } from "./photo-library";

const ids = PHOTO_LIBRARY.map((photo) => photo.id);
const srcs = PHOTO_LIBRARY.map((photo) => photo.src);
assert.equal(new Set(ids).size, ids.length, "library ids must be unique");
assert.equal(new Set(srcs).size, srcs.length, "library files must be unique");

for (const photo of PHOTO_LIBRARY) {
  assert.equal(
    photo.src.startsWith("/pitch/library/") ||
      photo.src.startsWith("/fan-chant/") ||
      photo.src.startsWith("/pitch/fenway/"),
    true,
    photo.src,
  );
  const file = path.join(process.cwd(), "public", photo.src);
  assert.equal(existsSync(file), true, photo.src);
}

const storyPhotos = PHOTO_LIBRARY.filter((photo) => photo.source === "story");
assert.deepEqual(
  storyPhotos.map((photo) => photo.id),
  [
    "chant-garden-phone-selfie",
    "composing-the-chant",
    "fan-chant-in-game-moment",
    "fan-chant-celebrates-the-fan",
    "fan-chant-fan-leads-chant",
    "fan-chant-crowd-goes-nuts",
    "fenway-chant-garden-phone",
    "fenway-composing-the-chant",
    "fenway-in-game-moment",
    "fenway-celebrates-the-fan",
    "fenway-fan-leads-chant",
    "fenway-ballpark-goes-nuts",
    "song-garden-phone-selfie",
    "human-tech-week-phone",
    "composing-the-anthem",
    "anthem-undeniable-moment",
    "let-it-live-on",
    "htw-audience-lighting",
    "htw-immersive-acoustics",
    "htw-live-recording",
    "htw-next-day-release",
    "htw-streaming-release",
  ],
);

const fanChantDeckImages = Array.from(new Set(fanChantSlides.map((slide) => slide.image)));
for (const image of fanChantDeckImages) {
  assert.equal(srcs.includes(image), true, `fan chant slide image in library: ${image}`);
}

const deckImages = initialMeetingSlides.map((slide) => slide.image);
assert.equal(new Set(deckImages).size, deckImages.length, "each slide needs its own photo");
for (const image of deckImages) {
  assert.equal(srcs.includes(image), true, image);
}

const bookOnDeck = initialMeetingSlides.filter((slide) =>
  PHOTO_LIBRARY.some((photo) => photo.src === slide.image && photo.source === "book"),
);
assert.equal(bookOnDeck.length >= 4, true);

const eventPhotos = PHOTO_LIBRARY.filter((photo) => photo.source === "event");
assert.equal(eventPhotos.length >= 16, true, "event photos including Gather Boston");
assert.ok(
  PHOTO_LIBRARY.some((photo) => photo.id === "gather-boston-hall"),
  "gather hall photo registered",
);

console.log("photo library ok", PHOTO_LIBRARY.length, "photos", deckImages.length, "slides");
