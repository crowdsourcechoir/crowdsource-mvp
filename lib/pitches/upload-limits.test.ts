import assert from "node:assert/strict";
import { PITCH_VIDEO_MAX_BYTES, pitchUploadLimitError } from "./upload-limits";

const eightyEightMb = 88 * 1024 * 1024;

assert.equal(pitchUploadLimitError("video", eightyEightMb), null);
assert.ok(eightyEightMb < PITCH_VIDEO_MAX_BYTES);
assert.equal(pitchUploadLimitError("video", 40 * 1024 * 1024), null);
assert.equal(pitchUploadLimitError("video", PITCH_VIDEO_MAX_BYTES), null);
assert.match(pitchUploadLimitError("video", PITCH_VIDEO_MAX_BYTES + 1) ?? "", /under 200MB/);
assert.equal(pitchUploadLimitError("video", 0), "Video must be under 200MB.");
assert.equal(pitchUploadLimitError("image", 20 * 1024 * 1024), null);
assert.equal(pitchUploadLimitError("image", 21 * 1024 * 1024), "Photo must be under 20MB.");

console.log("pitch upload limits ok");
