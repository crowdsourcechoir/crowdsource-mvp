import assert from "node:assert/strict";
import {
  PRESENT_SCALE_DEFAULT,
  PRESENT_SCALE_MAX,
  PRESENT_SCALE_MIN,
  clampPresentScale,
} from "./present-scale";

assert.equal(clampPresentScale(undefined), PRESENT_SCALE_DEFAULT);
assert.equal(clampPresentScale("0.8"), PRESENT_SCALE_DEFAULT);
assert.equal(clampPresentScale(1), 1);
assert.equal(clampPresentScale(0.84), 0.8);
assert.equal(clampPresentScale(0.2), PRESENT_SCALE_MIN);
assert.equal(clampPresentScale(2), PRESENT_SCALE_MAX);

console.log("present scale ok");
