import { rm } from "fs/promises";
import path from "path";
import { addChant, heartChant, listPublicChants, readVideo } from "./store";

const dir = path.join(process.cwd(), ".data", "fan-chant");

async function main() {
await rm(dir, { recursive: true, force: true });

const bytes = Buffer.from("not-a-real-container-but-a-video-body");

let rejected = false;
try {
  await addChant({ deviceId: "fanphone01", label: "No", mimeType: "audio/webm", bytes, consent: true });
} catch {
  rejected = true;
}
if (!rejected) throw new Error("audio should not be stored");

rejected = false;
try {
  await addChant({ deviceId: "fanphone01", label: "No", mimeType: "video/webm", bytes, consent: false });
} catch {
  rejected = true;
}
if (!rejected) throw new Error("a video without agreement should not be stored");

const planted = await addChant({
  deviceId: "fanphone01",
  label: "  Section  12  ",
  mimeType: "video/webm",
  bytes,
  consent: true,
});
if (planted.label !== "Section 12") throw new Error(`label should collapse, got ${planted.label}`);
if (planted.hearts !== 0 || planted.leading) throw new Error("a new video should not be leading");

const listed = await listPublicChants("fanphone02");
if (listed.length !== 1 || listed[0].id !== planted.id) throw new Error("the video should stay in the garden");

const loved = await heartChant(planted.id, "fanphone02");
if (!loved?.mine || loved.hearts !== 1 || !loved.leading) throw new Error("one heart should lead");

const taken = await heartChant(planted.id, "fanphone02");
if (taken?.mine || taken?.hearts !== 0 || taken?.leading) throw new Error("the same phone should take the heart back");

const video = await readVideo(planted.id);
if (!video || video.mimeType !== "video/webm" || !video.bytes.equals(bytes)) {
  throw new Error("the saved file should be the video that was sent");
}

await rm(dir, { recursive: true, force: true });
console.log("fan-chant store tests: ok");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
