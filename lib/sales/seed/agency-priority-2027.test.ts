import assert from "node:assert/strict";
import { AGENCY_PRIORITY_LIST, AGENCY_PRIORITY_NEW_SEEDS } from "./agency-priority-2027";
import { EXPERIENTIAL_AGENCIES_SEEDS } from "./experiential-agencies";
import { ENTERTAINMENT_BOOKING_AGENCIES_SEEDS } from "./entertainment-booking-agencies";
import { normalizeLinkedinProfileUrl } from "../linkedin/url";

function main() {
  assert.equal(AGENCY_PRIORITY_LIST.length, 13);
  assert.deepEqual(
    AGENCY_PRIORITY_LIST.map((e) => e.priority),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]
  );

  // Agencies flagged alreadySeeded must appear in the older seed catalogs; new ones must not.
  const existingDomains = new Set(
    [...EXPERIENTIAL_AGENCIES_SEEDS, ...ENTERTAINMENT_BOOKING_AGENCIES_SEEDS].map((s) =>
      new URL(s.websiteUrl).hostname.replace(/^www\./, "")
    )
  );
  for (const e of AGENCY_PRIORITY_LIST) {
    const domain = new URL(e.websiteUrl).hostname.replace(/^www\./, "");
    assert.equal(existingDomains.has(domain), e.alreadySeeded, `${e.name} (${domain}) alreadySeeded flag`);
  }

  // New seeds: exactly the unseeded agencies, each queued with agency-domain emails.
  assert.deepEqual(
    AGENCY_PRIORITY_NEW_SEEDS.map((s) => s.name),
    AGENCY_PRIORITY_LIST.filter((e) => !e.alreadySeeded).map((e) => e.name)
  );
  for (const seed of AGENCY_PRIORITY_NEW_SEEDS) {
    assert.equal(seed.organizationTypeKey, "event_agency");
    assert.equal(seed.salesInitiative, "booking_agents");
    assert.equal(seed.forceManualQueue, true);
    assert.ok(seed.contacts.length >= 2, `${seed.name} has contacts`);
    assert.match(seed.manualQueueDescription ?? "", /Lead with /);
    const siteDomain = new URL(seed.websiteUrl).hostname.replace(/^www\./, "");
    for (const c of seed.contacts) {
      assert.ok(c.email.endsWith(`@${siteDomain}`), `${c.email} should be at ${siteDomain}`);
      assert.ok(c.emailVerificationStatus, `${c.fullName} has a verification status`);
      if (c.linkedinUrl) assert.ok(normalizeLinkedinProfileUrl(c.linkedinUrl), `${c.fullName} linkedin url`);
    }
  }
  assert.ok(!AGENCY_PRIORITY_NEW_SEEDS.some((s) => s.contacts.some((c) => c.email.includes("cramerinc"))));

  // Sports-marketing additions lead with Fan Chant, not Anthem.
  for (const name of ["160over90", "GMR Marketing", "Momentum Worldwide"]) {
    const seed = AGENCY_PRIORITY_NEW_SEEDS.find((s) => s.name === name);
    assert.ok(seed, name);
    assert.match(seed!.manualQueueDescription ?? "", /Fan Chant/);
  }

  console.log("agency-priority-2027 tests passed");
}

main();
