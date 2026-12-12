import { fanChantCaptureRates, fanChantShareFrom, fanChantTimingFrom, formatChantCount, noteForward, orderedChants, publicChants, toggleHeart, type FanChant } from "./logic";

function chant(id: string, createdAt: string, hearts: string[] = []): FanChant {
  return {
    id,
    createdAt,
    deviceId: "maker",
    label: id,
    mimeType: "video/webm",
    hearts,
    forwards: 0,
    consentText: "ok",
    consentAt: createdAt,
  };
}

const loved = toggleHeart(chant("a", "2026-01-01T00:00:00.000Z"), "phone-1");
if (!loved.hearts.includes("phone-1")) throw new Error("a heart should stick to the phone");
const cleared = toggleHeart(loved, "phone-1");
if (cleared.hearts.length !== 0) throw new Error("the same phone should be able to take the heart back");

const again = toggleHeart(toggleHeart(chant("a", "2026-01-01T00:00:00.000Z", ["phone-1"]), "phone-2"), "phone-1");
if (again.hearts.length !== 1 || again.hearts[0] !== "phone-2") {
  throw new Error("one phone, one heart");
}

const order = orderedChants([
  chant("new", "2026-02-02T00:00:00.000Z", ["p"]),
  chant("old", "2026-01-01T00:00:00.000Z", ["p"]),
  chant("loud", "2026-01-15T00:00:00.000Z", ["p", "q"]),
]);
if (order.map((item) => item.id).join(",") !== "loud,new,old") {
  throw new Error(`loved videos should lead, newer ties first, got ${order.map((item) => item.id).join(",")}`);
}

const shown = publicChants(order, "q");
if (!shown[0].leading || shown[0].id !== "loud") throw new Error("the most hearts should read as leading");
if (shown.filter((item) => item.leading).length !== 1) throw new Error("a tie for zero hearts is not a lead");
if (!shown[0].mine) throw new Error("the phone that hearted it should see its own heart");
if (shown.some((item) => "hearts" in item && Array.isArray((item as { hearts: unknown }).hearts) && typeof shown[0].hearts !== "number")) {
  throw new Error("the public list should show a count");
}

const timing = fanChantTimingFrom({ countdownSeconds: 99, recordSeconds: 0 });
if (timing.countdownSeconds !== 8 || timing.recordSeconds !== 3) {
  throw new Error(`timing should stay in range, got ${timing.countdownSeconds}/${timing.recordSeconds}`);
}
const defaults = fanChantTimingFrom(undefined);
if (defaults.countdownSeconds !== 3 || defaults.recordSeconds !== 10) {
  throw new Error("a missing timing should use the 3 second countdown and 10 second take");
}

const ten = fanChantCaptureRates(10);
if (ten.audioBitsPerSecond !== 128_000 || ten.videoBitsPerSecond !== 2_432_000) {
  throw new Error(`a 10 second take should stay clear and under the upload cap, got ${ten.videoBitsPerSecond}/${ten.audioBitsPerSecond}`);
}
const twenty = fanChantCaptureRates(20);
if (twenty.audioBitsPerSecond !== 128_000 || twenty.videoBitsPerSecond !== 1_152_000) {
  throw new Error(`a 20 second take should still fit, got ${twenty.videoBitsPerSecond}`);
}
const short = fanChantCaptureRates(3);
if (short.videoBitsPerSecond !== 2_500_000) {
  throw new Error(`a short take should use the quality cap, got ${short.videoBitsPerSecond}`);
}

if (formatChantCount(1438) !== "1,438" || formatChantCount(5) !== "5") {
  throw new Error("a rail count should read like 1,438");
}
const forwarded = noteForward(chant("a", "2026-01-01T00:00:00.000Z"));
if (forwarded.forwards !== 1) throw new Error("forwarding should count that video");
const shownForward = publicChants([forwarded], "phone-1");
if (shownForward[0].forwards !== 1) throw new Error("the public chant should show how many times it was forwarded");

if (fanChantShareFrom(undefined) !== "Watch this chant") throw new Error("a missing share line should use the starter sentence");
if (fanChantShareFrom("  Go   Hawks  ") !== "Go Hawks") throw new Error("a share line should collapse extra spaces");
if (fanChantShareFrom("   ") !== "Watch this chant") throw new Error("a blank share line should use the starter sentence");
if (fanChantShareFrom("x".repeat(200)).length !== 140) throw new Error("a share line should stay short");

console.log("fan-chant logic tests: ok");
