import assert from "node:assert/strict";
import { slides as sobecaSlides } from "@/app/sobeca-song-garden/content";
import { conferenceBellevueSlides } from "./conference-bellevue";
import { gatherSlides } from "./gather";
import { initialMeetingSlides } from "./initial-meeting";
import { nafsaLaSlides } from "./nafsa-la";
import { humanTechWeekSlides } from "./human-tech-week";
import { nafsaSlides } from "./nafsa";
import { yearInReviewSlides } from "./year-in-review";
import {
  acceptSlides,
  addCustomPitchLogo,
  applyPassword,
  applyPitchPatch,
  CONFERENCE_BELLEVUE_ID,
  createCustomPitch,
  duplicatePitch,
  findLoadedPitch,
  GATHER_PITCH_ID,
  INITIAL_MEETING_ID,
  HUMAN_TECH_WEEK_ID,
  NAFSA_ID,
  NAFSA_LA_ID,
  FAN_CHANT_ID,
  YEAR_IN_REVIEW_ID,
  WRAPPED_2026_ID,
  listLoadedPitches,
  listMasterPitchLogos,
  mergeSlides,
  normalizeWebPitches,
  pitchTitle,
  seedSlides,
  hrefForPitch,
  parsePitchUrl,
  slugify,
  SOBECA_PITCH_ID,
  toAdmin,
  uniqueSlug,
  type WebPitchesState,
} from "./model";
import {
  DEFAULT_PITCH_LOGO_ID,
  FAN_CHANT_RETRO_WHITE_ID,
  FENWAY_PITCH_ID,
  FENWAY_PITCH_SLUG,
} from "./logo-library";

const sobeca = { slides: sobecaSlides, passwordHash: null as string | null };
const empty: WebPitchesState = { overrides: {}, custom: [] };

assert.equal(slugify("Initial Meeting Deck"), "initial-meeting-deck");
assert.equal(uniqueSlug("initial-meeting", new Set(["initial-meeting"])), "initial-meeting-2");

const seeded = seedSlides("Harbor pitch", "Invite the room to sing the mission.");
assert.equal(seeded[0]?.blocks[0]?.type, "title");
assert.equal(pitchTitle(seeded, "fallback"), "Harbor pitch");
assert.ok(seeded.some((slide) => slide.blocks.some((block) => "text" in block && block.text.includes("Invite the room"))));

const created = createCustomPitch(empty, { name: "Harbor pitch", prompt: "Invite the room to sing the mission.", live: true, passwordHash: null }, { id: "pitch_abcd", now: "2026-11-05T00:00:00.000Z" });
assert.ok(!("error" in created));
if ("error" in created) throw new Error("create failed");
assert.equal(created.pitch.slug, "harbor-pitch");
assert.equal(created.pitch.live, true);
assert.equal(created.pitch.passwordHash, null);
assert.equal(created.pitch.organizationId, null);

const orgId = "11111111-1111-4111-8111-111111111111";
const linked = createCustomPitch(
  empty,
  { name: "Harbor pitch", prompt: "Invite the room to sing the mission.", live: false, passwordHash: null, organizationId: orgId.toUpperCase() },
  { id: "pitch_org1", now: "2026-11-05T00:00:00.000Z" }
);
assert.ok(!("error" in linked));
if ("error" in linked) throw new Error("org create failed");
assert.equal(linked.pitch.organizationId, orgId);
const badOrg = createCustomPitch(
  empty,
  { name: "Harbor pitch", prompt: "Invite the room to sing the mission.", live: true, passwordHash: null, organizationId: "not-an-org" },
  { id: "pitch_org2", now: "2026-11-05T00:00:00.000Z" }
);
assert.equal("error" in badOrg && badOrg.error, "Choose an organization from search.");
const kept = normalizeWebPitches({ custom: [linked.pitch, { ...linked.pitch, id: "pitch_org3", slug: "other", organizationId: "nope" }] });
assert.equal(kept.custom.find((pitch) => pitch.id === "pitch_org1")?.organizationId, orgId);
assert.equal(kept.custom.find((pitch) => pitch.id === "pitch_org3")?.organizationId, null);

const missingPrompt = createCustomPitch(empty, { name: "Harbor", prompt: "  ", live: true, passwordHash: null }, { id: "pitch_abcd", now: "2026-11-05T00:00:00.000Z" });
assert.equal("error" in missingPrompt && missingPrompt.error, "Prompt is required.");

const reserved = createCustomPitch(empty, { name: "Initial Meeting", prompt: "A second meeting deck.", live: false, passwordHash: "salt:hash" }, { id: "pitch_zzzz", now: "2026-11-05T00:00:00.000Z" });
assert.ok(!("error" in reserved));
if ("error" in reserved) throw new Error("reserved create failed");
assert.equal(reserved.pitch.slug, "initial-meeting-2");
assert.equal(reserved.pitch.passwordHash, "salt:hash");

const listed = listLoadedPitches(empty, sobeca);
assert.deepEqual(listed.map((pitch) => pitch.id), [
  WRAPPED_2026_ID,
  HUMAN_TECH_WEEK_ID,
  YEAR_IN_REVIEW_ID,
  FAN_CHANT_ID,
  GATHER_PITCH_ID,
  NAFSA_LA_ID,
  NAFSA_ID,
  CONFERENCE_BELLEVUE_ID,
  "visit-bellevue",
  "strategy",
  INITIAL_MEETING_ID,
  SOBECA_PITCH_ID,
]);
const wrappedPitch = listed.find((pitch) => pitch.id === WRAPPED_2026_ID);
assert.equal(wrappedPitch?.href, "/pitch/2026-wrapped");
assert.equal(wrappedPitch?.name, "2026 Wrapped");
assert.equal(wrappedPitch?.live, true);
assert.equal(wrappedPitch?.slides.length, 15);
assert.equal(wrappedPitch?.slides[1]?.blocks.some((block) => block.type === "video" && block.src === ""), true);
assert.equal(wrappedPitch?.slides[2]?.blocks.some((block) => block.type === "video" && block.src === ""), true);
assert.equal(wrappedPitch?.slides[10]?.blocks.some((block) => block.type === "video" && block.src === ""), true);
const yearPitch = listed.find((pitch) => pitch.id === YEAR_IN_REVIEW_ID);
assert.equal(yearPitch?.href, "/pitch/year-in-review");
assert.equal(yearPitch?.live, false);
assert.equal(yearPitch?.slides.length, yearInReviewSlides.length);
assert.equal(yearPitch?.title, "Escape the Aquarium. Return to the Ocean.");
const yearLive = applyPitchPatch(empty, yearPitch!, { live: true }, "2026-12-13T19:00:00.000Z");
assert.ok(!("error" in yearLive));
if ("error" in yearLive) throw new Error("year live failed");
assert.equal(findLoadedPitch(yearLive.state, YEAR_IN_REVIEW_ID, sobeca)?.live, true);
const fanChantPitch = listed.find((pitch) => pitch.id === FAN_CHANT_ID);
assert.equal(fanChantPitch?.href, "/fan-chant");
assert.equal(fanChantPitch?.category, "sports");
assert.equal(fanChantPitch?.workstream, "partnership");
assert.equal(fanChantPitch?.logo, FAN_CHANT_RETRO_WHITE_ID);
assert.equal(fanChantPitch?.slides[0] && "text" in fanChantPitch.slides[0].blocks[1] ? fanChantPitch.slides[0].blocks[1].text : "", "Fan Chant");
assert.equal(fanChantPitch?.slides.at(-1)?.id, "close");
const visit = listed.find((pitch) => pitch.id === "visit-bellevue");
const conferencePitch = listed.find((pitch) => pitch.id === CONFERENCE_BELLEVUE_ID);
const strategyPitch = listed.find((pitch) => pitch.id === "strategy");
const meetingRow = listed.find((pitch) => pitch.id === INITIAL_MEETING_ID);
assert.equal(visit?.name, "Visit Bellevue");
assert.equal(visit?.href, "/pitch/visit-bellevue");
assert.equal(visit?.category, null);
assert.equal(conferencePitch?.name, "Conference Pitch: Bellevue");
assert.equal(conferencePitch?.href, "/pitch/conference-pitch-bellevue");
assert.equal(conferencePitch?.live, true);
assert.equal(conferencePitch?.slides.length, conferenceBellevueSlides.length);
assert.equal(
  conferencePitch?.slides[0]?.blocks[0] && "text" in conferencePitch.slides[0].blocks[0]
    ? conferencePitch.slides[0].blocks[0].text
    : "",
  "Make your next conference undeniable."
);
assert.equal(
  conferencePitch?.slides.at(-1)?.blocks.at(-1) && "text" in (conferencePitch.slides.at(-1)?.blocks.at(-1) ?? {})
    ? (conferencePitch.slides.at(-1)?.blocks.at(-1) as { text: string }).text
    : "",
  "Introduced by Visit Bellevue"
);
const nafsaPitch = listed.find((pitch) => pitch.id === NAFSA_ID);
assert.equal(nafsaPitch?.name, "NAFSA Pitch");
assert.equal(nafsaPitch?.href, "/pitch/nafsa-anthem");
assert.equal(nafsaPitch?.live, true);
assert.equal(nafsaPitch?.slides.length, nafsaSlides.length);
assert.equal(
  nafsaPitch?.slides[0]?.blocks[0] && "text" in nafsaPitch.slides[0].blocks[0]
    ? nafsaPitch.slides[0].blocks[0].text
    : "",
  "Make Future Ready Together undeniable."
);
assert.equal(
  nafsaPitch?.slides.at(-1)?.blocks.at(-1) && "text" in (nafsaPitch.slides.at(-1)?.blocks.at(-1) ?? {})
    ? (nafsaPitch.slides.at(-1)?.blocks.at(-1) as { text: string }).text
    : "",
  "sing@crowdsourcechoir.com"
);
const humanTechPitch = listed.find((pitch) => pitch.id === HUMAN_TECH_WEEK_ID);
assert.equal(humanTechPitch?.name, "Human+Tech Week Pitch");
assert.equal(humanTechPitch?.href, "/pitch/human-tech-week");
assert.equal(humanTechPitch?.category, "conferences");
assert.equal(humanTechPitch?.workstream, "premium");
assert.equal(humanTechPitch?.slides.length, humanTechWeekSlides.length);
assert.equal(
  humanTechPitch?.slides[0]?.blocks[0] && "text" in humanTechPitch.slides[0].blocks[0]
    ? humanTechPitch.slides[0].blocks[0].text
    : "",
  "Human+Tech Week 2027 × Crowdsource Choir"
);
assert.equal(
  humanTechPitch?.slides[0]?.blocks[1] && "text" in humanTechPitch.slides[0].blocks[1]
    ? humanTechPitch.slides[0].blocks[1].text
    : "",
  "Make human flourishing undeniable."
);
const priorNafsa: WebPitchesState = {
  overrides: {},
  custom: [
    {
      id: "pitch_nafsa",
      slug: "nafsa-anthem",
      name: "NAFSA Pitch",
      prompt: "The earlier initial-meeting copy.",
      live: true,
      passwordHash: "salt:hash",
      organizationId: orgId,
      category: "conferences",
      workstream: "premium",
      slides: initialMeetingSlides,
      createdAt: "2026-11-10T00:00:00.000Z",
      updatedAt: "2026-11-12T00:00:00.000Z",
    },
  ],
};
const replaced = findLoadedPitch(priorNafsa, "nafsa-anthem", sobeca);
assert.equal(replaced?.id, NAFSA_ID);
assert.equal(replaced?.builtin, true);
assert.equal(
  replaced?.slides[0]?.blocks[0] && "text" in replaced.slides[0].blocks[0] ? replaced.slides[0].blocks[0].text : "",
  "Make Future Ready Together undeniable."
);
assert.equal(replaced?.organizationId, orgId);
assert.equal(replaced?.category, "conferences");
assert.equal(replaced?.workstream, "premium");
assert.equal(replaced?.passwordHash, "salt:hash");
assert.equal(
  listLoadedPitches(priorNafsa, sobeca).some((pitch) => pitch.id === "pitch_nafsa"),
  false
);
const clearedNafsaOrg = applyPitchPatch(priorNafsa, replaced!, { organizationId: null }, "2026-11-13T03:00:00.000Z");
assert.ok(!("error" in clearedNafsaOrg));
if ("error" in clearedNafsaOrg) throw new Error("nafsa org clear failed");
assert.equal(findLoadedPitch(clearedNafsaOrg.state, NAFSA_ID, sobeca)?.organizationId, null);
assert.equal(strategyPitch?.name, "Strategy");
assert.equal(strategyPitch?.href, "/pitch/strategy");
assert.equal(
  strategyPitch?.slides[0] && "text" in strategyPitch.slides[0].blocks[1] ? strategyPitch.slides[0].blocks[1].text : "",
  "Strategy"
);
assert.equal(meetingRow?.name, "Initial Meeting Deck");
assert.equal(meetingRow?.live, true);
assert.equal(meetingRow?.href, "/pitch/initial-meeting");
assert.equal(meetingRow?.organizationId, null);
const assigned = applyPitchPatch(empty, meetingRow!, { organizationId: orgId }, "2026-11-05T03:00:00.000Z");
assert.ok(!("error" in assigned));
if ("error" in assigned) throw new Error("assign failed");
assert.equal(findLoadedPitch(assigned.state, INITIAL_MEETING_ID, sobeca)?.organizationId, orgId);
const cleared = applyPitchPatch(assigned.state, assigned.pitch, { organizationId: null }, "2026-11-05T04:00:00.000Z");
assert.ok(!("error" in cleared));
if ("error" in cleared) throw new Error("clear failed");
assert.equal(findLoadedPitch(cleared.state, INITIAL_MEETING_ID, sobeca)?.organizationId, null);
assert.equal(meetingRow?.slides.length, initialMeetingSlides.length);
assert.equal(toAdmin(meetingRow!).protected, false);
assert.equal("passwordHash" in toAdmin(meetingRow!), false);
assert.equal(findLoadedPitch(assigned.state, INITIAL_MEETING_ID, sobeca)?.updatedAt, "2026-11-05T03:00:00.000Z");
const afterAssign = listLoadedPitches(assigned.state, sobeca).map((pitch) => pitch.id);
assert.ok(afterAssign.indexOf(INITIAL_MEETING_ID) < afterAssign.indexOf("strategy"));
assert.equal(afterAssign[0], WRAPPED_2026_ID);

const filed = applyPitchPatch(
  empty,
  conferencePitch!,
  { category: "  Conference  ", workstream: "Premium 55%" },
  "2026-11-13T00:00:00.000Z"
);
assert.ok(!("error" in filed));
if ("error" in filed) throw new Error("category failed");
assert.equal(filed.pitch.category, "conferences");
assert.equal(filed.pitch.workstream, "premium");
assert.equal(findLoadedPitch(filed.state, CONFERENCE_BELLEVUE_ID, sobeca)?.category, "conferences");
assert.equal(findLoadedPitch(filed.state, CONFERENCE_BELLEVUE_ID, sobeca)?.workstream, "premium");
const clearedCategory = applyPitchPatch(
  filed.state,
  filed.pitch,
  { category: "   ", workstream: "" },
  "2026-11-13T01:00:00.000Z"
);
assert.ok(!("error" in clearedCategory));
if ("error" in clearedCategory) throw new Error("clear category failed");
assert.equal(clearedCategory.pitch.category, null);
assert.equal(clearedCategory.pitch.workstream, null);
const copiedCategory = duplicatePitch(filed.state, filed.pitch, { id: "pitch_cat1", now: "2026-11-13T02:00:00.000Z" });
assert.ok(!("error" in copiedCategory));
if ("error" in copiedCategory) throw new Error("category copy failed");
assert.equal(copiedCategory.pitch.category, "conferences");
assert.equal(copiedCategory.pitch.workstream, "premium");
const copiedOrder = listLoadedPitches(copiedCategory.state, sobeca).map((pitch) => pitch.id);
assert.ok(copiedOrder.indexOf("pitch_cat1") < copiedOrder.indexOf(CONFERENCE_BELLEVUE_ID));

const hidden = listLoadedPitches(
  { overrides: { [INITIAL_MEETING_ID]: { live: false, passwordHash: "salt:hash", prompt: "Keep this private." } }, custom: [] },
  { slides: sobecaSlides, passwordHash: "sobeca:hash" }
);
const hiddenMeeting = hidden.find((pitch) => pitch.id === INITIAL_MEETING_ID);
const hiddenSobeca = hidden.find((pitch) => pitch.id === SOBECA_PITCH_ID);
assert.equal(hiddenMeeting?.live, false);
assert.equal(hiddenMeeting?.passwordHash, "salt:hash");
assert.equal(hiddenMeeting?.prompt, "Keep this private.");
assert.equal(hiddenSobeca?.passwordHash, "sobeca:hash");
assert.equal(toAdmin(hiddenSobeca!).protected, true);

const meeting = findLoadedPitch(empty, INITIAL_MEETING_ID, sobeca);
assert.ok(meeting);
if (!meeting) throw new Error("missing meeting");
const edited = mergeSlides(meeting.slides, [{ id: "title", blocks: [{ type: "title", text: "Changed headline" }] }]);
assert.equal(edited[0]?.blocks[0] && "text" in edited[0].blocks[0] ? edited[0].blocks[0].text : "", "Changed headline");
assert.equal(edited[0]?.image, initialMeetingSlides[0]?.image);
const styled = mergeSlides(meeting.slides, [{ id: "audience", blocks: [{ type: "title", text: "Bigger headline" }] }]);
const audience = styled.find((slide) => slide.id === "audience");
assert.equal(audience?.blocks[0]?.type, "title");
assert.equal(audience?.blocks[0] && "text" in audience.blocks[0] ? audience.blocks[0].text : "", "Bigger headline");
const pointed = mergeSlides(meeting.slides, [
  { id: "audience", blocks: [{}, { type: "heading2", text: "The room writes the song." }] },
]);
const pointedAudience = pointed.find((slide) => slide.id === "audience");
assert.equal(pointedAudience?.blocks[1]?.type, "heading2");
const mono = mergeSlides(meeting.slides, [
  { id: "audience", blocks: [{}, { type: "heading3", text: "Stories. **Hopes.**", bold: true }] },
]);
const monoAudience = mono.find((slide) => slide.id === "audience");
assert.equal(monoAudience?.blocks[1]?.type, "heading3");
assert.equal(monoAudience?.blocks[1] && "bold" in monoAudience.blocks[1] ? monoAudience.blocks[1].bold : false, true);
assert.equal(
  pointedAudience?.blocks[1] && "text" in pointedAudience.blocks[1] ? pointedAudience.blocks[1].text : "",
  "The room writes the song."
);

const ruled = acceptSlides([
  {
    id: "title",
    image: "/pitch/library/conductor.jpg",
    imageAlt: "A choir on stage",
    blocks: [
      { type: "paragraph", text: "Lead an accessible experience.", rule: true, bold: true },
      { type: "paragraph", text: "No mark." },
      { type: "heading", text: "Still a heading", rule: true },
    ],
  },
]);
const ruledParagraph = ruled?.[0]?.blocks[0];
assert.equal(ruledParagraph?.type, "paragraph");
assert.equal(ruledParagraph && "rule" in ruledParagraph ? ruledParagraph.rule : false, true);
assert.equal(ruledParagraph && "bold" in ruledParagraph ? ruledParagraph.bold : false, true);
assert.equal(ruled?.[0]?.blocks[1] && "rule" in ruled[0].blocks[1] ? ruled[0].blocks[1].rule : undefined, undefined);
assert.equal("rule" in (ruled?.[0]?.blocks[2] ?? {}), false);
const ruledMerge = mergeSlides(meeting.slides, [
  { id: "audience", blocks: [{}, { type: "paragraph", text: "Lead an accessible experience.", rule: true }] },
]);
const ruledAudience = ruledMerge.find((slide) => slide.id === "audience")?.blocks[1];
assert.equal(ruledAudience?.type, "paragraph");
assert.equal(ruledAudience && "rule" in ruledAudience ? ruledAudience.rule : false, true);

const indented = acceptSlides([
  {
    id: "title",
    image: "/pitch/library/conductor.jpg",
    imageAlt: "A choir on stage",
    blocks: [
      { type: "heading2", text: "Price", indent: false },
      { type: "paragraph", text: "Stay out.", indent: false },
      { type: "paragraph", text: "Stay in.", indent: true },
      { type: "heading", text: "No indent here" },
    ],
  },
]);
const price = indented?.[0]?.blocks[0];
const stayedOut = indented?.[0]?.blocks[1];
const stayedIn = indented?.[0]?.blocks[2];
const mainHeading = indented?.[0]?.blocks[3];
assert.equal(price?.type, "heading2");
assert.equal(price && "indent" in price ? price.indent : undefined, false);
assert.equal(stayedOut && "indent" in stayedOut ? stayedOut.indent : undefined, false);
assert.equal(stayedIn && "indent" in stayedIn ? stayedIn.indent : undefined, true);
assert.equal(mainHeading && "indent" in mainHeading ? mainHeading.indent : undefined, undefined);
const indentMerge = mergeSlides(meeting.slides, [
  { id: "audience", blocks: [{}, { type: "paragraph", text: "Lead an accessible experience.", indent: false }] },
]);
const indentAudience = indentMerge.find((slide) => slide.id === "audience")?.blocks[1];
assert.equal(indentAudience && "indent" in indentAudience ? indentAudience.indent : undefined, false);

const patched = applyPitchPatch(empty, meeting, { slides: edited, prompt: "A tighter brief." }, "2026-11-05T01:00:00.000Z");
assert.ok(!("error" in patched));
if ("error" in patched) throw new Error("patch failed");
assert.equal(patched.pitch.prompt, "A tighter brief.");
const again = findLoadedPitch(patched.state, INITIAL_MEETING_ID, sobeca);
assert.equal(again?.slides[0]?.blocks[0] && "text" in again.slides[0].blocks[0] ? again.slides[0].blocks[0].text : "", "Changed headline");

const reset = applyPitchPatch(patched.state, patched.pitch, { reset: true }, "2026-11-05T02:00:00.000Z");
assert.ok(!("error" in reset));
if ("error" in reset) throw new Error("reset failed");
assert.equal(reset.state.overrides[INITIAL_MEETING_ID]?.slides, null);
assert.equal(findLoadedPitch(reset.state, INITIAL_MEETING_ID, sobeca)?.slides[0]?.blocks[0] && "text" in (findLoadedPitch(reset.state, INITIAL_MEETING_ID, sobeca)?.slides[0]?.blocks[0] ?? {}) ? (findLoadedPitch(reset.state, INITIAL_MEETING_ID, sobeca)?.slides[0]?.blocks[0] as { text: string }).text : "", "Make the moment undeniable.");

const copy = duplicatePitch(reset.state, meeting, { id: "pitch_copy1", now: "2026-11-05T03:00:00.000Z" });
assert.ok(!("error" in copy));
if ("error" in copy) throw new Error("duplicate failed");
assert.equal(copy.pitch.name, "Copy of Initial Meeting Deck");
assert.equal(copy.pitch.passwordHash, meeting.passwordHash);
assert.equal(copy.pitch.slides.length, meeting.slides.length);
assert.notEqual(copy.pitch.slides, meeting.slides);
const locked = applyPassword(copy.state, { ...findLoadedPitch(copy.state, copy.pitch.id, sobeca)!, passwordHash: null }, "next:hash");
assert.equal(findLoadedPitch(locked.state, copy.pitch.id, sobeca)?.passwordHash, "next:hash");

const copied = findLoadedPitch(copy.state, copy.pitch.id, sobeca);
assert.ok(copied);
if (!copied) throw new Error("missing copy");
const withLine = copied.slides.map((slide) => {
  if (slide.id !== "with-you") return slide;
  return {
    ...slide,
    blocks: slide.blocks.map((block) =>
      block.type === "list" ? { ...block, items: [...block.items, "One more step."] } : block
    ),
  };
});
const listSaved = applyPitchPatch(copy.state, copied, { slides: withLine }, "2026-11-05T04:00:00.000Z");
if ("error" in listSaved) throw new Error(listSaved.error);
const listLoaded = findLoadedPitch(listSaved.state, copied.id, sobeca);
const savedList = listLoaded?.slides.find((slide) => slide.id === "with-you")?.blocks.find((block) => block.type === "list");
assert.equal(savedList && savedList.type === "list" ? savedList.items.at(-1) : "", "One more step.");

const customLoaded = findLoadedPitch(created.state, created.pitch.id, sobeca);
assert.ok(customLoaded);
if (!customLoaded) throw new Error("missing custom");
const extended = customLoaded.slides.map((slide, index) =>
  index === 0 ? { ...slide, blocks: [...slide.blocks, { type: "paragraph" as const, text: "Added in the editor." }] } : slide
);
extended.push({
  id: "encore",
  image: customLoaded.slides[0]!.image,
  imageAlt: customLoaded.slides[0]!.imageAlt,
  blocks: [{ type: "heading", text: "Encore" }],
});
const customSaved = applyPitchPatch(created.state, customLoaded, { slides: extended }, "2026-11-05T05:00:00.000Z");
if ("error" in customSaved) throw new Error(customSaved.error);
const customAgain = findLoadedPitch(customSaved.state, customLoaded.id, sobeca);
assert.equal(customAgain?.slides.length, customLoaded.slides.length + 1);
assert.equal(customAgain?.slides.at(-1)?.id, "encore");
const added = customAgain?.slides[0]?.blocks.at(-1);
assert.equal(added && "text" in added ? added.text : "", "Added in the editor.");
const customTrimmed = applyPitchPatch(
  customSaved.state,
  customAgain!,
  {
    slides: customAgain!.slides.slice(0, -1).map((slide, index) =>
      index === 0 ? { ...slide, blocks: slide.blocks.slice(0, -1) } : slide
    ),
  },
  "2026-11-05T06:00:00.000Z"
);
if ("error" in customTrimmed) throw new Error(customTrimmed.error);
const customFinal = findLoadedPitch(customTrimmed.state, customLoaded.id, sobeca);
assert.equal(customFinal?.slides.length, customLoaded.slides.length);
assert.equal(customFinal?.slides[0]?.blocks.length, customLoaded.slides[0]?.blocks.length);

const emptyDeck = applyPitchPatch(customTrimmed.state, customFinal!, { slides: [] }, "2026-11-05T06:30:00.000Z");
assert.equal("error" in emptyDeck && emptyDeck.error, "A pitch needs at least one slide.");
const duplicateIds = applyPitchPatch(
  customTrimmed.state,
  customFinal!,
  { slides: [customFinal!.slides[0], customFinal!.slides[0]] },
  "2026-11-05T06:40:00.000Z"
);
assert.equal("error" in duplicateIds, true);

const meetingNow = findLoadedPitch(empty, INITIAL_MEETING_ID, sobeca);
assert.ok(meetingNow);
if (!meetingNow) throw new Error("missing meeting");
const withEncore = applyPitchPatch(
  empty,
  meetingNow,
  {
    slides: [
      ...meetingNow.slides,
      {
        id: "encore",
        image: meetingNow.slides[0]!.image,
        imageAlt: meetingNow.slides[0]!.imageAlt,
        blocks: [{ type: "heading", text: "Encore" }],
      },
    ],
  },
  "2026-11-05T07:00:00.000Z"
);
if ("error" in withEncore) throw new Error(withEncore.error);
assert.equal(findLoadedPitch(withEncore.state, INITIAL_MEETING_ID, sobeca)?.slides.at(-1)?.id, "encore");
const meetingReset = applyPitchPatch(withEncore.state, withEncore.pitch, { reset: true }, "2026-11-05T08:00:00.000Z");
assert.ok(!("error" in meetingReset));
if ("error" in meetingReset) throw new Error("meeting reset failed");
assert.equal(meetingReset.state.overrides[INITIAL_MEETING_ID]?.slides, null);
assert.equal(findLoadedPitch(meetingReset.state, INITIAL_MEETING_ID, sobeca)?.slides.length, initialMeetingSlides.length);

const conference = findLoadedPitch(empty, CONFERENCE_BELLEVUE_ID, sobeca);
assert.ok(conference);
if (!conference) throw new Error("missing conference pitch");
const conferenceEdited = applyPitchPatch(
  empty,
  conference,
  { slides: conference.slides.slice(0, 1), prompt: "A shorter conference brief." },
  "2026-11-05T09:00:00.000Z"
);
assert.ok(!("error" in conferenceEdited));
if ("error" in conferenceEdited) throw new Error("conference edit failed");
assert.equal(findLoadedPitch(conferenceEdited.state, CONFERENCE_BELLEVUE_ID, sobeca)?.slides.length, 1);
const conferenceReset = applyPitchPatch(conferenceEdited.state, conferenceEdited.pitch, { reset: true }, "2026-11-05T10:00:00.000Z");
assert.ok(!("error" in conferenceReset));
if ("error" in conferenceReset) throw new Error("conference reset failed");
assert.equal(conferenceReset.state.overrides[CONFERENCE_BELLEVUE_ID]?.slides, null);
const conferenceRestored = findLoadedPitch(conferenceReset.state, CONFERENCE_BELLEVUE_ID, sobeca);
assert.equal(conferenceRestored?.slides.length, conferenceBellevueSlides.length);
const anthemHeading = conferenceRestored?.slides[3]?.blocks[0];
assert.equal(anthemHeading && "text" in anthemHeading ? anthemHeading.text : "", "Anthem. Made for your moment.");

const nafsa = findLoadedPitch(empty, NAFSA_ID, sobeca);
assert.ok(nafsa);
if (!nafsa) throw new Error("missing nafsa pitch");
const nafsaEdited = applyPitchPatch(
  empty,
  nafsa,
  { slides: nafsa.slides.slice(0, 1), prompt: "A shorter NAFSA brief." },
  "2026-11-13T03:30:00.000Z"
);
assert.ok(!("error" in nafsaEdited));
if ("error" in nafsaEdited) throw new Error("nafsa edit failed");
assert.equal(findLoadedPitch(nafsaEdited.state, NAFSA_ID, sobeca)?.slides.length, 1);
const nafsaReset = applyPitchPatch(nafsaEdited.state, nafsaEdited.pitch, { reset: true }, "2026-11-13T04:00:00.000Z");
assert.ok(!("error" in nafsaReset));
if ("error" in nafsaReset) throw new Error("nafsa reset failed");
assert.equal(nafsaReset.state.overrides[NAFSA_ID]?.slides, null);
const nafsaRestored = findLoadedPitch(nafsaReset.state, NAFSA_ID, sobeca);
assert.equal(nafsaRestored?.slides.length, nafsaSlides.length);
const nafsaCopy = nafsaRestored?.slides.flatMap((slide) => slide.blocks).map((block) => ("text" in block ? block.text : "")).join("\n");
assert.match(nafsaCopy ?? "", /What future are we ready to create together\?/);
assert.match(nafsaCopy ?? "", /Make the moment undeniable\./);

const nafsaLa = findLoadedPitch(empty, NAFSA_LA_ID, sobeca);
assert.equal(nafsaLa?.name, "NAFSA LA 2027");
assert.equal(nafsaLa?.href, "/pitch/nafsa-la-2027");
assert.equal(nafsaLa?.live, true);
assert.equal(nafsaLa?.slides.length, 4);
assert.equal(nafsaLa?.slides.length, nafsaLaSlides.length);
const nafsaLaCopy = nafsaLa?.slides.flatMap((slide) => slide.blocks).map((block) => ("text" in block ? block.text : block.type === "list" ? block.items.join(" ") : "")).join("\n");
assert.match(nafsaLaCopy ?? "", /\$15,000–\$30,000/);
assert.match(nafsaLaCopy ?? "", /sing@crowdsourcechoir\.com/);
assert.match(nafsaLaCopy ?? "", /NAFSA-branded digital Song Garden/);
const nafsaLaEdited = applyPitchPatch(
  empty,
  nafsaLa!,
  { slides: nafsaLa!.slides.slice(0, 1), prompt: "A shorter NAFSA LA brief." },
  "2026-11-13T05:00:00.000Z"
);
assert.ok(!("error" in nafsaLaEdited));
if ("error" in nafsaLaEdited) throw new Error("nafsa la edit failed");
assert.equal(findLoadedPitch(nafsaLaEdited.state, NAFSA_LA_ID, sobeca)?.slides.length, 1);
const nafsaLaReset = applyPitchPatch(nafsaLaEdited.state, nafsaLaEdited.pitch, { reset: true }, "2026-11-13T05:30:00.000Z");
assert.ok(!("error" in nafsaLaReset));
if ("error" in nafsaLaReset) throw new Error("nafsa la reset failed");
assert.equal(nafsaLaReset.state.overrides[NAFSA_LA_ID]?.slides, null);
assert.equal(findLoadedPitch(nafsaLaReset.state, NAFSA_LA_ID, sobeca)?.slides.length, nafsaLaSlides.length);

const pacedDeck = acceptSlides([
  {
    id: "title",
    image: meetingNow.slides[0]!.image,
    imageAlt: meetingNow.slides[0]!.imageAlt,
    reveal: "steps",
    blocks: [{ type: "heading", text: "One" }],
  },
]);
assert.equal(pacedDeck?.[0]?.reveal, "steps");
const withBottom = acceptSlides([
  {
    id: "title",
    image: meetingNow.slides[0]!.image,
    imageAlt: meetingNow.slides[0]!.imageAlt,
    bottom: "  On the next click  ",
    blocks: [{ type: "heading", text: "One" }],
  },
]);
assert.equal(withBottom?.[0]?.bottom, "On the next click");
const blankBottom = acceptSlides([
  {
    id: "title",
    image: meetingNow.slides[0]!.image,
    imageAlt: meetingNow.slides[0]!.imageAlt,
    bottom: "   ",
    blocks: [{ type: "heading", text: "One" }],
  },
]);
assert.equal(blankBottom?.[0]?.bottom, undefined);
const droppedPace = acceptSlides([
  {
    id: "title",
    image: meetingNow.slides[0]!.image,
    imageAlt: meetingNow.slides[0]!.imageAlt,
    reveal: "together",
    blocks: [{ type: "heading", text: "One" }],
  },
]);
assert.equal(droppedPace?.[0]?.reveal, undefined);

const withVideo = acceptSlides([
  {
    id: "title",
    image: meetingNow.slides[0]!.image,
    imageAlt: meetingNow.slides[0]!.imageAlt,
    video: "https://cdn.example/pitch-loop.mp4",
    videoLabel: "  Your love keeps lifting me higher  ",
    blocks: [{ type: "heading", text: "One" }],
  },
]);
assert.equal(withVideo?.[0]?.video, "https://cdn.example/pitch-loop.mp4");
assert.equal(withVideo?.[0]?.videoLabel, "Your love keeps lifting me higher");
const withInset = acceptSlides([
  {
    id: "title",
    image: meetingNow.slides[0]!.image,
    imageAlt: meetingNow.slides[0]!.imageAlt,
    blocks: [
      { type: "heading", text: "One" },
      { type: "video", src: "  https://cdn.example/inset.mp4  ", alt: "  Grand opening  ", width: 60, height: 179 },
      { type: "video", src: "javascript:alert(1)", alt: "Blocked" },
    ],
  },
]);
const inset = withInset?.[0]?.blocks[1];
const blocked = withInset?.[0]?.blocks[2];
assert.equal(inset?.type, "video");
assert.equal(inset && "src" in inset ? inset.src : "", "https://cdn.example/inset.mp4");
assert.equal(inset && "alt" in inset ? inset.alt : "", "Grand opening");
assert.equal(inset && "width" in inset ? inset.width : undefined, 60);
assert.equal(inset && "height" in inset ? inset.height : undefined, 180);
const withDivider = acceptSlides([
  {
    id: "title",
    image: meetingNow.slides[0]!.image,
    imageAlt: meetingNow.slides[0]!.imageAlt,
    blocks: [
      { type: "heading", text: "One" },
      { type: "divider" },
    ],
  },
]);
assert.equal(withDivider?.[0]?.blocks[1]?.type, "divider");
assert.equal(blocked && "src" in blocked ? blocked.src : "kept", "");
const blankVideo = acceptSlides([
  {
    id: "title",
    image: meetingNow.slides[0]!.image,
    imageAlt: meetingNow.slides[0]!.imageAlt,
    video: "   ",
    blocks: [{ type: "heading", text: "One" }],
  },
]);
assert.equal(blankVideo?.[0]?.video, undefined);
assert.equal(blankVideo?.[0]?.videoLabel, undefined);
const badVideo = acceptSlides([
  {
    id: "title",
    image: meetingNow.slides[0]!.image,
    imageAlt: meetingNow.slides[0]!.imageAlt,
    video: "javascript:alert(1)",
    blocks: [{ type: "heading", text: "One" }],
  },
]);
assert.equal(badVideo?.[0]?.video, undefined);

const graded = acceptSlides([
  {
    id: "title",
    image: meetingNow.slides[0]!.image,
    imageAlt: meetingNow.slides[0]!.imageAlt,
    photoOverlay: "salmon",
    blocks: [{ type: "heading", text: "One" }],
  },
]);
assert.equal(graded?.[0]?.photoOverlay, "salmon");
assert.equal(graded?.[0]?.photoOverlayAmount, undefined);
const sheer = acceptSlides([
  {
    id: "title",
    image: meetingNow.slides[0]!.image,
    imageAlt: meetingNow.slides[0]!.imageAlt,
    photoOverlay: "salmon",
    photoOverlayAmount: 0.35,
    blocks: [{ type: "heading", text: "One" }],
  },
]);
assert.equal(sheer?.[0]?.photoOverlayAmount, 0.35);
const amountWithoutGrade = acceptSlides([
  {
    id: "title",
    image: meetingNow.slides[0]!.image,
    imageAlt: meetingNow.slides[0]!.imageAlt,
    photoOverlayAmount: 0.2,
    blocks: [{ type: "heading", text: "One" }],
  },
]);
assert.equal(amountWithoutGrade?.[0]?.photoOverlayAmount, undefined);
const colored = acceptSlides([
  {
    id: "title",
    image: meetingNow.slides[0]!.image,
    imageAlt: meetingNow.slides[0]!.imageAlt,
    photoOverlay: "salmon",
    photoOverlayColor: "#3366ff",
    blocks: [{ type: "heading", text: "One" }],
  },
]);
assert.equal(colored?.[0]?.photoOverlayColor, "#3366FF");
const defaultColor = acceptSlides([
  {
    id: "title",
    image: meetingNow.slides[0]!.image,
    imageAlt: meetingNow.slides[0]!.imageAlt,
    photoOverlay: "salmon",
    photoOverlayColor: "#e6579e",
    blocks: [{ type: "heading", text: "One" }],
  },
]);
assert.equal(defaultColor?.[0]?.photoOverlayColor, undefined);
const colorWithoutGrade = acceptSlides([
  {
    id: "title",
    image: meetingNow.slides[0]!.image,
    imageAlt: meetingNow.slides[0]!.imageAlt,
    photoOverlayColor: "#3366FF",
    blocks: [{ type: "heading", text: "One" }],
  },
]);
assert.equal(colorWithoutGrade?.[0]?.photoOverlayColor, undefined);
const droppedGrade = acceptSlides([
  {
    id: "title",
    image: meetingNow.slides[0]!.image,
    imageAlt: meetingNow.slides[0]!.imageAlt,
    photoOverlay: "blue",
    blocks: [{ type: "heading", text: "One" }],
  },
]);
assert.equal(droppedGrade?.[0]?.photoOverlay, undefined);

const junk = normalizeWebPitches({
  overrides: { "not-a-pitch": { live: false }, [INITIAL_MEETING_ID]: { live: false, prompt: "  kept  " } },
  custom: [{ id: "nope", name: "Bad", prompt: "x", slides: [] }, created.pitch, { ...created.pitch, slug: "other" }],
});
assert.equal(junk.overrides[INITIAL_MEETING_ID]?.live, false);
assert.equal(junk.overrides[INITIAL_MEETING_ID]?.prompt, "kept");
assert.equal(junk.overrides["not-a-pitch"], undefined);
assert.equal(junk.custom.length, 1);
assert.equal(junk.custom[0]?.id, "pitch_abcd");

assert.deepEqual(parsePitchUrl("anthem", INITIAL_MEETING_ID), { slug: "anthem", href: "/pitch/anthem" });
assert.deepEqual(parsePitchUrl("/pitch/anthem-experience/", "pitch_abcd"), { slug: "anthem-experience", href: "/pitch/anthem-experience" });
assert.deepEqual(parsePitchUrl("/sobeca-song-garden", SOBECA_PITCH_ID), { slug: SOBECA_PITCH_ID, href: "/sobeca-song-garden" });
assert.equal("error" in parsePitchUrl("/sobeca-song-garden", INITIAL_MEETING_ID), true);
assert.deepEqual(parsePitchUrl("/gather", GATHER_PITCH_ID), { slug: GATHER_PITCH_ID, href: "/gather" });
assert.equal("error" in parsePitchUrl("/gather", INITIAL_MEETING_ID), true);
assert.equal("error" in parsePitchUrl("/pitch/../admin", INITIAL_MEETING_ID), true);
assert.deepEqual(parsePitchUrl("https://app.crowdsourcechoir.com/2026-wrapped", WRAPPED_2026_ID), {
  slug: "2026-wrapped",
  href: "/2026-wrapped",
});
assert.deepEqual(parsePitchUrl("/2026-wrapped/", WRAPPED_2026_ID), { slug: "2026-wrapped", href: "/2026-wrapped" });
assert.equal("error" in parsePitchUrl("/admin", WRAPPED_2026_ID), true);
assert.equal("error" in parsePitchUrl("/fan-chant", WRAPPED_2026_ID), true);
assert.deepEqual(parsePitchUrl("/fan-chant", FAN_CHANT_ID), { slug: FAN_CHANT_ID, href: "/fan-chant" });
assert.equal(hrefForPitch(SOBECA_PITCH_ID, SOBECA_PITCH_ID), "/sobeca-song-garden");
assert.equal(hrefForPitch(GATHER_PITCH_ID, GATHER_PITCH_ID), "/gather");
assert.equal(hrefForPitch(GATHER_PITCH_ID, "gather-boston"), "/pitch/gather-boston");
assert.equal(hrefForPitch(INITIAL_MEETING_ID, "anthem"), "/pitch/anthem");

const gatherPitch = findLoadedPitch(empty, GATHER_PITCH_ID, sobeca);
assert.ok(gatherPitch);
assert.equal(gatherPitch?.name, "Gather Case Study");
assert.equal(gatherPitch?.href, "/gather");
assert.equal(gatherPitch?.live, true);
assert.equal(gatherPitch?.category, "conferences");
assert.equal(gatherPitch?.workstream, "premium");
assert.equal(gatherPitch?.slides.length, gatherSlides.length);
assert.equal(acceptSlides(gatherSlides)?.length, gatherSlides.length);
const gatherEdited = applyPitchPatch(
  empty,
  gatherPitch!,
  { slides: gatherPitch!.slides.slice(0, 2), prompt: "Shorter Gather case study." },
  "2026-12-08T22:30:00.000Z"
);
assert.ok(!("error" in gatherEdited));
if ("error" in gatherEdited) throw new Error("gather edit failed");
assert.equal(findLoadedPitch(gatherEdited.state, GATHER_PITCH_ID, sobeca)?.slides.length, 2);
const gatherReset = applyPitchPatch(gatherEdited.state, gatherEdited.pitch, { reset: true }, "2026-12-08T22:35:00.000Z");
assert.ok(!("error" in gatherReset));
if ("error" in gatherReset) throw new Error("gather reset failed");
assert.equal(gatherReset.state.overrides[GATHER_PITCH_ID]?.slides, null);
assert.equal(findLoadedPitch(gatherReset.state, GATHER_PITCH_ID, sobeca)?.slides.length, gatherSlides.length);

const renamed = applyPitchPatch(copy.state, findLoadedPitch(copy.state, copy.pitch.id, sobeca)!, { slug: "/pitch/anthem" }, "2026-11-05T04:00:00.000Z");
assert.ok(!("error" in renamed));
if ("error" in renamed) throw new Error("rename failed");
assert.equal(renamed.pitch.href, "/pitch/anthem");
assert.equal(findLoadedPitch(renamed.state, "anthem", sobeca)?.id, copy.pitch.id);
const clash = applyPitchPatch(renamed.state, meeting, { slug: "anthem" }, "2026-11-05T05:00:00.000Z");
assert.equal("error" in clash && clash.error, "That address is already in use.");
const meetingUrl = applyPitchPatch(empty, meeting, { slug: "first-meeting" }, "2026-11-05T06:00:00.000Z");
assert.ok(!("error" in meetingUrl));
if ("error" in meetingUrl) throw new Error("meeting rename failed");
assert.equal(meetingUrl.pitch.href, "/pitch/first-meeting");
assert.equal(findLoadedPitch(meetingUrl.state, INITIAL_MEETING_ID, sobeca)?.href, "/pitch/first-meeting");
assert.equal(findLoadedPitch(meetingUrl.state, "first-meeting", sobeca)?.id, INITIAL_MEETING_ID);

const wrapped = findLoadedPitch(empty, WRAPPED_2026_ID, sobeca);
assert.ok(wrapped);
assert.equal(wrapped?.href, "/pitch/2026-wrapped");
const rooted = applyPitchPatch(empty, wrapped!, { slug: "https://app.crowdsourcechoir.com/2026-wrapped" }, "2026-12-17T23:40:00.000Z");
assert.ok(!("error" in rooted));
if ("error" in rooted) throw new Error("root address failed");
assert.equal(rooted.pitch.href, "/2026-wrapped");
assert.equal(rooted.state.overrides[WRAPPED_2026_ID]?.publicPath, "/2026-wrapped");
assert.equal(findLoadedPitch(normalizeWebPitches(rooted.state), WRAPPED_2026_ID, sobeca)?.href, "/2026-wrapped");
const restored = applyPitchPatch(rooted.state, rooted.pitch, { slug: "/pitch/2026-wrapped" }, "2026-12-17T23:41:00.000Z");
assert.ok(!("error" in restored));
if ("error" in restored) throw new Error("restore address failed");
assert.equal(restored.pitch.href, "/pitch/2026-wrapped");
assert.equal(restored.state.overrides[WRAPPED_2026_ID]?.publicPath, undefined);
const customRoot = createCustomPitch(
  empty,
  { name: "Hello deck", prompt: "A short deck.", live: true, passwordHash: null },
  { id: "pitch_hello", now: "2026-12-17T23:42:00.000Z" }
);
assert.ok(!("error" in customRoot));
if ("error" in customRoot) throw new Error("custom pitch failed");
const hello = findLoadedPitch(customRoot.state, customRoot.pitch.id, sobeca);
const helloRoot = applyPitchPatch(customRoot.state, hello!, { slug: "/hello" }, "2026-12-17T23:43:00.000Z");
assert.ok(!("error" in helloRoot));
if ("error" in helloRoot) throw new Error("custom root failed");
assert.equal(helloRoot.pitch.href, "/hello");
assert.equal(helloRoot.state.custom[0]?.publicPath, "/hello");
const stolen = applyPitchPatch(helloRoot.state, wrapped!, { slug: "/hello" }, "2026-12-17T23:44:00.000Z");
assert.equal("error" in stolen && stolen.error, "That address is already in use.");

// Fenway Red Sox pitch defaults to Fan Chant Retro White when logo is unset in storage, and honors explicit overrides.
const fenwayRaw = normalizeWebPitches({
  overrides: {},
  custom: [
    {
      id: FENWAY_PITCH_ID,
      slug: FENWAY_PITCH_SLUG,
      name: "Fan Chant at Fenway",
      prompt: "Boston Red Sox season-long Fan Chant partnership.",
      live: true,
      passwordHash: "salt:hash",
      organizationId: null,
      category: "sports",
      workstream: "premium",
      slides: seedSlides("Fan Chant at Fenway", "Boston Red Sox Fan Chant."),
      createdAt: "2026-12-04T00:00:00.000Z",
      updatedAt: "2026-12-04T01:00:00.000Z",
    },
  ],
});
const fenwayLoaded = findLoadedPitch(fenwayRaw, FENWAY_PITCH_SLUG, sobeca);
assert.ok(fenwayLoaded);
assert.equal(fenwayLoaded?.logo, FAN_CHANT_RETRO_WHITE_ID);
assert.equal(fenwayLoaded?.logoAsset.src, "/brand/fan-chant/retro-white.png");
assert.equal(fenwayLoaded?.logoAsset.coBrandCrowdsourceChoir, true);

// Explicit override on Fenway (e.g. switching to block-red or back to Crowdsource Choir) is preserved.
const fenwayRed = applyPitchPatch(fenwayRaw, fenwayLoaded!, { logo: "fan-chant-block-red" }, "2026-12-08T01:00:00.000Z");
assert.ok(!("error" in fenwayRed));
if ("error" in fenwayRed) throw new Error("fenway logo update failed");
assert.equal(findLoadedPitch(fenwayRed.state, FENWAY_PITCH_ID, sobeca)?.logo, "fan-chant-block-red");

const fenwayCsc = applyPitchPatch(
  fenwayRed.state,
  fenwayRed.pitch,
  { logo: DEFAULT_PITCH_LOGO_ID },
  "2026-12-08T01:05:00.000Z"
);
assert.ok(!("error" in fenwayCsc));
if ("error" in fenwayCsc) throw new Error("fenway csc logo update failed");
assert.equal(findLoadedPitch(fenwayCsc.state, FENWAY_PITCH_ID, sobeca)?.logo, DEFAULT_PITCH_LOGO_ID);
assert.equal(findLoadedPitch(fenwayCsc.state, FENWAY_PITCH_ID, sobeca)?.logoAsset.coBrandCrowdsourceChoir, false);

// Duplicating a branded pitch keeps its logo, and custom uploaded master logos work across decks.
const duplicatedFenway = duplicatePitch(fenwayRed.state, fenwayRed.pitch, {
  id: "pitch_fen2",
  now: "2026-12-08T01:10:00.000Z",
});
assert.ok(!("error" in duplicatedFenway));
if ("error" in duplicatedFenway) throw new Error("fenway duplicate failed");
assert.equal(findLoadedPitch(duplicatedFenway.state, "pitch_fen2", sobeca)?.logo, "fan-chant-block-red");

const uploadedLogo = addCustomPitchLogo(
  empty,
  { label: "Ballard FC Chant", src: "https://cdn.example/ballard-chant.png", tone: "light" },
  { id: "logo_ball1234", now: "2026-12-08T02:00:00.000Z" }
);
assert.ok(!("error" in uploadedLogo));
if ("error" in uploadedLogo) throw new Error("upload logo failed");
assert.equal(listMasterPitchLogos(uploadedLogo.state).some((item) => item.id === "logo_ball1234"), true);
const customLogoDeck = applyPitchPatch(
  uploadedLogo.state,
  findLoadedPitch(uploadedLogo.state, INITIAL_MEETING_ID, sobeca)!,
  { logo: "logo_ball1234" },
  "2026-12-08T02:05:00.000Z"
);
assert.ok(!("error" in customLogoDeck));
if ("error" in customLogoDeck) throw new Error("apply custom logo failed");
assert.equal(findLoadedPitch(customLogoDeck.state, INITIAL_MEETING_ID, sobeca)?.logoAsset.src, "https://cdn.example/ballard-chant.png");

// Inline supporting images on text blocks and bullet list items are preserved, sanitized, and cloned.
const inlineSlides = acceptSlides([
  {
    id: "story",
    image: "/fan-chant/arena.jpg",
    imageAlt: "Packed arena",
    blocks: [
      {
        type: "heading3",
        text: "Fans submit their chants",
        image: "/pitch/library/chant-garden-phone-selfie.jpg",
        imageAlt: "Phone screen with Chant Garden selfie video",
      },
      {
        type: "heading2",
        text: "Composing the chant",
        image: "/pitch/library/composing-the-chant.jpg",
        imageAlt: "Chant Garden studio",
        imageSide: "right",
        imageWidth: 36,
        imageVideo: true,
        imageHeight: 81,
      },
      {
        type: "paragraph",
        text: "Unsafe inline URL gets stripped",
        image: "javascript:alert(1)",
      },
      {
        type: "list",
        items: ["Fans submit their chants", "We compose the chant", "The undeniable moment"],
        itemMedia: [
          { src: "https://cdn.example/crowd.mp4", alt: "Crowd roar", width: 24, video: true, height: 10 },
          null,
          { src: "/pitch/library/fan-chant-in-game-moment.jpg", alt: "In-game moment", side: "right", width: 90, height: 80 },
        ],
      },
    ],
  },
]);
assert.ok(inlineSlides);
const inlineHeading3 = inlineSlides?.[0]?.blocks[0];
assert.equal(inlineHeading3 && "image" in inlineHeading3 ? inlineHeading3.image : "", "/pitch/library/chant-garden-phone-selfie.jpg");
assert.equal(inlineHeading3 && "imageSide" in inlineHeading3 ? inlineHeading3.imageSide : undefined, undefined);
const inlineHeading2 = inlineSlides?.[0]?.blocks[1];
assert.equal(inlineHeading2 && "imageSide" in inlineHeading2 ? inlineHeading2.imageSide : undefined, "right");
assert.equal(inlineHeading2 && "imageWidth" in inlineHeading2 ? inlineHeading2.imageWidth : undefined, 36);
assert.equal(inlineHeading2 && "imageVideo" in inlineHeading2 ? inlineHeading2.imageVideo : undefined, true);
assert.equal(inlineHeading2 && "imageHeight" in inlineHeading2 ? inlineHeading2.imageHeight : undefined, 82);
const unsafeInline = inlineSlides?.[0]?.blocks[2];
assert.equal(unsafeInline && "image" in unsafeInline ? unsafeInline.image : undefined, undefined);
const inlineList = inlineSlides?.[0]?.blocks[3];
assert.equal(inlineList?.type === "list" ? inlineList.itemMedia?.[0]?.src : "", "https://cdn.example/crowd.mp4");
assert.equal(inlineList?.type === "list" ? inlineList.itemMedia?.[0]?.video : undefined, true);
assert.equal(inlineList?.type === "list" ? inlineList.itemMedia?.[0]?.height : undefined, 40);
assert.equal(inlineList?.type === "list" ? inlineList.itemMedia?.[2]?.height : undefined, undefined);
assert.equal(inlineList?.type === "list" ? inlineList.itemMedia?.[1] : "bad", null);
assert.equal(inlineList?.type === "list" ? inlineList.itemMedia?.[2]?.side : undefined, "right");
assert.equal(inlineList?.type === "list" ? inlineList.itemMedia?.[0]?.width : "kept", undefined);
assert.equal(inlineList?.type === "list" ? inlineList.itemMedia?.[2]?.width : undefined, 80);

// Fenway stored deck with un-illustrated `idea` and `game-day` slides upgrades with all 6 Fenway story images,
// while honoring subsequent edits saved after the seed cutoff.
const fenwayStoredIdea = normalizeWebPitches({
  overrides: {
    [FAN_CHANT_ID]: {
      name: "Fan Chant",
      slug: "fan-chant",
      live: true,
      updatedAt: "2026-12-09T20:08:07.107Z",
      slides: [
        {
          id: "title",
          image: "/fan-chant/arena.jpg",
          imageAlt: "Arena",
          blocks: [{ type: "title", text: "Your fans create it. Your crowd sings it." }],
        },
        {
          id: "create",
          image: "/fan-chant/phone.jpg",
          imageAlt: "Phone",
          blocks: [{ type: "heading", text: "Fansourced Creativity" }],
        },
        {
          id: "close",
          image: "/fan-chant/arena.jpg",
          imageAlt: "Arena",
          blocks: [{ type: "heading", text: "Let’s make some noise." }],
        },
      ],
    },
  },
  custom: [
    {
      id: FENWAY_PITCH_ID,
      slug: FENWAY_PITCH_SLUG,
      name: "Fan Chant at Fenway",
      prompt: "A season-long creative partnership between the Boston Red Sox and Crowdsource Choir.",
      live: true,
      passwordHash: null,
      organizationId: "bdfa9944-2fd3-41df-9374-eae042b1a5e1",
      slides: [
        {
          id: "title",
          image: "/pitch/fenway/night-hero.jpg",
          imageAlt: "Night game at a brick baseball park.",
          wash: 0.58,
          copyColor: "#F4EFE4",
          blocks: [
            { type: "kicker", text: "Boston Red Sox × Crowdsource Choir" },
            { type: "title", text: "Fan Chant at Fenway" },
          ],
        },
        {
          id: "idea",
          image: "/pitch/fenway/night-hero.jpg",
          imageAlt: "The ballpark at night, seen from the stands.",
          wash: 0.58,
          copyColor: "#F4EFE4",
          blocks: [
            { type: "kicker", text: "The Concept" },
            { type: "heading", text: "Fans make Fenway's next home game chant." },
            {
              type: "paragraph",
              text: "Fans submit chant ideas in the Chant Garden and like their favorites. ",
              rule: true,
            },
            {
              type: "paragraph",
              text: "Crowdsource Choir turns the top fan chant submissions into produced chants the whole ballpark can pick up quickly.",
              rule: true,
            },
            { type: "line", text: "Throughout the season, fans shape Fenway’s soundtrack. " },
          ],
        },
        {
          id: "game-day",
          image: "/pitch/fenway/crowd-chant.jpg",
          imageAlt: "Fans in the stands singing with their mouths open.",
          wash: 0.58,
          copyColor: "#F4EFE4",
          blocks: [
            { type: "kicker", text: "Game day" },
            { type: "heading", text: "The Undeniable Moment" },
            { type: "heading2", text: "Fenway celebrates the fan" },
            {
              type: "paragraph",
              text: "The Red Sox invite the fan who wrote the chant to the game.",
            },
            { type: "heading2", text: "The fan leads the chant" },
            {
              type: "paragraph",
              text: "The beat kicks in, the lyrics go up, and the fan directs the whole ballpark in singing it.",
            },
            { type: "heading2", text: "The ballpark goes nuts" },
            {
              type: "paragraph",
              text: "The crowd-volume meter maxes out.",
            },
            { type: "line", text: "It's a moment of collective effervescence at Fenway." },
          ],
        },
      ],
      createdAt: "2026-12-04T05:46:57.838Z",
      updatedAt: "2026-12-04T18:05:36.097Z",
    },
  ],
});
const upgradedFenway = findLoadedPitch(fenwayStoredIdea, FENWAY_PITCH_SLUG, sobeca);
assert.ok(upgradedFenway);
const ideaBlocks = upgradedFenway?.slides[1]?.blocks ?? [];
assert.equal(ideaBlocks.length, 6);
assert.equal(
  ideaBlocks[2] && "image" in ideaBlocks[2] ? ideaBlocks[2].image : "",
  "/pitch/library/fenway-chant-garden-phone.jpg"
);
assert.equal(
  ideaBlocks[3] && "image" in ideaBlocks[3] ? ideaBlocks[3].image : "",
  "/pitch/library/fenway-composing-the-chant.jpg"
);
assert.equal(
  ideaBlocks[4] && "image" in ideaBlocks[4] ? ideaBlocks[4].image : "",
  "/pitch/library/fenway-in-game-moment.jpg"
);
assert.equal(ideaBlocks[5]?.type, "line");

const gameDayBlocks = upgradedFenway?.slides[2]?.blocks ?? [];
assert.equal(
  gameDayBlocks[2] && "image" in gameDayBlocks[2] ? gameDayBlocks[2].image : "",
  "/pitch/library/fenway-celebrates-the-fan.jpg"
);
assert.equal(
  gameDayBlocks[4] && "image" in gameDayBlocks[4] ? gameDayBlocks[4].image : "",
  "/pitch/library/fenway-fan-leads-chant.jpg"
);
assert.equal(
  gameDayBlocks[6] && "image" in gameDayBlocks[6] ? gameDayBlocks[6].image : "",
  "/pitch/library/fenway-ballpark-goes-nuts.jpg"
);

// Fan Chant pre-cutoff override keeps custom slides and inserts the new `game-day` Undeniable Moment slide after `create`.
const upgradedFanChant = findLoadedPitch(fenwayStoredIdea, FAN_CHANT_ID, sobeca);
assert.ok(upgradedFanChant);
assert.deepEqual(
  upgradedFanChant?.slides.map((slide) => slide.id),
  ["title", "create", "game-day", "close"]
);
const fcGameDayBlocks = upgradedFanChant?.slides[2]?.blocks ?? [];
assert.equal(
  fcGameDayBlocks[2] && "image" in fcGameDayBlocks[2] ? fcGameDayBlocks[2].image : "",
  "/pitch/library/fan-chant-celebrates-the-fan.jpg"
);
assert.equal(
  fcGameDayBlocks[4] && "image" in fcGameDayBlocks[4] ? fcGameDayBlocks[4].image : "",
  "/pitch/library/fan-chant-fan-leads-chant.jpg"
);
assert.equal(
  fcGameDayBlocks[6] && "image" in fcGameDayBlocks[6] ? fcGameDayBlocks[6].image : "",
  "/pitch/library/fan-chant-crowd-goes-nuts.jpg"
);

// Once edited after the seed cutoff, operator slide changes on both Fenway and Fan Chant stay untouched on re-read.
const editedSlides = upgradedFenway!.slides.map((slide) =>
  slide.id === "idea" || slide.id === "game-day"
    ? {
        ...slide,
        blocks: slide.blocks.map((block) =>
          "image" in block ? { ...block, image: undefined, imageAlt: undefined } : block
        ),
      }
    : slide
);
const postCutoffPatch = applyPitchPatch(
  fenwayStoredIdea,
  upgradedFenway!,
  { slides: editedSlides },
  "2026-12-10T00:00:00.000Z"
);
assert.ok(!("error" in postCutoffPatch));
if ("error" in postCutoffPatch) throw new Error("post-cutoff fenway patch failed");
const postCutoffFanChant = applyPitchPatch(
  postCutoffPatch.state,
  upgradedFanChant!,
  { slides: upgradedFanChant!.slides.filter((slide) => slide.id !== "game-day") },
  "2026-12-10T00:01:00.000Z"
);
assert.ok(!("error" in postCutoffFanChant));
if ("error" in postCutoffFanChant) throw new Error("post-cutoff fan-chant patch failed");
const reNormalized = normalizeWebPitches(postCutoffFanChant.state);
const reLoadedFenway = findLoadedPitch(reNormalized, FENWAY_PITCH_SLUG, sobeca);
const postEditIdeaBlocks = reLoadedFenway?.slides[1]?.blocks ?? [];
assert.equal(postEditIdeaBlocks[2] && "image" in postEditIdeaBlocks[2] ? postEditIdeaBlocks[2].image : undefined, undefined);
const postEditGameDayBlocks = reLoadedFenway?.slides[2]?.blocks ?? [];
assert.equal(postEditGameDayBlocks[2] && "image" in postEditGameDayBlocks[2] ? postEditGameDayBlocks[2].image : undefined, undefined);
const reLoadedFanChant = findLoadedPitch(reNormalized, FAN_CHANT_ID, sobeca);
assert.equal(reLoadedFanChant?.slides.some((slide) => slide.id === "game-day"), false);

console.log("pitch model tests ok");
