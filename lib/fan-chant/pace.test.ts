import { allowForward, allowHeart, allowSubmit, FORWARD_GAP_MS, HEART_GAP_MS, nextStamp, SUBMIT_GAP_MS, SUBMIT_HOUR_CAP } from "./pace";

const now = 1_000_000;
if (!allowHeart(null, now)) throw new Error("a first heart should be allowed");
const heart = nextStamp(null, "", now);
if (allowHeart(heart, now + 200)) throw new Error("a second heart should wait");
if (!allowHeart(heart, now + HEART_GAP_MS)) throw new Error("a heart should be allowed after a short pause");

if (allowForward(nextStamp(null, "", now), now + 1000)) throw new Error("a forward should wait a few seconds");
if (!allowForward(nextStamp(null, "", now), now + FORWARD_GAP_MS)) throw new Error("a later forward should count");

const sent = nextStamp(null, "submission01", now);
if (!allowSubmit(sent, "submission01", now + 1000, SUBMIT_HOUR_CAP)) throw new Error("the same send should retry");
if (allowSubmit(sent, "submission02", now + 1000, SUBMIT_HOUR_CAP)) throw new Error("a new chant should wait");
if (!allowSubmit(sent, "submission02", now + SUBMIT_GAP_MS, SUBMIT_HOUR_CAP)) throw new Error("a new chant should be allowed after the gap");

const crowded = { at: now, submissionId: "old", hits: Array.from({ length: SUBMIT_HOUR_CAP }, () => now - 1000) };
if (allowSubmit(crowded, "fresh-send", now, SUBMIT_HOUR_CAP)) throw new Error("an hour of chants should pause new ones");

console.log("fan-chant pace tests: ok");
