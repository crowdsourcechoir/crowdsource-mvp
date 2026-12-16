import {
  chantMime,
  fanChantCaptureRates,
  fanChantShareFrom,
  fanChantTimingFrom,
  formatChantCount,
  noteForward,
  orderedChants,
  pageChants,
  publicChants,
  campaignIsOpen,
  hexColor,
  publicGarden,
  submissionFrom,
  teamSlug,
  toggleHeart,
  DEFAULT_TEAM_LOOK,
  type FanChant,
  type FanChantTeam,
} from "./logic";

function chant(id: string, createdAt: string, hearts: string[] = [], extra: Partial<FanChant> = {}): FanChant {
  return {
    id,
    createdAt,
    deviceId: "maker",
    label: id,
    fanName: "Ada",
    email: "ada@example.com",
    mimeType: "video/webm",
    hearts,
    forwards: 0,
    consentText: "ok",
    consentAt: createdAt,
    marketingConsent: false,
    visibility: "public",
    creativeStatus: "submitted",
    featured: false,
    moderationReason: "",
    submissionId: "",
    storagePath: "",
    ready: true,
    teamId: "fan-chant",
    campaignId: "",
    ...extra,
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
  chant("new", "2026-02-02T00:00:00.000Z"),
  chant("old", "2026-01-01T00:00:00.000Z"),
  chant("front", "2026-01-15T00:00:00.000Z", ["p", "q"], { featured: true }),
]);
if (order.map((item) => item.id).join(",") !== "front,new,old") {
  throw new Error(`featured chants should lead, then newer, got ${order.map((item) => item.id).join(",")}`);
}

const pending = chant("hidden", "2026-03-03T00:00:00.000Z", [], { visibility: "pending" });
const shown = publicChants([pending, ...order], "q");
if (shown.some((item) => item.id === "hidden")) throw new Error("a chant in review should stay off the garden");
if (!shown[0].leading || shown[0].id !== "front") throw new Error("the featured chant should lead the garden");
if (shown.filter((item) => item.leading).length !== 1) throw new Error("only the front featured chant leads");
if (!shown[0].mine) throw new Error("the phone that hearted it should see its own heart");
if ("email" in shown[0]) throw new Error("the public list should not carry an email");

const timing = fanChantTimingFrom({ countdownSeconds: 99, recordSeconds: 99 });
if (timing.countdownSeconds !== 8 || timing.recordSeconds !== 30) {
  throw new Error(`timing should stay in range, got ${timing.countdownSeconds}/${timing.recordSeconds}`);
}
const defaults = fanChantTimingFrom(undefined);
if (defaults.countdownSeconds !== 3 || defaults.recordSeconds !== 30) {
  throw new Error("a missing timing should use the 3 second countdown and 30 second take");
}
const floor = fanChantTimingFrom({ recordSeconds: 0 });
if (floor.recordSeconds !== 3) throw new Error("a take should be at least 3 seconds");

const ten = fanChantCaptureRates(10);
const thirty = fanChantCaptureRates(30);
if (ten.videoBitsPerSecond !== 5_000_000 || thirty.videoBitsPerSecond !== 5_000_000 || ten.audioBitsPerSecond !== 128_000) {
  throw new Error("a take should keep a steady picture instead of shrinking to fit a form post");
}

if (chantMime("video/quicktime", "clip.mov") !== "video/quicktime") throw new Error("an iPhone video should be accepted");
if (chantMime("", "clip.mp4") !== "video/mp4") throw new Error("an mp4 named file should be accepted");
if (chantMime("image/jpeg", "photo.jpg") !== null) throw new Error("a photo should be refused");

const missing = submissionFrom({ deviceId: "fanphone01", fanName: "Ada", email: "nope", mimeType: "video/webm", consent: true, submissionId: "submission01" });
if (missing.ok) throw new Error("a broken email should be refused");
const fields = submissionFrom({
  deviceId: "fanphone01",
  fanName: "  Ada  ",
  email: "Ada@Example.com",
  label: "  Go  ",
  mimeType: "video/mp4",
  consent: "yes",
  marketingConsent: "yes",
  submissionId: "submission01",
});
if (!fields.ok || fields.value.email !== "ada@example.com" || fields.value.fanName !== "Ada" || !fields.value.marketingConsent) {
  throw new Error("a submission should keep the name, the private email, and the mail choice");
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

if (teamSlug("  Seattle Mariners! ") !== "seattle-mariners") throw new Error("a team link should be a short slug");
if (hexColor("#0C2340") !== "#0c2340" || hexColor("blue") !== "") throw new Error("a team color should be a hex code");
if (campaignIsOpen({ active: false, startsAt: "", endsAt: "" })) throw new Error("a paused campaign should be closed");
if (campaignIsOpen({ active: true, startsAt: "2099-01-01T00:00:00.000Z", endsAt: "" })) {
  throw new Error("a campaign that has not started should be closed");
}
const look: FanChantTeam = {
  id: "mariners",
  ...DEFAULT_TEAM_LOOK,
  prompt: "Go Mariners",
  primaryColor: "#0c2340",
  shareText: "Watch this chant",
  passwordHash: null,
  timing: { countdownSeconds: 3, recordSeconds: 30 },
};
const shownGarden = publicGarden(look, null);
if (shownGarden.prompt !== "Go Mariners" || shownGarden.closed) throw new Error("an open garden should show the team prompt");
if (!shownGarden.permissionText.includes("against the xxx")) throw new Error("a garden should show the card prompt");
if (!shownGarden.consentText.includes("Contributions may be incorporated")) throw new Error("a garden should show the checkbox text");
if (shownGarden.confirmationTitle !== "You're in!") throw new Error("the confirmation should keep the first line");

const many = Array.from({ length: 20 }, (_, index) =>
  chant(`c${String(index).padStart(2, "0")}`, new Date(Date.UTC(2026, 0, index + 1)).toISOString())
);
const firstPage = pageChants(many, "");
if (firstPage.length !== 12 || firstPage[0].id !== "c19") throw new Error("a garden should open on a short page of the newest chants");
const middle = pageChants(many, "c05");
if (!middle.some((item) => item.id === "c05") || middle.length !== 12) {
  throw new Error("the page should stay on the chant a fan is watching");
}

console.log("fan-chant logic tests: ok");
