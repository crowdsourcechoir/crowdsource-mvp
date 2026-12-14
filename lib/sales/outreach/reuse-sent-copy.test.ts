import assert from "node:assert/strict";
import { buildConferenceDefaultEmail } from "./conference-voice";
import { latestSentInitialCopy, personalizeSentCopy, retargetSentEmail } from "./reuse-sent-copy";
import type { OutreachDraft } from "../types";

const leah = `Hi Leah,

I'm reaching out to explore bringing Crowdsource Choir to the ANA Creator Marketing Conference.

Are you the right person to connect with about this?

Best,

Joel`;

const html = "<p>Hi Leah,</p><p>I'm reaching out to explore bringing Crowdsource Choir to the conference.</p>";

assert.equal(
  retargetSentEmail(leah, "Maya"),
  leah.replace("Hi Leah,", "Hi Maya,")
);
assert.equal(retargetSentEmail(html, "Maya"), html.replace("Hi Leah,", "Hi Maya,"));
assert.equal(personalizeSentCopy({ subject: "Crowdsource Choir + ANA", body: leah }, "Sam").subject, "Crowdsource Choir + ANA");
assert.match(personalizeSentCopy({ subject: "Crowdsource Choir + ANA", body: leah }, "Sam").body, /^Hi Sam,/);
assert.doesNotMatch(personalizeSentCopy({ subject: "Crowdsource Choir + ANA", body: leah }, "Sam").body, /Leah/);

const conference = buildConferenceDefaultEmail({
  firstName: "Leah",
  event: "ANA Creator Marketing Conference",
  organizationName: "ANA",
});
assert.match(conference.subject, /Crowdsource Choir \+ ANA Creator Marketing Conference/);
assert.match(conference.body, /^Hi Leah,/);
assert.match(conference.body, /2,000\+ educators/);
assert.match(conference.body, /youtube\.com\/shorts\/xihYC2S7Fp0/);
assert.match(conference.body, /Are you the right person to connect with about this\?/);
assert.doesNotMatch(conference.body, /I hope you're doing well/);
assert.doesNotMatch(conference.body, /schedule a quick call/);

function draft(partial: Partial<OutreachDraft> & Pick<OutreachDraft, "id" | "status" | "updatedAt">): OutreachDraft {
  return {
    opportunityId: "opp",
    contactId: "c",
    pipelineRunId: null,
    templateId: null,
    kind: "initial",
    aiSubject: "Old",
    aiBody: "Hi Old,",
    editedSubject: null,
    editedBody: null,
    qaFlags: null,
    confidenceScore: null,
    createdAt: partial.updatedAt,
    ...partial,
  };
}

const latest = latestSentInitialCopy([
  draft({
    id: "old",
    status: "approved",
    updatedAt: "2026-12-01T00:00:00.000Z",
    editedSubject: "First",
    editedBody: "Hi Leah,\n\nFirst send.",
    contactId: "leah",
  }),
  draft({
    id: "new",
    status: "approved_with_edits",
    updatedAt: "2026-12-14T00:00:00.000Z",
    aiSubject: "Crowdsource Choir + ANA",
    aiBody: "Hi Leah,\n\nLatest.",
    contactId: "leah",
  }),
  draft({
    id: "stub",
    status: "approved",
    updatedAt: "2026-12-20T00:00:00.000Z",
    aiSubject: "Sent from Gmail",
    aiBody: "Recorded as already emailed outside this app. This is not a sendable draft.",
  }),
]);
assert.equal(latest?.subject, "Crowdsource Choir + ANA");
assert.match(latest?.body ?? "", /Latest/);

console.log("reuse-sent-copy tests passed");
