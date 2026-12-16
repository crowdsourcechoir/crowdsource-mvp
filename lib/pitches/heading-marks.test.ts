import assert from "node:assert/strict";
import type { CopyBlock } from "@/app/sobeca-song-garden/content";
import { headingIconFrom, headingMarkFor, paragraphUsesHeadingMark, resolveHeadingMark } from "./heading-marks";

assert.equal(headingMarkFor("LAUNCH FAN CHANT."), "rocket");
assert.equal(headingMarkFor("Build the ritual."), "ritual");
assert.equal(headingMarkFor("MAKE MORE OF SPECIAL DATES."), "dates");
assert.equal(headingMarkFor("Celebrate the season."), "season");
assert.equal(headingMarkFor("CONNECTION ACROSS DISCIPLINES"), "connection");
assert.equal(headingMarkFor("A vision people can feel"), "vision");
assert.equal(headingMarkFor("An unforgettable signature opening"), "opening");
assert.equal(headingMarkFor("Momentum for the week"), "momentum");
assert.equal(headingMarkFor("A signature moment"), null);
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

assert.equal(resolveHeadingMark({ type: "heading2", text: "Price", icon: "rocket" }), "rocket");
assert.equal(resolveHeadingMark({ type: "heading2", text: "LAUNCH FAN CHANT.", icon: "none" }), null);
assert.equal(resolveHeadingMark({ type: "heading2", text: "A plain line." }), null);
assert.equal(resolveHeadingMark({ type: "heading2", text: "CONNECTION ACROSS DISCIPLINES" }), "connection");
assert.equal(resolveHeadingMark({ type: "heading2", text: "Momentum for the week", icon: "none" }), null);
assert.equal(headingIconFrom("dates"), "dates");
assert.equal(headingIconFrom("momentum"), "momentum");
assert.equal(headingIconFrom("none"), "none");
assert.equal(headingIconFrom("trophy"), undefined);

console.log("heading marks ok");
