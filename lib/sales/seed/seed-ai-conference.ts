import { createContact, findExistingContact, listContactsForOrganization, updateContact } from "@/lib/sales/db/contacts";
import { findOrganizationTypeByKey } from "@/lib/sales/db/lookups";
import { listOpportunitiesForOrganization } from "@/lib/sales/db/opportunities";
import {
  createOrganization,
  findExistingOrganization,
  updateOrganization,
} from "@/lib/sales/db/organizations";
import { createOrUpdateQueueItem, getInitialQueueItemByOpportunity } from "@/lib/sales/db/queue";
import { withSalesInitiative } from "@/lib/sales/initiatives";
import { ensureContactDrafts, enqueueOrgManually } from "@/lib/sales/seed/enqueue-manual";
import {
  AI_CONFERENCE_CONTACTS,
  AI_CONFERENCE_EVENT_DATE,
  AI_CONFERENCE_EVENT_NAME,
  AI_CONFERENCE_NAME,
  AI_CONFERENCE_QUEUE_DESCRIPTION,
  AI_CONFERENCE_QUEUE_TITLE,
  AI_CONFERENCE_WEBSITE,
  type AiConferenceContact,
} from "@/lib/sales/seed/ai-conference";
import type { Organization } from "@/lib/sales/types";

const SEEDED_FLAG = "aiConferenceSeeded";

export type SeedAiConferenceResult = {
  ok: boolean;
  skipped: boolean;
  createdOrganization: boolean;
  organizationId: string | null;
  organizationName: string | null;
  contactsCreated: number;
  contactsUpdated: number;
  queueItemId: string | null;
  contacts: Array<{ fullName: string; email: string | null; roleTitle: string }>;
  error: string | null;
};

function emptyResult(error: string | null, partial?: Partial<SeedAiConferenceResult>): SeedAiConferenceResult {
  return {
    ok: !error,
    skipped: false,
    createdOrganization: false,
    organizationId: null,
    organizationName: null,
    contactsCreated: 0,
    contactsUpdated: 0,
    queueItemId: null,
    contacts: [],
    error,
    ...partial,
  };
}

export async function findAiConferenceOrganization(): Promise<Organization | null> {
  return findExistingOrganization(AI_CONFERENCE_NAME, AI_CONFERENCE_WEBSITE);
}

async function upsertContact(organizationId: string, spec: AiConferenceContact): Promise<"created" | "updated"> {
  const email = spec.email.trim().toLowerCase();
  const existing = await findExistingContact(organizationId, email, spec.fullName);
  const importMetadata = {
    ...(existing?.importMetadata ?? {}),
    seededManually: true,
    aiConferenceContact: true,
    roleDescription: spec.roleDescription,
    hunterVerification: "valid",
    sourceUrl: AI_CONFERENCE_WEBSITE,
  };
  if (existing) {
    await updateContact(existing.id, {
      fullName: spec.fullName,
      roleTitle: spec.roleTitle,
      roleCategory: spec.roleCategory,
      email,
      emailVerificationStatus: "verified_deliverable",
      importMetadata,
    });
    return "updated";
  }
  await createContact({
    organizationId,
    fullName: spec.fullName,
    roleTitle: spec.roleTitle,
    roleCategory: spec.roleCategory,
    email,
    source: "manual",
    emailVerificationStatus: "verified_deliverable",
    importMetadata,
  });
  return "created";
}

/** Idempotent. A second run is a no-op unless force is set. */
export async function seedAiConference(options?: { force?: boolean }): Promise<SeedAiConferenceResult> {
  const force = Boolean(options?.force);
  let organization = await findAiConferenceOrganization();
  const meta = (organization?.importMetadata ?? {}) as Record<string, unknown>;
  if (organization && !force && meta[SEEDED_FLAG] === true) {
    return emptyResult(null, {
      ok: true,
      skipped: true,
      organizationId: organization.id,
      organizationName: organization.name,
    });
  }

  let createdOrganization = false;
  if (!organization) {
    const orgType = await findOrganizationTypeByKey("conference");
    organization = await createOrganization({
      name: AI_CONFERENCE_NAME,
      websiteUrl: AI_CONFERENCE_WEBSITE,
      locationCity: "San Francisco",
      locationRegion: "CA",
      locationCountry: "US",
      organizationTypeId: orgType?.id ?? null,
      source: "manual",
      isExistingClient: false,
      importMetadata: withSalesInitiative(
        {
          seededWithContacts: true,
          eventName: AI_CONFERENCE_EVENT_NAME,
          eventDate: AI_CONFERENCE_EVENT_DATE,
          venue: "Moscone West, San Francisco",
        },
        "tech_conferences"
      ),
    });
    createdOrganization = true;
  }

  let contactsCreated = 0;
  let contactsUpdated = 0;
  for (const spec of AI_CONFERENCE_CONTACTS) {
    const outcome = await upsertContact(organization.id, spec);
    if (outcome === "created") contactsCreated += 1;
    else contactsUpdated += 1;
  }

  const opportunities = await listOpportunitiesForOrganization(organization.id);
  const queuedOpportunities = [];
  for (const candidate of opportunities) {
    const item = await getInitialQueueItemByOpportunity(candidate.id);
    if (item) queuedOpportunities.push({ opportunity: candidate, item });
  }
  const open = queuedOpportunities.find((row) => row.item.status === "pending") ?? queuedOpportunities[0] ?? null;
  let queueItemId: string | null = null;

  if (!open) {
    const queued = await enqueueOrgManually({
      organization,
      title: AI_CONFERENCE_QUEUE_TITLE,
      description: AI_CONFERENCE_QUEUE_DESCRIPTION,
      eventOrInitiativeName: AI_CONFERENCE_EVENT_NAME,
      eventDateEstimate: AI_CONFERENCE_EVENT_DATE,
      eventDateConfidence: "confirmed",
      opportunityTypeKey: "annual_conference",
      totalScoreHint: 76,
    });
    queueItemId = queued.queueItemId;
  } else {
    const drafts = await ensureContactDrafts({
      organization,
      opportunityId: open.opportunity.id,
      opportunityTypeKey: "annual_conference",
      eventName: open.opportunity.eventOrInitiativeName ?? AI_CONFERENCE_EVENT_NAME,
    });
    if (open.item.status === "pending") {
      const refreshed = await createOrUpdateQueueItem({
        opportunityId: open.opportunity.id,
        outreachDraftId: open.item.outreachDraftId ?? drafts.primaryDraft.id,
        prospectScoreId: open.item.prospectScoreId,
        touchCreatedAt: contactsCreated > 0,
      });
      queueItemId = refreshed.id;
    } else {
      queueItemId = open.item.id;
    }
  }

  const latest = (await findAiConferenceOrganization()) ?? organization;
  await updateOrganization(latest.id, {
    importMetadata: {
      ...(latest.importMetadata ?? {}),
      [SEEDED_FLAG]: true,
      aiConferenceSeededAt: new Date().toISOString(),
    },
  });

  const stored = await listContactsForOrganization(latest.id);
  const wanted = new Set(AI_CONFERENCE_CONTACTS.map((contact) => contact.fullName.toLowerCase()));
  const contacts = stored
    .filter((contact) => contact.fullName && wanted.has(contact.fullName.toLowerCase()))
    .map((contact) => ({
      fullName: contact.fullName ?? "",
      email: contact.email,
      roleTitle: contact.roleTitle ?? "",
    }));

  return {
    ok: true,
    skipped: false,
    createdOrganization,
    organizationId: latest.id,
    organizationName: latest.name,
    contactsCreated,
    contactsUpdated,
    queueItemId,
    contacts,
    error: null,
  };
}

/** Names and counts only. Safe for the public cron status check. */
export async function getAiConferenceStatus(): Promise<{
  present: boolean;
  markedSeeded: boolean;
  organizationName: string | null;
  contactCount: number;
  matchedContactNames: string[];
  done: boolean;
}> {
  const organization = await findAiConferenceOrganization();
  if (!organization) {
    return {
      present: false,
      markedSeeded: false,
      organizationName: null,
      contactCount: 0,
      matchedContactNames: [],
      done: false,
    };
  }
  const meta = (organization.importMetadata ?? {}) as Record<string, unknown>;
  const stored = await listContactsForOrganization(organization.id);
  const wanted = new Set(AI_CONFERENCE_CONTACTS.map((contact) => contact.fullName.toLowerCase()));
  const matchedContactNames = stored
    .map((contact) => contact.fullName)
    .filter((name): name is string => Boolean(name && wanted.has(name.toLowerCase())));
  const markedSeeded = meta[SEEDED_FLAG] === true;
  return {
    present: true,
    markedSeeded,
    organizationName: organization.name,
    contactCount: stored.length,
    matchedContactNames,
    done: markedSeeded && matchedContactNames.length === AI_CONFERENCE_CONTACTS.length,
  };
}
