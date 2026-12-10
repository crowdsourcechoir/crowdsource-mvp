import assert from "node:assert/strict";
import type { CopyBlock } from "@/app/sobeca-song-garden/content";
import { headingMarkFor, paragraphUsesHeadingMark } from "./heading-marks";

assert.equal(headingMarkFor("LAUNCH FAN CHANT."), "rocket");
assert.equal(headingMarkFor("Build the ritual."), "ritual");
assert.equal(headingMarkFor("MAKE MORE OF SPECIAL DATES."), "dates");
assert.equal(headingMarkFor("Celebrate the season."), "season");
assert.equal(headingMarkFor("**Launch** the first night."), "rocket");
assert.equal(headingMarkFor("Fenway celebrates the fan"), null);
assert.equal(headingMarkFor("The room writes the song."), null);

const blocks: CopyBlock[] = [
  { type: "heading2", text: "LAUNCH FAN CHANT." },
  { type: "paragraph", text: "Crowdsource Choir guides the first live experiences." },
  { type: "heading2", text: "Price" },
  { type: "paragraph", text: "A plain subhead keeps the bar." },
];
assert.equal(paragraphUsesHeadingMark(blocks, 1), true);
assert.equal(paragraphUsesHeadingMark(blocks, 3), false);

console.log("heading marks ok");
