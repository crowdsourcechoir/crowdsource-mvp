import assert from "node:assert/strict";
import { SOBECA_PITCH_ID } from "./model";
import {
  describeAutosaveStatus,
  describeResetConsequences,
  resolveActiveSlideId,
  visibleEditorSlides,
} from "./editor-shell";

const deck = [
  { id: "intro", title: "Welcome" },
  { id: "story", title: "How It Works" },
  { id: "close", title: "Let's Build" },
];

assert.equal(resolveActiveSlideId(deck, "story"), "story");
assert.equal(resolveActiveSlideId(deck, "missing"), "intro");
assert.equal(resolveActiveSlideId([], "story"), null);

const single = visibleEditorSlides(deck, "story", "single");
assert.equal(single.entries.length, 1);
assert.equal(single.entries[0]?.slide.id, "story");
assert.equal(single.entries[0]?.index, 1);
assert.equal(single.activeIndex, 1);

const fallbackSingle = visibleEditorSlides(deck, "deleted-slide", "single");
assert.equal(fallbackSingle.entries.length, 1);
assert.equal(fallbackSingle.entries[0]?.slide.id, "intro");
assert.equal(fallbackSingle.activeIndex, 0);

const all = visibleEditorSlides(deck, "close", "all");
assert.equal(all.entries.length, 3);
assert.deepEqual(
  all.entries.map((entry) => entry.index),
  [0, 1, 2]
);
assert.equal(all.activeIndex, 2);

assert.deepEqual(describeAutosaveStatus("saved"), {
  label: "All changes saved",
  tone: "muted",
  canRetry: false,
});
assert.deepEqual(describeAutosaveStatus("dirty"), {
  label: "Saving…",
  tone: "active",
  canRetry: false,
});
assert.deepEqual(describeAutosaveStatus("saving"), {
  label: "Saving…",
  tone: "active",
  canRetry: false,
});
assert.deepEqual(describeAutosaveStatus("error", "Network lost"), {
  label: "Network lost",
  tone: "error",
  canRetry: true,
});

const sobecaReset = describeResetConsequences({
  id: SOBECA_PITCH_ID,
  name: "Song Garden",
  builtin: true,
});
assert.ok(sobecaReset.heading.includes("Song Garden"));
assert.ok(sobecaReset.detail.includes("undo"));

const builtinReset = describeResetConsequences({
  id: "fan-chant",
  name: "Fan Chant",
  builtin: true,
});
assert.ok(builtinReset.heading.includes("Fan Chant"));
assert.equal(builtinReset.confirmLabel, "Reset to template");

const customReset = describeResetConsequences({
  id: "pitch_1234",
  name: "Seattle Mariners",
  builtin: false,
});
assert.ok(customReset.heading.includes("Seattle Mariners"));
assert.equal(customReset.confirmLabel, "Rebuild slides");

console.log("pitch editor shell tests ok");
