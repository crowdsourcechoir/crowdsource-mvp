import assert from "node:assert/strict";
import { resendHoursOf, sendIsDue } from "./non-openers";

assert.equal(resendHoursOf(24), 24);
assert.equal(resendHoursOf(48), 48);
assert.equal(resendHoursOf(72), 72);
assert.equal(resendHoursOf(12), null);
assert.equal(resendHoursOf(null), null);

const sentAt = "2026-12-20T12:00:00.000Z";
const start = Date.parse(sentAt);
assert.equal(sendIsDue(sentAt, 24, start + 23 * 60 * 60 * 1000), false);
assert.equal(sendIsDue(sentAt, 24, start + 24 * 60 * 60 * 1000), true);
assert.equal(sendIsDue(null, 24, start), false);

console.log("non-opener resend tests passed");
