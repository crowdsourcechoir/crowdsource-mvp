import assert from "node:assert/strict";
import { FANATICS_FEST_SEED } from "./fanatics-fest";

function main() {
  const seed = FANATICS_FEST_SEED;
  assert.equal(seed.name, "Fanatics Fest");
  assert.equal(seed.websiteUrl, "https://fanaticsfest.com");
  assert.equal(seed.organizationTypeKey, "festival");
  assert.equal(seed.salesInitiative, "sports_fan_culture");
  assert.equal(seed.forceManualQueue, true);
  assert.equal(seed.runPipeline, false);
  assert.equal(seed.eventDateEstimate, "2027-06-24");
  assert.equal(seed.eventDateConfidence, "confirmed");
  assert.deepEqual(
    seed.contacts.map((contact) => contact.fullName),
    ["Lance Fensterman", "EJ Laratta", "Cody DeBacker"]
  );
  assert.deepEqual(
    seed.contacts.map((contact) => contact.email),
    ["lfensterman@fanaticsinc.com", "ejlaratta@fanaticsinc.com", "cdebacker@fanaticsinc.com"]
  );
  for (const contact of seed.contacts) {
    assert.equal(contact.emailVerificationStatus, "verified_deliverable");
  }
  assert.match(seed.manualQueueDescription ?? "", /Javits Center/);

  console.log("fanatics-fest tests passed");
}

main();
