import { assembleQueueItemDetailFromQueueItem } from "@/lib/sales/db/assemble";
import { createOutreachActivity } from "@/lib/sales/db/activities";
import { getContact, updateContact } from "@/lib/sales/db/contacts";
import { getOrganization } from "@/lib/sales/db/organizations";
import { getOpportunity } from "@/lib/sales/db/opportunities";
import { getQueueItem } from "@/lib/sales/db/queue";
import { extractDomain, looksLikePersonName } from "@/lib/sales/dedupe";
import { getHunterAccountCredits } from "@/lib/sales/enrichment/hunter-account";
import {
  contactStatusFromFinderVerification,
  findEmailByLinkedin,
} from "@/lib/sales/enrichment/hunter-linkedin";
import {
  applyLinkedinAction,
  readLinkedinState,
  type LinkedinAction,
  type LinkedinOutreachState,
} from "@/lib/sales/linkedin/state";
import { normalizeLinkedinProfileUrl } from "@/lib/sales/linkedin/url";
import { splitPersonName } from "@/lib/sales/seed/add-manual";
import { updateQueueContact } from "@/lib/sales/seed/update-contact";
import type { Contact, QueueItemDetail } from "@/lib/sales/types";

export type LinkedinFindEmailResult = {
  status: "found" | "not_found" | "error";
  contact: Contact;
  detail: QueueItemDetail | null;
  message: string;
  credits: { beforeUsed: number | null; afterUsed: number | null; delta: number | null };
};

async function detailFor(queueItemId: string | null): Promise<QueueItemDetail | null> {
  if (!queueItemId) return null;
  const item = await getQueueItem(queueItemId);
  return item ? assembleQueueItemDetailFromQueueItem(item) : null;
}

function creditDelta(before: number | null, after: number | null): number | null {
  if (before == null || after == null) return null;
  return Math.max(0, Math.round((after - before) * 10) / 10);
}

/**
 * Look up a work email from the contact's LinkedIn profile via Hunter Email Finder. Hunter falls
 * back to name + the org's website when it has not indexed the profile. 1 credit only on a hit.
 */
export async function findContactEmailViaLinkedin(input: {
  contactId: string;
  queueItemId?: string | null;
  linkedinUrl?: string | null;
}): Promise<LinkedinFindEmailResult> {
  const contact = await getContact(input.contactId);
  if (!contact) throw new Error("Contact not found.");
  const queueItemId = input.queueItemId ?? null;

  const url = normalizeLinkedinProfileUrl(input.linkedinUrl ?? contact.linkedinUrl);
  if (!url) throw new Error("Add the contact's LinkedIn profile link first (linkedin.com/in/...).");
  if (contact.email) throw new Error(`${contact.fullName ?? "This contact"} already has an email.`);

  const organization = await getOrganization(contact.organizationId);
  const domain = extractDomain(organization?.websiteUrl ?? organization?.domain ?? null);
  const names = looksLikePersonName(contact.fullName) ? splitPersonName(contact.fullName ?? "") : null;

  const before = await getHunterAccountCredits();
  const found = await findEmailByLinkedin({
    linkedinUrl: url,
    firstName: names?.firstName ?? null,
    lastName: names?.lastName ?? null,
    domain,
  });
  const after = found.status === "error" ? before : await getHunterAccountCredits();
  const credits = {
    beforeUsed: before.creditsUsed,
    afterUsed: after.creditsUsed,
    delta: creditDelta(before.creditsUsed, after.creditsUsed),
  };

  if (found.status !== "found" || !found.email) {
    const saved = contact.linkedinUrl === url ? contact : await updateContact(contact.id, { linkedinUrl: url });
    return {
      status: found.status,
      contact: saved,
      detail: await detailFor(queueItemId),
      message:
        found.status === "error"
          ? (found.error ?? "Hunter lookup failed.")
          : `${found.error ?? "Hunter did not find an email."} Free, no credit used. Use the LinkedIn route below instead.`,
      credits,
    };
  }

  const person = found.person;
  const fullName = looksLikePersonName(contact.fullName)
    ? (contact.fullName as string)
    : [person?.firstName, person?.lastName].filter(Boolean).join(" ") || (contact.fullName ?? "");
  const result = await updateQueueContact({
    contactId: contact.id,
    queueItemId,
    fullName,
    email: found.email,
    roleTitle: contact.roleTitle ? undefined : (person?.position ?? undefined),
    linkedinUrl: url,
    knownEmailVerification: contactStatusFromFinderVerification(found.verification),
  });

  const emailDomain = found.email.split("@")[1]?.toLowerCase() ?? null;
  const domainNote =
    domain && emailDomain && emailDomain !== domain
      ? ` Heads up: that address is at ${emailDomain}, not ${domain}. Check they still work there.`
      : "";
  const creditNote = credits.delta != null ? ` Hunter credits used: ${credits.delta}.` : "";
  return {
    status: "found",
    contact: result.contact,
    detail: result.detail,
    message: `Hunter found ${found.email} for ${result.contact.fullName ?? "this contact"} from LinkedIn.${domainNote}${creditNote}${result.message.replace(/^Updated [^.]*\./, "")}`,
    credits,
  };
}

export type LinkedinOutreachResult = {
  contact: Contact;
  state: LinkedinOutreachState;
  detail: QueueItemDetail | null;
  message: string;
};

const ACTION_VERB: Record<LinkedinAction, string> = {
  sent: "sent on LinkedIn",
  replied: "replied on LinkedIn",
  reset: "LinkedIn status cleared",
};

/** Record what Joel did by hand on LinkedIn. Nothing is sent from the app. */
export async function recordLinkedinOutreach(input: {
  contactId: string;
  queueItemId?: string | null;
  action: LinkedinAction;
  kind?: LinkedinOutreachState["kind"];
}): Promise<LinkedinOutreachResult> {
  const contact = await getContact(input.contactId);
  if (!contact) throw new Error("Contact not found.");
  if (input.action !== "reset" && !contact.linkedinUrl) {
    throw new Error("Add the contact's LinkedIn profile link first.");
  }

  const nowIso = new Date().toISOString();
  const importMetadata = applyLinkedinAction(contact.importMetadata, input.action, nowIso, input.kind);
  const saved = await updateContact(contact.id, { importMetadata });

  const queueItemId = input.queueItemId ?? null;
  const item = queueItemId ? await getQueueItem(queueItemId) : null;
  const opportunity = item ? await getOpportunity(item.opportunityId) : null;
  if (opportunity && input.action !== "reset") {
    const who = contact.fullName ?? "contact";
    const kindLabel =
      input.action === "sent" && input.kind === "direct_message" ? "Message" : input.action === "sent" ? "Connection note" : "Reply";
    await createOutreachActivity({
      opportunityId: opportunity.id,
      contactId: contact.id,
      activityType: "note",
      occurredAt: nowIso,
      metadata: {
        text: `LinkedIn: ${kindLabel} ${input.action === "sent" ? "sent to" : "from"} ${who}.`,
        channel: "linkedin",
        event: input.action,
        kind: input.kind ?? null,
        linkedinUrl: contact.linkedinUrl,
      },
    });
  }

  return {
    contact: saved,
    state: readLinkedinState(saved.importMetadata),
    detail: await detailFor(queueItemId),
    message: `${contact.fullName ?? "Contact"}: ${ACTION_VERB[input.action]}.`,
  };
}
