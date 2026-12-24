import assert from "node:assert/strict";
import { isPlausibleEmail, looksLikePersonName } from "@/lib/sales/dedupe";
import { isSportsTeamOrAthleticsOpportunity } from "@/lib/sales/queue/pnw-sports-priority";
import { LEADA_WEEK52_LEADS, buildLeadaDraft, leadMatchesExistingName } from "./leada-week52";

function main() {
  assert.equal(LEADA_WEEK52_LEADS.length, 12);
  const fashion = LEADA_WEEK52_LEADS.find((lead) => lead.leadaId === "LDA-CRO-2026W52-003");
  assert.ok(fashion?.contact?.email);
  assert.equal(fashion?.contact?.fullName, "Emilie Lewis");
  assert.ok(isPlausibleEmail(fashion!.contact!.email!));
  assert.ok(looksLikePersonName(fashion!.contact!.fullName));

  const draft = buildLeadaDraft(fashion!, "Emilie Lewis");
  assert.equal(draft.subject, "Crowdsource Choir + Fashion Innovation Summit");
  assert.match(draft.body, /Hi Emilie,/);
  assert.match(draft.body, /Song Garden/);
  assert.match(draft.body, /Boston/);
  assert.match(draft.body, /Are you the right person to connect with about this\?/);
  assert.doesNotMatch(draft.body, /sing-along/i);
  assert.doesNotMatch(draft.body, /Crowd Source Choir/);

  const capital = LEADA_WEEK52_LEADS.find((lead) => lead.name === "Capital Group")!;
  assert.equal(capital.contact?.email, null);
  const capitalDraft = buildLeadaDraft(capital, "Ajith Krishnankutty");
  assert.match(capitalDraft.body, /live audience into the choir/);
  assert.doesNotMatch(capitalDraft.body, /sing-along/i);

  for (const lead of LEADA_WEEK52_LEADS) {
    assert.equal(
      isSportsTeamOrAthleticsOpportunity({
        organizationName: lead.name,
        opportunityTitle: lead.title,
      }),
      false,
      lead.name
    );
    if (lead.contact?.email) assert.ok(isPlausibleEmail(lead.contact.email), lead.contact.email);
    else if (lead.contact) assert.equal(lead.contact.email, null);
  }

  assert.equal(leadMatchesExistingName(fashion!, "FASHION by Informa"), true);
  assert.equal(leadMatchesExistingName(fashion!, "CREATE — Informa"), false);
  console.log("leada week 52 tests passed");
}

main();
