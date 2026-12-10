import assert from "node:assert/strict";
import { insertionIndex, scrollDelta } from "./drag";

assert.equal(insertionIndex(0, 2), 1);
assert.equal(insertionIndex(0, 0), 0);
assert.equal(insertionIndex(3, 1), 1);
assert.equal(insertionIndex(2, 3), 2);
assert.equal(insertionIndex(2, 4), 3);
assert.equal(insertionIndex(1, 1), 1);

assert.equal(scrollDelta(10, 0, 400), -16);
assert.equal(scrollDelta(390, 0, 400), 16);
assert.equal(scrollDelta(200, 0, 400), 0);
assert.equal(scrollDelta(20, 0, 80), 0);

console.log("drag insertion ok");
