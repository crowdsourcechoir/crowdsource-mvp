import assert from "node:assert/strict";
import { pitchBlockCountsForSpace, pitchFollowMargin } from "./block-space";

assert.equal(pitchFollowMargin("paragraph", "heading2"), "mt-2 sm:mt-3");
assert.equal(pitchFollowMargin("heading2", "paragraph"), "mt-8 sm:mt-11");
assert.equal(pitchFollowMargin("heading2", "heading"), "mt-4");
assert.equal(pitchFollowMargin("paragraph", "heading"), "mt-5");
assert.equal(pitchFollowMargin("paragraph", "heading2", true), "");
assert.equal(pitchFollowMargin("paragraph", "paragraph", false, true), "mt-2 sm:mt-3");
assert.equal(pitchFollowMargin("paragraph", "paragraph"), "mt-5");
assert.equal(pitchFollowMargin("heading3", "heading2"), "mt-1");
assert.equal(pitchFollowMargin("heading", "divider"), "mt-6 sm:mt-8");
assert.equal(pitchFollowMargin("heading", "title"), "");
assert.equal(pitchFollowMargin("paragraph", "divider"), "mt-6 sm:mt-8");
assert.equal(pitchFollowMargin("heading2", "divider"), "mt-6 sm:mt-8");
assert.equal(pitchBlockCountsForSpace({ type: "paragraph", text: "    " }), false);
assert.equal(pitchBlockCountsForSpace({ type: "divider" }), true);
assert.equal(pitchBlockCountsForSpace({ type: "heading", text: "$30,000" }), true);

console.log("pitch block spacing ok");
