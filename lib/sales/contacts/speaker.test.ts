import assert from "node:assert/strict";
import { isSelectableContact } from "@/lib/sales/dedupe";
import type { Contact } from "@/lib/sales/types";
import {
  assessSpeaker,
  isOperatorKept,
  isSpeakerFlagged,
  isSpeakerOnlyTitle,
  shouldSkipDiscoveredSpeaker,
} from "./speaker";

const confCo = ["confco.com"];

function main() {
  // Plain speaker from another company, found on the speakers page.
  const keynote = assessSpeaker(
    {
      roleTitle: "Keynote Speaker",
      email: "ana@otherco.com",
      source: "ai_discovered",
      importMetadata: { discoveredFromUrl: "https://confco.com/speakers/ana" },
    },
    confCo
  );
  assert.equal(keynote.verdict, "speaker_only");
  assert.deepEqual(keynote.signals, ["title", "source_page"]);

  // Same title with no email: still not a buyer.
  assert.equal(assessSpeaker({ roleTitle: "Panelist" }, confCo).verdict, "speaker_only");

  // A speaker who is also a leader at the organization's own company is valuable.
  const both = assessSpeaker(
    { roleTitle: "VP of Sales and Panelist", email: "vp@confco.com", source: "ai_discovered" },
    confCo
  );
  assert.equal(both.verdict, "speaker_and_staff");

  // A leader title from another company's domain is a guest, not the buyer.
  assert.equal(
    assessSpeaker({ roleTitle: "CEO, Keynote Speaker", email: "ceo@startup.io" }, confCo).verdict,
    "speaker_only"
  );

  // Leadership title, unknown employer: needs a look.
  assert.equal(assessSpeaker({ roleTitle: "Founder, Keynote Speaker" }, confCo).verdict, "speaker_review");

  // Career Expo style panelists, seeded by the operator with employer emails.
  const expo = assessSpeaker(
    {
      roleTitle: "Director of Sales Development",
      email: "clare@rajsports.com",
      source: "manual",
      importMetadata: { roleDescription: "Panelist at Seattle Sports & Entertainment Career Expo — Director of Sales." },
    },
    ["rajsports.com"]
  );
  assert.equal(expo.verdict, "speaker_and_staff");

  // Operator-added speakers are only ever flagged for review.
  assert.equal(
    assessSpeaker({ roleTitle: "Guest Speaker", email: "x@else.com", source: "manual" }, confCo).verdict,
    "speaker_review"
  );

  // Description-only signal.
  assert.equal(
    assessSpeaker(
      { roleTitle: "Professor", importMetadata: { roleDescription: "Panelist at the 2027 summit." } },
      confCo
    ).verdict,
    "speaker_only"
  );

  // People who run speakers are real contacts.
  for (const title of ["Speaker Liaison", "Associate Director, Speakers & Program", "Speaker Booking Agent"]) {
    assert.equal(assessSpeaker({ roleTitle: title }, confCo).verdict, "not_speaker", title);
  }

  // Organizers and sponsors are untouched, even from a speaker-looking URL on their own domain.
  assert.equal(assessSpeaker({ roleTitle: "Director of Events", email: "d@confco.com" }, confCo).verdict, "not_speaker");
  assert.equal(
    assessSpeaker(
      { roleTitle: "Director of Events", email: "d@confco.com", sourceUrl: "https://confco.com/team/speakers-team" },
      confCo
    ).verdict,
    "not_speaker"
  );
  assert.equal(
    assessSpeaker({ roleTitle: "Head of Partnerships", email: "h@confco.com", importMetadata: { discoveredFromUrl: "https://confco.com/speakers" } }, confCo).verdict,
    "not_speaker"
  );

  // Discovery drops speakers and unconfirmed leaders from speaker pages.
  assert.ok(shouldSkipDiscoveredSpeaker({ roleTitle: "Keynote Speaker" }, confCo));
  assert.ok(shouldSkipDiscoveredSpeaker({ roleTitle: "CEO", sourceUrl: "https://confco.com/speakers/jo" }, confCo));
  assert.equal(shouldSkipDiscoveredSpeaker({ roleTitle: "Director of Programming" }, confCo), null);
  assert.equal(shouldSkipDiscoveredSpeaker({ roleTitle: null }, confCo), null);

  // Hunter titles.
  assert.equal(isSpeakerOnlyTitle("Keynote Speaker"), true);
  assert.equal(isSpeakerOnlyTitle("Director of Marketing"), false);
  assert.equal(isSpeakerOnlyTitle("Speaker Liaison"), false);
  assert.equal(isSpeakerOnlyTitle("VP Marketing & Speaker"), false);

  // Flag + override.
  assert.equal(isSpeakerFlagged({ contactClass: "speaker" }), true);
  assert.equal(isSpeakerFlagged({ contactClass: "speaker", speakerOverride: "keep" }), false);
  assert.equal(isSpeakerFlagged(null), false);
  assert.equal(isOperatorKept({ speakerOverride: "keep" }), true);

  const base = {
    fullName: "Ana Rivera",
    email: "ana@otherco.com",
    emailVerificationStatus: "verified_deliverable",
    duplicateOfContactId: null,
  };
  const asContact = (importMetadata: Record<string, unknown> | null) => ({ ...base, importMetadata }) as unknown as Contact;
  assert.equal(isSelectableContact(asContact(null)), true);
  assert.equal(isSelectableContact(asContact({ contactClass: "speaker" })), false);
  assert.equal(isSelectableContact(asContact({ contactClass: "speaker", speakerOverride: "keep" })), true);

  console.log("speaker tests passed");
}

main();
