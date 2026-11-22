import assert from "node:assert/strict";
import { classifyDealType } from "@/lib/sales/business-model";
import { classifyQueueCategory } from "@/lib/sales/queue/category";
import { SUNO_PARTNERSHIP_DEAL_TYPE, SUNO_PARTNERSHIP_SEED } from "./suno-partnership";

function main() {
  assert.equal(SUNO_PARTNERSHIP_SEED.name, "Suno");
  assert.equal(SUNO_PARTNERSHIP_SEED.websiteUrl, "https://suno.com");
  assert.equal(SUNO_PARTNERSHIP_SEED.organizationTypeKey, "corporation");
  assert.equal(SUNO_PARTNERSHIP_SEED.salesInitiative, "sponsor_partners");
  assert.equal(SUNO_PARTNERSHIP_SEED.opportunityTypeKey, "other");
  assert.equal(SUNO_PARTNERSHIP_SEED.forceManualQueue, true);
  assert.equal(SUNO_PARTNERSHIP_SEED.locationCity, "Los Angeles");
  assert.equal(SUNO_PARTNERSHIP_SEED.locationRegion, "CA");
  assert.equal(SUNO_PARTNERSHIP_SEED.contacts.length, 1);
  assert.equal(SUNO_PARTNERSHIP_DEAL_TYPE, "sponsorship");

  assert.equal(
    classifyQueueCategory({
      salesInitiative: SUNO_PARTNERSHIP_SEED.salesInitiative,
      organizationName: SUNO_PARTNERSHIP_SEED.name,
    }),
    "sponsors"
  );
  assert.equal(
    classifyDealType({ salesInitiative: SUNO_PARTNERSHIP_SEED.salesInitiative }),
    "sponsorship"
  );

  const sam = SUNO_PARTNERSHIP_SEED.contacts[0];
  assert.equal(sam.fullName, "Sam Berger");
  assert.equal(sam.email, "sam.berger@suno.com");
  assert.equal(sam.roleTitle, "Senior Director of Artist Partnerships");
  assert.equal(sam.emailVerificationStatus, "verified_deliverable");
  assert.ok(sam.roleDescription?.includes("Los Angeles"));

  console.log("suno-partnership tests passed");
}

main();
