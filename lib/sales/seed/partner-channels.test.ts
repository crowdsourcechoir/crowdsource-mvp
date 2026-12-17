import assert from "node:assert/strict";
import { PARTNER_CHANNEL_SEEDS, partnerChannelDraft } from "./partner-channels";

assert.equal(PARTNER_CHANNEL_SEEDS.length, 5);
assert.deepEqual(
  PARTNER_CHANNEL_SEEDS.map((seed) => [seed.channel, seed.name]),
  [
    ["dmc", "Event Experience"],
    ["dmc", "PRA"],
    ["amc", "Smithbucklin"],
    ["amc", "Kellen"],
    ["amc", "Association Management Center"],
  ]
);

for (const seed of PARTNER_CHANNEL_SEEDS) {
  assert.equal(seed.contacts.length, 3);
  assert.equal(seed.contacts.filter((contact) => contact.primary).length, 1);
  assert.equal(seed.primaryEmail, seed.contacts.find((contact) => contact.primary)?.email);
  assert.equal(seed.salesInitiative, "booking_agents");
  assert.match(seed.manualQueueTitle ?? "", seed.channel === "dmc" ? /DMC/ : /association management/);
}

const eventExperience = PARTNER_CHANNEL_SEEDS[0];
assert.equal(eventExperience?.websiteUrl, "https://www.eventexperience.com");
assert.deepEqual(
  eventExperience?.contacts.map((contact) => contact.fullName),
  ["Michelle Couch", "Josh Couch", "Jimmie Galaites"]
);
assert.equal(eventExperience?.contacts[0]?.roleTitle, "President, DMCP");
assert.equal(eventExperience?.contacts[2]?.roleTitle, "Creative Director");
assert.equal(eventExperience?.contacts[0]?.emailVerificationStatus, "risky");

const dmc = partnerChannelDraft("dmc", "Michelle Couch", "Event Experience");
assert.match(dmc.body, /Hi Michelle,/);
assert.match(dmc.body, /recommend and book/);
assert.doesNotMatch(dmc.body, /game-day|fans/);

const amc = partnerChannelDraft("amc", "Betty Taylor", "Kellen");
assert.match(amc.subject, /Anthem/);
assert.match(amc.body, /Hi Betty,/);
assert.match(amc.body, /association/);
assert.doesNotMatch(amc.body, /game-day/);

console.log("partner channels ok");
