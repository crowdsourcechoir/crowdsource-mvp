import assert from "node:assert/strict";
import { MICROSOFT_IGNITE_SEED } from "./microsoft-ignite";

function main() {
  const seed = MICROSOFT_IGNITE_SEED;
  assert.equal(seed.name, "Microsoft Ignite");
  assert.equal(seed.organizationTypeKey, "conference");
  assert.equal(seed.salesInitiative, "tech_conferences");
  assert.equal(seed.opportunityTypeKey, "annual_conference");
  assert.equal(seed.eventDateEstimate, "2027-11-16");
  assert.equal(seed.forceManualQueue, true);
  assert.deepEqual(
    seed.contacts.map((contact) => contact.fullName),
    ["Vivian Eickhoff", "Olga Lymberis", "Angie Hopkins"]
  );
  for (const contact of seed.contacts) {
    assert.match(contact.email, /@microsoft\.com$/);
    assert.equal(contact.emailVerificationStatus, "verified_deliverable");
  }
  // Keynote speakers are on stage, not buyers.
  assert.equal(seed.contacts.some((contact) => /nadella|guthrie|althoff/i.test(contact.fullName)), false);

  console.log("microsoft-ignite tests passed");
}

main();
