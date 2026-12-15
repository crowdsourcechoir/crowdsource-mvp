import assert from "node:assert/strict";
import {
  INLINE_PHOTO_WIDTH_DEFAULT,
  INLINE_PHOTO_WIDTH_MAX,
  INLINE_PHOTO_WIDTH_MIN,
  PAGE_PHOTO_WIDTH_DEFAULT,
  PAGE_PHOTO_WIDTH_MIN,
  clampInlinePhotoWidth,
  PAGE_VIDEO_HEIGHT_MAX,
  PAGE_VIDEO_HEIGHT_MIN,
  clampPagePhotoWidth,
  clampPageVideoHeight,
  resolveInlinePhotoWidth,
  resolvePagePhotoWidth,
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

assert.equal(clampPagePhotoWidth(undefined), undefined);
assert.equal(clampPagePhotoWidth(PAGE_PHOTO_WIDTH_DEFAULT), undefined);
assert.equal(clampPagePhotoWidth(64), 64);
assert.equal(clampPagePhotoWidth(63), 64);
assert.equal(clampPagePhotoWidth(4), PAGE_PHOTO_WIDTH_MIN);
assert.equal(clampPagePhotoWidth(140), undefined);
assert.equal(resolvePagePhotoWidth(140), PAGE_PHOTO_WIDTH_DEFAULT);
assert.equal(resolvePagePhotoWidth(undefined), PAGE_PHOTO_WIDTH_DEFAULT);
assert.equal(resolvePagePhotoWidth(48), 48);

assert.equal(clampPageVideoHeight(undefined), undefined);
assert.equal(clampPageVideoHeight("180"), undefined);
assert.equal(clampPageVideoHeight(180), 180);
assert.equal(clampPageVideoHeight(179), 180);
assert.equal(clampPageVideoHeight(10), PAGE_VIDEO_HEIGHT_MIN);
assert.equal(clampPageVideoHeight(900), PAGE_VIDEO_HEIGHT_MAX);

console.log("inline photo width ok");
