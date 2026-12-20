import { refreshAutoSendPlan } from "@/lib/sales/autosend/tick";
import {
  createContact,
  findExistingContact,
  listContactsForOrganization,
  updateContact,
} from "@/lib/sales/db/contacts";
import { findOrganizationTypeByKey } from "@/lib/sales/db/lookups";
import {
  getOpportunity,
  listOpportunitiesForOrganization,
  updateOpportunityImportMetadata,
} from "@/lib/sales/db/opportunities";
import {
  createOrganization,
  findExistingOrganization,
  getOrganization,
  updateOrganization,
} from "@/lib/sales/db/organizations";
import { listDraftsForOpportunity, updateDraftAiCopy } from "@/lib/sales/db/outreach";
import { createOrUpdateQueueItem, getInitialQueueItemByOpportunity } from "@/lib/sales/db/queue";
import { withSalesInitiative } from "@/lib/sales/initiatives";
import { enqueueOrgManually } from "@/lib/sales/seed/enqueue-manual";
import {
  CROWDSYNC_CONTACTS,
  CROWDSYNC_NAME,
  CROWDSYNC_PRODUCT,
  CROWDSYNC_PRODUCT_URL,
  CROWDSYNC_QUEUE_DESCRIPTION,
  CROWDSYNC_QUEUE_TITLE,
  CROWDSYNC_WEBSITE,
  crowdsyncDraft,
} from "@/lib/sales/seed/crowdsync";
import type { Contact, Organization } from "@/lib/sales/types";

const SEEDED_FLAG = "crowdsyncSeeded";

export async function findCrowdsyncOrganization(): Promise<Organization | null> {
  return findExistingOrganization(CROWDSYNC_NAME, CROWDSYNC_WEBSITE);
}

function contactEmails(): string[] {
  return CROWDSYNC_CONTACTS.map((contact) => contact.email?.trim().toLowerCase() ?? "").filter(Boolean);
}

export function crowdsyncMetadata(
  existing: Record<string, unknown> | null | undefined,
  nowIso: string
): Record<string, unknown> {
  const note = `Product interest: ${CROWDSYNC_PRODUCT}. Partnership. ${CROWDSYNC_PRODUCT_URL}. Hunter account restricted; published emails are unverified.`;
  const priorNotes = typeof existing?.operatorNotes === "string" ? existing.operatorNotes.trim() : "";
  const operatorNotes =
    priorNotes && !priorNotes.includes("CrowdSync")
      ? `${note}\n\n---\n${priorNotes}`.slice(0, 4000)
      : priorNotes || note;

  return withSalesInitiative(
    {
      ...(existing ?? {}),
      operatorNotes,
      productInterest: CROWDSYNC_PRODUCT,
      productUrl: CROWDSYNC_PRODUCT_URL,
      businessCategory: "commissioned",
      productExperience: "custom_activation",
      dealType: "strategic_partnership",
      editionBloom: CROWDSYNC_PRODUCT,
      revenueEngine: "partnership",
      hunterCreditsSpent: 0,
      hunterRestricted: true,
      [SEEDED_FLAG]: true,
      crowdsyncSeededAt: nowIso,
    },
    "sponsor_partners"
  );
}

export type SeedCrowdsyncResult = {
  ok: boolean;
  skipped: boolean;
  createdOrganization: boolean;
  organizationId: string | null;
  organizationName: string | null;
  queueItemId: string | null;
  contacts: Array<{ fullName: string; email: string | null; roleTitle: string }>;
  error: string | null;
};

export async function seedCrowdsync(options?: { force?: boolean }): Promise<SeedCrowdsyncResult> {
  const force = Boolean(options?.force);
  const nowIso = new Date().toISOString();
  try {
    let organization = await findCrowdsyncOrganization();
    const prior = (organization?.importMetadata ?? {}) as Record<string, unknown>;
    if (organization && !force && prior[SEEDED_FLAG] === true) {
      return {
        ok: true,
        skipped: true,
        createdOrganization: false,
        organizationId: organization.id,
        organizationName: organization.name,
        queueItemId: null,
        contacts: [],
        error: null,
      };
    }

    const orgType = await findOrganizationTypeByKey("corporation");
    let createdOrganization = false;
    if (!organization) {
      organization = await createOrganization({
        name: CROWDSYNC_NAME,
        websiteUrl: CROWDSYNC_WEBSITE,
        locationCity: "New York",
        locationRegion: "NY",
        locationCountry: "US",
        organizationTypeId: orgType?.id ?? null,
        source: "manual",
        isExistingClient: false,
        importMetadata: crowdsyncMetadata(null, nowIso),
      });
      createdOrganization = true;
    }

    let primaryContactId: string | null = null;
    for (const spec of CROWDSYNC_CONTACTS) {
      const email = spec.email?.trim().toLowerCase() || null;
      const existing = await findExistingContact(organization.id, email, spec.fullName);
      const importMetadata = {
        ...(existing?.importMetadata ?? {}),
        seededManually: true,
        crowdsyncContact: true,
        roleDescription: spec.roleDescription,
        hunterVerification: spec.hunterVerification,
        sourceUrl: CROWDSYNC_PRODUCT_URL,
      };
      let saved: Contact;
      if (existing) {
        saved = await updateContact(existing.id, {
          fullName: spec.fullName,
          roleTitle: spec.roleTitle,
          roleCategory: spec.roleCategory,
          email,
          phone: spec.phone ?? existing.phone,
          linkedinUrl: spec.linkedinUrl ?? existing.linkedinUrl,
          emailVerificationStatus: spec.emailVerificationStatus,
          importMetadata,
        });
      } else {
        saved = await createContact({
          organizationId: organization.id,
          fullName: spec.fullName,
          roleTitle: spec.roleTitle,
          roleCategory: spec.roleCategory,
          email,
          phone: spec.phone ?? null,
          linkedinUrl: spec.linkedinUrl ?? null,
          source: "manual",
          emailVerificationStatus: spec.emailVerificationStatus,
          importMetadata,
        });
      }
      if (spec.primary) primaryContactId = saved.id;
    }

    const queued = await enqueueOrgManually({
      organization,
      title: CROWDSYNC_QUEUE_TITLE,
      description: CROWDSYNC_QUEUE_DESCRIPTION,
      eventOrInitiativeName: CROWDSYNC_PRODUCT,
      eventDateEstimate: null,
      eventDateConfidence: "unknown",
      opportunityTypeKey: "other",
      totalScoreHint: 72,
      onlyEmails: contactEmails(),
    });

    const latest = (await getOrganization(organization.id)) ?? organization;
    await updateOrganization(latest.id, {
      websiteUrl: latest.websiteUrl ?? CROWDSYNC_WEBSITE,
      locationCity: latest.locationCity ?? "New York",
      locationRegion: latest.locationRegion ?? "NY",
      locationCountry: latest.locationCountry ?? "US",
      organizationTypeId: latest.organizationTypeId ?? orgType?.id ?? null,
      importMetadata: crowdsyncMetadata(latest.importMetadata, nowIso),
    });

    const opp = await getOpportunity(queued.opportunityId);
    await updateOpportunityImportMetadata(queued.opportunityId, {
      ...(opp?.importMetadata ?? {}),
      productInterest: CROWDSYNC_PRODUCT,
      productUrl: CROWDSYNC_PRODUCT_URL,
      businessCategory: "commissioned",
      productExperience: "custom_activation",
      dealType: "strategic_partnership",
      editionBloom: CROWDSYNC_PRODUCT,
      revenueEngine: "partnership",
      salesInitiative: "sponsor_partners",
      hunterRestricted: true,
      [SEEDED_FLAG]: true,
    });

    const stored = await listContactsForOrganization(latest.id);
    const byId = new Map(stored.map((contact) => [contact.id, contact]));
    const drafts = await listDraftsForOpportunity(queued.opportunityId);
    let primaryDraftId: string | null = null;
    for (const draft of drafts) {
      if (draft.kind !== "initial" || !draft.contactId) continue;
      const contact = byId.get(draft.contactId);
      if (!contact?.fullName) continue;
      const email = (contact.email ?? "").trim().toLowerCase();
      if (!contactEmails().includes(email)) continue;
      if (
        (draft.status === "draft" || draft.status === "qa_flagged") &&
        draft.editedSubject == null &&
        draft.editedBody == null
      ) {
        const copy = crowdsyncDraft(contact.fullName);
        await updateDraftAiCopy(draft.id, { aiSubject: copy.subject, aiBody: copy.body });
      }
      if (draft.contactId === primaryContactId) primaryDraftId = draft.id;
    }
    if (primaryDraftId && primaryDraftId !== queued.outreachDraftId) {
      await createOrUpdateQueueItem({
        opportunityId: queued.opportunityId,
        outreachDraftId: primaryDraftId,
        prospectScoreId: queued.prospectScoreId,
        touchCreatedAt: true,
      });
    }

    await refreshAutoSendPlan().catch(() => null);

    const wanted = new Set(CROWDSYNC_CONTACTS.map((contact) => contact.fullName.toLowerCase()));
    return {
      ok: true,
      skipped: false,
      createdOrganization,
      organizationId: latest.id,
      organizationName: latest.name,
      queueItemId: queued.queueItemId,
      contacts: stored
        .filter((contact) => contact.fullName && wanted.has(contact.fullName.toLowerCase()))
        .map((contact) => ({
          fullName: contact.fullName ?? "",
          email: contact.email,
          roleTitle: contact.roleTitle ?? "",
        })),
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      skipped: false,
      createdOrganization: false,
      organizationId: null,
      organizationName: null,
      queueItemId: null,
      contacts: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/** Names only. Safe for the public cron status check. */
export async function getCrowdsyncStatus(): Promise<{
  present: boolean;
  markedSeeded: boolean;
  organizationName: string | null;
  productInterest: string | null;
  dealType: string | null;
  queued: boolean;
  contactCount: number;
  matchedContactNames: string[];
  done: boolean;
}> {
  const organization = await findCrowdsyncOrganization();
  if (!organization) {
    return {
      present: false,
      markedSeeded: false,
      organizationName: null,
      productInterest: null,
      dealType: null,
      queued: false,
      contactCount: 0,
      matchedContactNames: [],
      done: false,
    };
  }
  const meta = (organization.importMetadata ?? {}) as Record<string, unknown>;
  const stored = await listContactsForOrganization(organization.id);
  const wanted = new Set(CROWDSYNC_CONTACTS.map((contact) => contact.fullName.toLowerCase()));
  const matchedContactNames = stored
    .map((contact) => contact.fullName)
    .filter((name): name is string => Boolean(name && wanted.has(name.toLowerCase())));
  const opportunities = await listOpportunitiesForOrganization(organization.id);
  let queued = false;
  for (const opportunity of opportunities) {
    const item = await getInitialQueueItemByOpportunity(opportunity.id);
    if (item) {
      queued = true;
      break;
    }
  }
  const markedSeeded = meta[SEEDED_FLAG] === true;
  return {
    present: true,
    markedSeeded,
    organizationName: organization.name,
    productInterest: typeof meta.productInterest === "string" ? meta.productInterest : null,
    dealType: typeof meta.dealType === "string" ? meta.dealType : null,
    queued,
    contactCount: stored.length,
    matchedContactNames,
    done: markedSeeded && queued && matchedContactNames.length === CROWDSYNC_CONTACTS.length,
  };
}
