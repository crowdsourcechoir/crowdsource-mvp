import { rm } from "fs/promises";
import path from "path";
import { hashFanChantPassword, passwordMatches } from "./access";
import { addChant, listPublicChants, moderateChant } from "./store";
import { gardenReport } from "./report";
import { readTeam, resolveGarden, saveCampaign, saveTeam } from "./teams";

const dir = path.join(process.cwd(), ".data", "fan-chant");

async function main() {
  await rm(dir, { recursive: true, force: true });
  const mariners = await saveTeam(
    { id: "Seattle Mariners", name: "Mariners", prompt: "Go Mariners", primaryColor: "navy" },
    hashFanChantPassword("msea")
  );
  if (mariners.id !== "seattle-mariners" || mariners.primaryColor !== "") {
    throw new Error("a team link should be a slug and a bad color should be dropped");
  }
  if (!(await passwordMatches("msea", mariners.id))) throw new Error("the team password should open that garden");
  if (await passwordMatches("msea", "fan-chant")) throw new Error("a team password should not open the generic garden");
  if (!(await passwordMatches("fan-chant", "fan-chant"))) throw new Error("the generic garden should keep the starter password");

  const demo = await readTeam("fan-chant");
  if (!demo || demo.prompt || demo.primaryColor || demo.stadiumImage !== "/fan-chant/stands.jpg") {
    throw new Error("the generic garden should keep the current look");
  }

  const chant = await addChant({
    deviceId: "fanphone01",
    fanName: "Ada",
    email: "ada@example.com",
    mimeType: "video/webm",
    consent: true,
    marketingConsent: false,
    label: "Go",
    submissionId: "marinersub01",
    teamId: mariners.id,
    bytes: Buffer.from("video-bytes"),
  });
  await moderateChant(chant.id, "approve");
  const home = await listPublicChants("fanphone02", "fan-chant");
  const away = await listPublicChants("fanphone02", mariners.id);
  if (home.some((item) => item.id === chant.id)) throw new Error("a Mariners chant should stay off the generic garden");
  if (!away.some((item) => item.id === chant.id)) throw new Error("a Mariners chant should play on the Mariners garden");

  const closed = await saveCampaign({
    teamId: mariners.id,
    name: "Last homestand",
    slug: "last-homestand",
    prompt: "One more time",
    active: true,
    startsAt: "2020-01-01T00:00:00.000Z",
    endsAt: "2020-01-02T00:00:00.000Z",
  });
  const garden = await resolveGarden(mariners.id, closed.slug);
  if (!garden?.garden.closed || garden.garden.prompt !== "One more time") {
    throw new Error("a finished campaign should keep its line and close recording");
  }
  const open = await resolveGarden(mariners.id, "");
  if (open?.garden.closed || open?.garden.prompt !== "Go Mariners") {
    throw new Error("the team garden should stay open when no campaign is selected");
  }

  const report = await gardenReport();
  const row = report.find((item) => item.teamId === mariners.id);
  if (!row || row.public !== 1 || !row.campaigns.some((item) => item.slug === "last-homestand")) {
    throw new Error("the report should count the Mariners chant and list its campaign");
  }

  console.log("fan-chant team tests: ok");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
