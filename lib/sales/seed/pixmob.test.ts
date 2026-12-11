import assert from "node:assert/strict";
import {
  PIXMOB_CONTACTS,
  PIXMOB_PRODUCT,
  PIXMOB_QUEUE_TITLE,
  PIXMOB_WEBSITE,
  pixmobDraft,
} from "./pixmob";

assert.equal(PIXMOB_CONTACTS.length, 3);
assert.deepEqual(
  PIXMOB_CONTACTS.map((contact) => contact.fullName),
  ["Jean-Olivier Dalphond", "Paul Reuwer", "Pauline Rosen"]
);
assert.equal(PIXMOB_CONTACTS[0]?.email, "dalphond@pixmob.com");
assert.equal(PIXMOB_CONTACTS[0]?.primary, true);
assert.equal(PIXMOB_CONTACTS[1]?.email, "reuwer@pixmob.com");
assert.equal(PIXMOB_CONTACTS[2]?.email, "pr@pixmob.com");
assert.equal(PIXMOB_WEBSITE, "https://pixmob.com");
assert.equal(PIXMOB_PRODUCT, "PixMob GO");
assert.match(PIXMOB_QUEUE_TITLE, /partnership and sponsorship/);

const draft = pixmobDraft("Jean-Olivier Dalphond");
assert.match(draft.subject, /PixMob GO/);
assert.match(draft.body, /Hi Jean-Olivier,/);
assert.match(draft.body, /partnership/);
assert.match(draft.body, /sponsorship/);
assert.match(draft.body, /PixMob GO/);

console.log("pixmob contacts ok");
