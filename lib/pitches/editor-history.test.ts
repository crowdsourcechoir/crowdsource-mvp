import assert from "node:assert/strict";
import { EDITOR_HISTORY_LIMIT, pushEditorHistory, redoEditorHistory, undoEditorHistory } from "./editor-history";

let past = pushEditorHistory<string>([], "a");
past = pushEditorHistory(past, "b");
const undone = undoEditorHistory(past, [], "c");
assert.ok(undone);
assert.equal(undone.current, "b");
assert.deepEqual(undone.future, ["c"]);

const redone = redoEditorHistory(undone.past, undone.future, undone.current);
assert.ok(redone);
assert.equal(redone.current, "c");
assert.deepEqual(redone.past, ["a", "b"]);

const flooded = Array.from({ length: EDITOR_HISTORY_LIMIT + 5 }, (_, index) => `s${index}`).reduce(
  (stack, entry) => pushEditorHistory(stack, entry),
  [] as string[]
);
assert.equal(flooded.length, EDITOR_HISTORY_LIMIT);
assert.equal(flooded[0], "s5");

console.log("editor history ok");
