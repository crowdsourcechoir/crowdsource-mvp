import assert from "node:assert/strict";
import { VIVID_PRESENTS_SEED } from "./vivid-presents";

function main() {
  const seed = VIVID_PRESENTS_SEED;
  assert.equal(seed.name, "ViViD Presents");
  assert.equal(seed.websiteUrl, "https://vividpresents.com");
  assert.equal(seed.organizationTypeKey, "event_agency");
  assert.equal(seed.salesInitiative, "sponsor_partners");
  assert.equal(seed.forceManualQueue, true);
  assert.equal(seed.runPipeline, false);
  assert.deepEqual(
    seed.contacts.map((contact) => contact.fullName),
    ["Jody Ramsammy", "Marc Pospisil", "Aleksey Weyman"]
  );
  assert.deepEqual(
    seed.contacts.map((contact) => contact.email),
    ["jody@vividpresents.com", "marc@vividpresents.com", "aleksey@vividpresents.com"]
  );
  for (const contact of seed.contacts) {
    assert.equal(contact.emailVerificationStatus, "risky");
  }
  assert.match(seed.manualQueueDescription ?? "", /Rave Choir/);

  console.log("vivid-presents tests passed");
}

main();
