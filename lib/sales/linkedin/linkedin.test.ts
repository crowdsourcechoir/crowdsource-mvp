import assert from "node:assert/strict";
import {
  contactStatusFromFinderVerification,
  parseHunterLinkedinResponse,
} from "../enrichment/hunter-linkedin";
import { LINKEDIN_CONNECTION_NOTE_MAX, buildLinkedinConnectionNote, buildLinkedinDirectMessage } from "./note";
import { applyLinkedinAction, linkedinStatusLabel, readLinkedinState } from "./state";
import {
  guessNameFromLinkedinUrl,
  linkedinHandle,
  looksLikeLinkedinProfileUrl,
  normalizeLinkedinProfileUrl,
} from "./url";

function main() {
  // URL normalization
  assert.equal(
    normalizeLinkedinProfileUrl("https://www.linkedin.com/in/jodyneran/?utm_source=share"),
    "https://www.linkedin.com/in/jodyneran"
  );
  assert.equal(normalizeLinkedinProfileUrl("linkedin.com/in/marcpospisil"), "https://www.linkedin.com/in/marcpospisil");
  assert.equal(normalizeLinkedinProfileUrl("uk.linkedin.com/in/some-one-1a2b3c"), "https://www.linkedin.com/in/some-one-1a2b3c");
  assert.equal(normalizeLinkedinProfileUrl("<https://linkedin.com/in/x-y>"), "https://www.linkedin.com/in/x-y");
  assert.equal(normalizeLinkedinProfileUrl("https://www.linkedin.com/company/expevents"), null);
  assert.equal(normalizeLinkedinProfileUrl("https://www.linkedin.com/posts/abc"), null);
  assert.equal(normalizeLinkedinProfileUrl("https://evil.com/?u=linkedin.com/in/x"), null);
  assert.equal(normalizeLinkedinProfileUrl("https://notlinkedin.com/in/x"), null);
  assert.equal(normalizeLinkedinProfileUrl("Jody Ramsammy"), null);
  assert.equal(normalizeLinkedinProfileUrl(null), null);
  assert.equal(linkedinHandle("https://www.linkedin.com/in/jodyneran/"), "jodyneran");
  assert.equal(looksLikeLinkedinProfileUrl("linkedin.com/in/jodyneran"), true);
  assert.equal(looksLikeLinkedinProfileUrl("info@vividpresents.com"), false);

  // Name guessing only when the handle is plainly a name
  assert.equal(guessNameFromLinkedinUrl("linkedin.com/in/austin-beaver-64a21a14"), "Austin Beaver");
  assert.equal(guessNameFromLinkedinUrl("linkedin.com/in/jodyneran"), null);
  assert.equal(guessNameFromLinkedinUrl("linkedin.com/in/marcpospisil"), null);
  assert.equal(guessNameFromLinkedinUrl("linkedin.com/in/jane-doe"), "Jane Doe");

  // Connection note: personal, short, within LinkedIn's 300 character cap
  const contact = { fullName: "Jody Ramsammy", email: null, roleTitle: "CEO" };
  const note = buildLinkedinConnectionNote(contact, "ViViD Presents");
  assert.match(note, /^Hi Jody,/);
  assert.match(note, /ViViD Presents/);
  assert.ok(note.length <= LINKEDIN_CONNECTION_NOTE_MAX, `note is ${note.length} chars`);
  const longOrg = "The Association of Very Long Named Regional Performing Arts Presenters and Venue Operators ".repeat(4);
  assert.ok(buildLinkedinConnectionNote(contact, longOrg).length <= LINKEDIN_CONNECTION_NOTE_MAX);
  assert.match(buildLinkedinConnectionNote({ fullName: null, email: null, roleTitle: null }, "Acme"), /^Hi there,/);
  const dm = buildLinkedinDirectMessage(contact, "ViViD Presents");
  assert.match(dm, /Hi Jody,/);
  assert.match(dm, /crowdsourcechoir\.com/);

  // Outreach state lives in import_metadata and never clobbers other keys
  const now = "2026-12-14T18:00:00.000Z";
  const base = { seededManually: true };
  assert.deepEqual(readLinkedinState(base), { sentAt: null, repliedAt: null, kind: null });
  const sent = applyLinkedinAction(base, "sent", now, "connection_note");
  assert.equal(sent?.seededManually, true);
  assert.deepEqual(readLinkedinState(sent), { sentAt: now, repliedAt: null, kind: "connection_note" });
  assert.equal(linkedinStatusLabel(readLinkedinState(sent))?.text, "LinkedIn sent");
  const replied = applyLinkedinAction(sent, "replied", "2026-12-15T18:00:00.000Z");
  assert.equal(readLinkedinState(replied).sentAt, now);
  assert.equal(readLinkedinState(replied).repliedAt, "2026-12-15T18:00:00.000Z");
  assert.equal(linkedinStatusLabel(readLinkedinState(replied))?.text, "LinkedIn replied");
  assert.deepEqual(applyLinkedinAction(sent, "reset", now), { seededManually: true });
  assert.equal(applyLinkedinAction({ linkedin: { sentAt: now } }, "reset", now), null);

  // Hunter response parsing
  const hit = parseHunterLinkedinResponse(200, {
    data: {
      email: "jody@vividpresents.com",
      score: 80,
      first_name: "Jody",
      last_name: "Ramsammy",
      position: "CEO",
      domain: "vividpresents.com",
      verification: { status: "accept_all" },
      provenance: "inferred",
    },
  });
  assert.equal(hit.status, "found");
  assert.equal(hit.email, "jody@vividpresents.com");
  assert.equal(hit.verification, "accept_all");
  assert.equal(hit.person?.firstName, "Jody");
  assert.equal(contactStatusFromFinderVerification("accept_all"), "risky");
  assert.equal(contactStatusFromFinderVerification("valid"), "verified_deliverable");
  assert.equal(contactStatusFromFinderVerification("unknown"), "valid_format");

  const notIndexed = parseHunterLinkedinResponse(400, {
    errors: [{ details: "The profile associated with the provided LinkedIn handle does not exist in our database." }],
  });
  assert.equal(notIndexed.status, "not_found");
  assert.equal(notIndexed.email, null);
  assert.equal(parseHunterLinkedinResponse(200, { data: { email: null } }).status, "not_found");
  assert.equal(parseHunterLinkedinResponse(401, null).status, "error");
  assert.equal(parseHunterLinkedinResponse(429, { errors: [{ details: "Rate limit" }] }).status, "error");
  assert.equal(parseHunterLinkedinResponse(503, null).status, "error");

  console.log("linkedin tests passed");
}

main();
