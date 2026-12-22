// node --experimental-strip-types --import ./scripts/marketing/register-strip-types.mjs lib/marketing/audience-search.test.ts
import assert from "node:assert/strict";
import { audienceSearch } from "./audience-search";
import { formatSendPace } from "./send/pace";

const exact = audienceSearch("  JoelDeJong@me.com ");
assert.equal(exact.exactEmail, "joeldejong@me.com");
assert.equal(exact.pattern, "%joeldejong@me.com%");

const partial = audienceSearch("50%_off");
assert.equal(partial.exactEmail, null);
assert.equal(partial.pattern, "%50\\%\\_off%");

const started = "2026-12-22T00:58:00.000Z";
const now = Date.parse(started) + 20_000;
assert.equal(formatSendPace(200, 3199, started, now), "600/min · about 5 min left");
assert.equal(formatSendPace(0, 3399, started, now), null);
assert.equal(formatSendPace(200, 3199, started, Date.parse(started) + 5_000), null);
assert.equal(formatSendPace(10, 0, started, Date.parse(started) + 120_000), "5/min");

console.log("audience search and send pace tests ok");
