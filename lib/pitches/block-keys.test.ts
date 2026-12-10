import assert from "node:assert/strict";
import { ensureBlockKeys, insertBlockKey, moveBlockKey, removeBlockKey } from "./block-keys";

let n = 0;
const mint = () => `k${++n}`;

const grown = ensureBlockKeys(["a"], 3, mint);
assert.deepEqual(grown, ["a", "k1", "k2"]);

const inserted = insertBlockKey(grown, 1, "new");
assert.deepEqual(inserted, ["a", "new", "k1", "k2"]);

const moved = moveBlockKey(inserted, 0, 2);
assert.deepEqual(moved, ["new", "k1", "a", "k2"]);

const removed = removeBlockKey(moved, 1);
assert.deepEqual(removed, ["new", "a", "k2"]);

console.log("block keys ok");
