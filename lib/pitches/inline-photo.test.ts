import assert from "node:assert/strict";
import {
  INLINE_PHOTO_WIDTH_DEFAULT,
  INLINE_PHOTO_WIDTH_MAX,
  INLINE_PHOTO_WIDTH_MIN,
  clampInlinePhotoWidth,
  resolveInlinePhotoWidth,
} from "./inline-photo";

assert.equal(clampInlinePhotoWidth(undefined), undefined);
assert.equal(clampInlinePhotoWidth("36"), undefined);
assert.equal(clampInlinePhotoWidth(INLINE_PHOTO_WIDTH_DEFAULT), undefined);
assert.equal(clampInlinePhotoWidth(36), 36);
assert.equal(clampInlinePhotoWidth(35), 36);
assert.equal(clampInlinePhotoWidth(4), INLINE_PHOTO_WIDTH_MIN);
assert.equal(clampInlinePhotoWidth(90), INLINE_PHOTO_WIDTH_MAX);
assert.equal(resolveInlinePhotoWidth(undefined), INLINE_PHOTO_WIDTH_DEFAULT);
assert.equal(resolveInlinePhotoWidth(40), 40);

console.log("inline photo width ok");
