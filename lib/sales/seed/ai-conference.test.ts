import assert from "node:assert/strict";
import {
  AI_CONFERENCE_CONTACTS,
  AI_CONFERENCE_EVENT_DATE,
  AI_CONFERENCE_WEBSITE,
} from "./ai-conference";

assert.equal(AI_CONFERENCE_CONTACTS.length, 3);
assert.deepEqual(
  AI_CONFERENCE_CONTACTS.map((contact) => contact.fullName),
  ["Shon Burton", "Karlee Vincent", "Sheri Graeber"]
);
assert.equal(AI_CONFERENCE_CONTACTS[0]?.email, "shon@aiconference.com");
assert.equal(AI_CONFERENCE_CONTACTS[1]?.email, "kvincent@aiconference.com");
assert.equal(AI_CONFERENCE_CONTACTS[2]?.email, "sgraeber@aiconference.com");
assert.equal(AI_CONFERENCE_WEBSITE, "https://aiconference.com/about/");
assert.equal(AI_CONFERENCE_EVENT_DATE, "2027-10-12");

console.log("ai conference contacts ok");
