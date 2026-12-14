import { listContactsForOrganization } from "@/lib/sales/db/contacts";
import { listDraftsForOpportunity, updateDraftAiCopy } from "@/lib/sales/db/outreach";
import { contactGreetingName } from "@/lib/sales/dedupe";
import { isExternalSentDraft } from "@/lib/sales/outreach/external-sent";
import {
  isOpenInitialDraft,
  personalizeSentCopy,
  visibleDraftCopy,
} from "@/lib/sales/outreach/reuse-sent-copy";

/**
 * After an initial email goes out, every other open draft on that opportunity
 * becomes that send. Subject stays. The greeting name is the only edit.
 */
export async function defaultOpenDraftsToLatestSend(input: {
  organizationId: string;
  opportunityId: string;
  sentContactId: string | null;
  subject: string;
  body: string;
}): Promise<number> {
  const subject = input.subject.trim();
  const body = input.body.trim();
  if (!subject || !body) return 0;
  if (isExternalSentDraft({ aiSubject: subject, aiBody: body, editedSubject: null, editedBody: null })) return 0;

  const [drafts, contacts] = await Promise.all([
    listDraftsForOpportunity(input.opportunityId),
    listContactsForOrganization(input.organizationId),
  ]);
  const contactById = new Map(contacts.map((contact) => [contact.id, contact]));
  const targets = drafts.filter(
    (draft) => isOpenInitialDraft(draft) && draft.contactId !== input.sentContactId
  );

  let updated = 0;
  const CONCURRENCY = 5;
  for (let i = 0; i < targets.length; i += CONCURRENCY) {
    const batch = targets.slice(i, i + CONCURRENCY);
    const wrote = await Promise.all(
      batch.map(async (draft) => {
        const contact = draft.contactId ? contactById.get(draft.contactId) : null;
        const next = personalizeSentCopy({ subject, body }, contactGreetingName(contact));
        const current = visibleDraftCopy(draft);
        if (current.subject === next.subject.trim() && current.body === next.body.trim()) return false;
        await updateDraftAiCopy(draft.id, {
          aiSubject: next.subject,
          aiBody: next.body,
          clearEdited: true,
        });
        return true;
      })
    );
    updated += wrote.filter(Boolean).length;
  }
  return updated;
}
