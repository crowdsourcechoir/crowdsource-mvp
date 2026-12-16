import { readFile, rm, writeFile } from "fs/promises";
import path from "path";
import { gardenHasPassword, hashFanChantPassword, passwordMatches } from "./access";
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

  const sox = await readTeam("boston-red-sox");
  if (!sox || sox.name !== "Boston Red Sox" || sox.primaryColor !== "#ff2b2b" || sox.secondaryColor !== "#001544") {
    throw new Error("the Red Sox garden should use their red and navy");
  }
  if (sox.logoImage !== "/brand/fan-chant/boston-red-sox.png" || sox.recordLabel !== "Chant for the Sox") {
    throw new Error("the Red Sox garden should show their logo and chant button");
  }
  if (sox.stadiumImage !== "/fan-chant/red-sox-stands.jpg" || sox.jumbotronImage !== "/fan-chant/red-sox-jumbotron.jpg" || sox.crowdImage !== "/fan-chant/red-sox-hands.png") {
    throw new Error("the Red Sox garden should be a ballpark in their colors");
  }
  await saveTeam({
    id: "boston-red-sox",
    stadiumImage: "/fan-chant/stands.jpg",
    jumbotronImage: "/fan-chant/jumbotron.jpg",
    crowdImage: "/fan-chant/hands.png",
    primaryColor: "#d53a36",
  });
  const upgraded = await readTeam("boston-red-sox");
  if (upgraded?.jumbotronImage !== "/fan-chant/red-sox-jumbotron.jpg" || upgraded.crowdImage !== "/fan-chant/red-sox-hands.png") {
    throw new Error("an older Red Sox garden should pick up the ballpark");
  }
  if (upgraded.primaryColor !== "#ff2b2b") throw new Error("the Red Sox button should be bright red");
  if (sox.passwordHash) throw new Error("the Red Sox garden should open on the video");
  if (await gardenHasPassword("boston-red-sox")) throw new Error("the Red Sox garden should not ask for a password");
  if (!(await gardenHasPassword("fan-chant"))) throw new Error("the generic demo should keep its password");
  if (await passwordMatches("redsox", "boston-red-sox")) throw new Error("the old demo password should not gate the Red Sox garden");
  const soxFile = path.join(dir, "teams", "boston-red-sox.json");
  const older = JSON.parse(await readFile(soxFile, "utf8")) as { keepsPassword?: boolean; passwordHash?: string };
  delete older.keepsPassword;
  older.passwordHash = hashFanChantPassword("oldgate");
  await writeFile(soxFile, JSON.stringify(older));
  if ((await readTeam("boston-red-sox"))?.passwordHash) throw new Error("a password already on the Red Sox garden should open it once");
  if (await gardenHasPassword("boston-red-sox")) throw new Error("the Red Sox garden should open after that password is cleared");
  await saveTeam({ id: "boston-red-sox" }, hashFanChantPassword("fenway1"));
  if (!(await gardenHasPassword("boston-red-sox"))) throw new Error("a saved password should protect that garden");
  if (!(await passwordMatches("fenway1", "boston-red-sox"))) throw new Error("a new Red Sox password should open that garden");
  if (await passwordMatches("redsox", "boston-red-sox")) throw new Error("the old Red Sox password should stop working");
  await saveTeam({
    id: "boston-red-sox",
    prompt: "Fenway",
    permissionText: "Sing against the Yankees.",
    consentText: "The Sox can use this chant.",
  });
  const savedSox = await readTeam("boston-red-sox");
  if (savedSox?.prompt !== "Fenway") throw new Error("a saved Red Sox look should stay");
  if (!savedSox.updatedAt) throw new Error("a saved line should remember when it was saved");
  await saveTeam({ id: "boston-red-sox", prompt: "Sing it loud" });
  const relined = await readTeam("boston-red-sox");
  if (relined?.prompt !== "Sing it loud") throw new Error("a new line above Record should replace the previous one");
  await saveTeam({ id: "boston-red-sox", prompt: "Let's go Red Sox" });
  const shortened = await readTeam("boston-red-sox");
  if (shortened?.prompt !== "Let's hear your chant. Chant it, sing it, or say it.") {
    throw new Error("the old Red Sox line should become the short invitation");
  }
  if (!relined.updatedAt || relined.updatedAt < savedSox.updatedAt) throw new Error("a new line should be newer than the previous save");
  if (savedSox?.permissionText !== "Sing against the Yankees.") throw new Error("the card prompt should save on that garden");
  if (savedSox?.consentText !== "The Sox can use this chant.") throw new Error("the checkbox text should save on that garden");
  if (!(await passwordMatches("fenway1", "boston-red-sox"))) throw new Error("saving the look should keep the new password");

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
