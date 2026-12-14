import { getContact } from "@/lib/sales/db/contacts";
import { getDraft, updateDraftAiCopy } from "@/lib/sales/db/outreach";
import { getOpportunity } from "@/lib/sales/db/opportunities";
import { getOrganization } from "@/lib/sales/db/organizations";
import { contactGreetingName } from "@/lib/sales/dedupe";
import { draftToPlainText } from "@/lib/sales/outreach/email-body-format";
import { buildConferenceDefaultEmail, isConferenceOutreach } from "@/lib/sales/outreach/conference-voice";
import { isOpenInitialDraft } from "@/lib/sales/outreach/reuse-sent-copy";

/** Unedited drafts still using the old "I hope you're doing well / I'm the founder" skeleton. */
export function isStaleConferenceDefault(body: string): boolean {
  const plain = draftToPlainText(body);
  return /I hope you're doing well/i.test(plain) && /founder of Crowdsource Choir/i.test(plain);
}

/**
 * When Joel opens a conference draft he has not edited, replace the old skeleton
 * with the current sent-mail shape. Leaves anything he has already rewritten.
 */
export async function refreshStaleConferenceDraft(draftId: string | null | undefined): Promise<void> {
  if (!draftId) return;
  const draft = await getDraft(draftId);
  if (!draft || !isOpenInitialDraft(draft)) return;
  if (draft.editedSubject || draft.editedBody) return;
  if (!isStaleConferenceDefault(draft.aiBody)) return;

  const opportunity = await getOpportunity(draft.opportunityId);
  if (!opportunity) return;
  if (
    !isConferenceOutreach({
      title: opportunity.title,
      eventOrInitiativeName: opportunity.eventOrInitiativeName,
    })
  ) {
    return;
  }
  const [organization, contact] = await Promise.all([
    getOrganization(opportunity.organizationId),
    draft.contactId ? getContact(draft.contactId) : Promise.resolve(null),
  ]);
  if (!organization) return;
  const event = (opportunity.eventOrInitiativeName ?? "").trim() || opportunity.title;
  const copy = buildConferenceDefaultEmail({
    firstName: contactGreetingName(contact),
    event,
    organizationName: organization.name,
  });
  await updateDraftAiCopy(draft.id, { aiSubject: copy.subject, aiBody: copy.body });
}
