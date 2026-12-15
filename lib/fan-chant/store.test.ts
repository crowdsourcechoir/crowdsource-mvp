import { readdir, readFile, rm, writeFile, mkdir } from "fs/promises";
import path from "path";
import { addChant, claimHeart, forwardChant, heartChant, listPublicChants, listReview, moderateChant, readVideo, readWatch, setCreativeStatus } from "./store";

const dir = path.join(process.cwd(), ".data", "fan-chant");

const base = {
  deviceId: "fanphone01",
  fanName: "Ada",
  email: "ada@example.com",
  mimeType: "video/webm",
  consent: true,
  marketingConsent: false,
};

async function main() {
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  await writeFile(
    path.join(dir, "state.json"),
    JSON.stringify({
      passwordHash: null,
      chants: [
        {
          id: "legacychant1",
          createdAt: "2026-01-01T00:00:00.000Z",
          deviceId: "fanphone01",
          label: "Old",
          mimeType: "video/webm",
          hearts: [],
          forwards: 0,
          consentText: "ok",
          consentAt: "2026-01-01T00:00:00.000Z",
        },
      ],
    })
  );

  const legacy = await listPublicChants("fanphone02");
  if (legacy.length !== 1 || legacy[0].id !== "legacychant1") {
    throw new Error("an existing chant should stay on the garden");
  }
  const moved = JSON.parse(await readFile(path.join(dir, "state.json"), "utf8")) as { chants?: unknown };
  if (moved.chants) throw new Error("chants should leave the shared state file");

  await rm(dir, { recursive: true, force: true });

  const bytes = Buffer.from("not-a-real-container-but-a-video-body");

  let rejected = false;
  try {
    await addChant({ ...base, label: "No", bytes, consent: false, submissionId: "sub-no-consent" });
  } catch {
    rejected = true;
  }
  if (!rejected) throw new Error("a video without agreement should not be stored");

  rejected = false;
  try {
    await addChant({ ...base, label: "No", mimeType: "audio/webm", bytes, submissionId: "sub-audio" });
  } catch {
    rejected = true;
  }
  if (!rejected) throw new Error("audio should not be stored");

  const planted = await addChant({
    ...base,
    label: "  Section  12  ",
    bytes,
    submissionId: "sub-planted-1",
  });
  if (planted.label !== "Section 12") throw new Error(`label should collapse, got ${planted.label}`);
  if (planted.visibility !== "pending") throw new Error("a new chant should wait for review");
  if (planted.email !== "ada@example.com") throw new Error("the review record should keep the email");

  const again = await addChant({
    ...base,
    label: "Other",
    bytes: Buffer.from("second-body-should-not-replace"),
    submissionId: "sub-planted-1",
  });
  if (again.id !== planted.id) throw new Error("the same send should not create a second chant");

  const other = await addChant({
    ...base,
    fanName: "Bea",
    email: "bea@example.com",
    label: "Next",
    bytes: Buffer.from("the-other-take"),
    submissionId: "sub-planted-2",
  });
  if (other.id === planted.id) throw new Error("a different send should be its own chant");

  const review = await listReview();
  if (review.length !== 2) throw new Error(`both chants should be kept, got ${review.length}`);

  const hidden = await listPublicChants("fanphone02");
  if (hidden.length !== 0) throw new Error("a new chant should stay off the garden");
  const blocked = await readVideo(planted.id);
  if (blocked) throw new Error("a chant in review should not play for the garden");
  const ownerView = await readVideo(planted.id, { owner: true });
  if (!ownerView?.bytes?.equals(bytes)) throw new Error("review should still be able to play the original");

  const quiet = await heartChant(planted.id, "fanphone02");
  if (quiet) throw new Error("a heart should wait until the chant is on the garden");

  const approved = await moderateChant(planted.id, "approve");
  if (approved?.visibility !== "public") throw new Error("approve should put the chant on the garden");
  const listed = await listPublicChants("fanphone02");
  if (listed.length !== 1 || listed[0].id !== planted.id) throw new Error("only the approved chant should show");
  if ("email" in listed[0]) throw new Error("the garden should not receive the email");
  if (await readWatch(other.id, "fanphone02")) throw new Error("a chant in review should not open from a shared link");
  const opened = await readWatch(planted.id, "fanphone02");
  if (!opened || opened.chant.id !== planted.id) throw new Error("a shared link should open the approved chant");
  if ("email" in opened.chant) throw new Error("a shared link should not carry the email");
  if (await readWatch(planted.id, "fanphone02", "seattle-mariners")) throw new Error("a shared link should stay on its own team");

  const loved = await heartChant(planted.id, "fanphone02");
  if (!loved?.mine || loved.hearts !== 1) throw new Error("one heart should stick");
  const taken = await heartChant(planted.id, "fanphone02");
  if (taken?.mine || taken?.hearts !== 0) throw new Error("the same phone should take the heart back");

  const featured = await moderateChant(other.id, "approve");
  if (!featured) throw new Error("the second chant should approve");
  const front = await moderateChant(other.id, "feature");
  if (!front?.featured) throw new Error("a garden chant can be featured");
  await Promise.all([heartChant(other.id, "phone-bbbbbbb1"), heartChant(other.id, "phone-bbbbbbb2")]);
  const both = (await listPublicChants("phone-bbbbbbb1")).find((item) => item.id === other.id);
  if (!both?.mine || both.hearts !== 2) throw new Error("two phones should both keep a heart");
  const marks = await readdir(path.join(dir, "hearts", other.id));
  if (marks.length !== 2) throw new Error("each heart should be its own file");
  await Promise.all([forwardChant(other.id), forwardChant(other.id)]);
  const forwardFiles = (await readdir(path.join(dir, "forwards", other.id))).filter((name) => name.endsWith(".json"));
  if (forwardFiles.length < 2) throw new Error("two forwards should both be kept");
  if (!(await claimHeart("phone-pace0001", 5_000))) throw new Error("the first heart in a burst should count");
  if (await claimHeart("phone-pace0001", 5_200)) throw new Error("a phone should wait before another heart");
  const ordered = await listPublicChants("fanphone02");
  if (ordered[0]?.id !== other.id || !ordered[0].leading) throw new Error("a featured chant should lead the garden");

  const early = await moderateChant(planted.id, "feature");
  if (!early?.featured) throw new Error("an approved chant can be featured");
  await setCreativeStatus(planted.id, "in_production");
  const produced = (await listReview()).find((item) => item.id === planted.id);
  if (produced?.creativeStatus !== "in_production" || produced.visibility !== "public") {
    throw new Error("production status should change without hiding the chant");
  }

  const removed = await moderateChant(planted.id, "remove", "Not this one");
  if (removed?.visibility !== "removed" || removed.moderationReason !== "Not this one") {
    throw new Error("remove should take the chant off the garden and keep the reason");
  }
  const after = await listPublicChants("");
  if (after.some((item) => item.id === planted.id)) throw new Error("a removed chant should leave the garden");

  const restored = await moderateChant(planted.id, "restore");
  if (restored?.visibility !== "pending" || restored.featured) {
    throw new Error("restore should put the chant back in review, not on the garden");
  }

  const feedNames = (await readdir(path.join(dir, "feed", "fan-chant"))).filter((name) => name.endsWith(".json"));
  const feed = await Promise.all(
    feedNames.map(async (name) => JSON.parse(await readFile(path.join(dir, "feed", "fan-chant", name), "utf8")) as { email?: string })
  );
  if (!feed.length || feed.some((item) => item.email)) throw new Error("a public feed file should not store an email");

  const prepared = await import("./store");
  const firstHold = await prepared.prepareSubmission({
    ...base,
    label: "Hold",
    submissionId: "sub-prepare-1",
  });
  const secondHold = await prepared.prepareSubmission({
    ...base,
    label: "Hold again",
    submissionId: "sub-prepare-1",
  });
  if (firstHold.chantId !== secondHold.chantId || secondHold.upload) {
    throw new Error("preparing the same send should reuse the chant and skip a direct upload when storage is local");
  }
  let missingFile = false;
  try {
    await prepared.completeSubmission(firstHold.chantId);
  } catch {
    missingFile = true;
  }
  if (!missingFile) throw new Error("a chant should not be marked ready before the video arrives");
  const stillHidden = await listPublicChants("");
  if (stillHidden.some((item) => item.id === firstHold.chantId)) {
    throw new Error("a prepared chant should stay off the garden");
  }

  await rm(dir, { recursive: true, force: true });
  console.log("fan-chant store tests: ok");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
