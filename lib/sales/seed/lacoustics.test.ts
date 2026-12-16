import assert from "node:assert/strict";
import {
  LACOUSTICS_CONTACTS,
  LACOUSTICS_OFFICE_PHONE,
  LACOUSTICS_PRODUCT,
  LACOUSTICS_QUEUE_TITLE,
  LACOUSTICS_WEBSITE,
  lacousticsDraft,
} from "./lacoustics";

assert.equal(LACOUSTICS_CONTACTS.length, 3);
assert.deepEqual(
  LACOUSTICS_CONTACTS.map((contact) => contact.fullName),
  ["Tim Boot", "Olivier Maynard", "L-Acoustics team"]
);
assert.equal(LACOUSTICS_CONTACTS[0]?.email, "tim.boot@l-acoustics.com");
assert.equal(LACOUSTICS_CONTACTS[0]?.primary, true);
assert.equal(LACOUSTICS_CONTACTS[0]?.emailVerificationStatus, "verified_deliverable");
assert.equal(LACOUSTICS_CONTACTS[1]?.email, "olivier.maynard@l-acoustics.com");
assert.equal(LACOUSTICS_CONTACTS[1]?.primary, false);
assert.equal(LACOUSTICS_CONTACTS[2]?.email, "info@l-acoustics.com");
assert.equal(LACOUSTICS_CONTACTS[2]?.phone, LACOUSTICS_OFFICE_PHONE);
assert.equal(LACOUSTICS_CONTACTS.filter((contact) => contact.primary).length, 1);
assert.equal(LACOUSTICS_WEBSITE, "https://www.l-acoustics.com");
assert.equal(LACOUSTICS_PRODUCT, "Ambiance");
assert.match(LACOUSTICS_QUEUE_TITLE, /Ambiance/);

const tim = lacousticsDraft("Tim Boot");
assert.match(tim.subject, /Ambiance/);
assert.match(tim.body, /Hi Tim,/);
assert.match(tim.body, /collective voice/);
assert.match(tim.body, /participating venues/);

const team = lacousticsDraft("L-Acoustics team");
assert.match(team.body, /Hi there,/);
assert.doesNotMatch(team.body, /Hi L-Acoustics/);

console.log("lacoustics contacts ok");
