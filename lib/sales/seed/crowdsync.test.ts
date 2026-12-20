import assert from "node:assert/strict";
import {
  CROWDSYNC_CONTACTS,
  CROWDSYNC_NAME,
  CROWDSYNC_QUEUE_TITLE,
  CROWDSYNC_WEBSITE,
  crowdsyncDraft,
} from "./crowdsync";

assert.equal(CROWDSYNC_CONTACTS.length, 3);
assert.deepEqual(
  CROWDSYNC_CONTACTS.map((contact) => contact.fullName),
  ["Zach Earle", "Christopher Foote", "Lawrence Helfant"]
);
assert.equal(CROWDSYNC_CONTACTS[0]?.email, "zach.earle@crowdsynctechnology.com");
assert.equal(CROWDSYNC_CONTACTS[0]?.primary, true);
assert.equal(CROWDSYNC_CONTACTS[0]?.emailVerificationStatus, "unverified");
assert.equal(CROWDSYNC_CONTACTS[1]?.email, "christopher.foote@crowdsynctechnology.com");
assert.equal(CROWDSYNC_CONTACTS[2]?.email, null);
assert.equal(CROWDSYNC_NAME, "CrowdSync Technology");
assert.equal(CROWDSYNC_WEBSITE, "https://www.crowdsynctechnology.com");
assert.match(CROWDSYNC_QUEUE_TITLE, /partnership/);

const draft = crowdsyncDraft("Zach Earle");
assert.match(draft.subject, /CrowdSync/);
assert.match(draft.body, /Hi Zach,/);
assert.match(draft.body, /partnership/);
assert.match(draft.body, /LED wristbands/);

console.log("crowdsync contacts ok");
