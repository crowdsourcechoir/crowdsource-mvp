import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import {
  GATHER_COPY,
  GATHER_CTA_MAILTO,
  GATHER_PHOTOS,
  GATHER_VIDEO_URL,
} from "./content";

assert.match(GATHER_COPY.headline, /2,000\+/);
assert.equal(GATHER_COPY.watchLabel, "Watch a moment from Gather");
assert.equal(GATHER_VIDEO_URL.includes("youtube.com/shorts/xihYC2S7Fp0"), true);
assert.equal(GATHER_CTA_MAILTO, "mailto:joel@crowdsourcechoir.com");

for (const slot of Object.values(GATHER_PHOTOS)) {
  const file = path.join(process.cwd(), "public", slot.photo.src);
  assert.equal(existsSync(file), true, slot.photo.src);
  assert.ok(slot.photo.alt.trim().length > 20, `${slot.id} needs descriptive alt`);
}

assert.equal(GATHER_PHOTOS.heroBackdrop.id, "lead-we-gather");
assert.equal(GATHER_PHOTOS.room.id, "gather-boston-hall");
assert.equal(GATHER_PHOTOS.leaders.id, "faces-mural-leaders");
assert.equal(GATHER_PHOTOS.screens.id, "gather-stage-screens");
assert.equal(GATHER_PHOTOS.finale.id, "stage-wide-company");
assert.equal(GATHER_PHOTOS.close.id, "faces-mural-djembe");
assert.notEqual(
  GATHER_PHOTOS.heroBackdrop.id,
  GATHER_PHOTOS.room.id,
  "soft room shot stays inset, not hero backdrop",
);

console.log("gather content ok");
