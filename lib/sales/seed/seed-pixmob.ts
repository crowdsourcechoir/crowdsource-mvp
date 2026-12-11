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
  PIXMOB_CONTACTS,
  PIXMOB_NAME,
  PIXMOB_PRODUCT,
  PIXMOB_PRODUCT_URL,
  PIXMOB_QUEUE_DESCRIPTION,
  PIXMOB_QUEUE_TITLE,
  PIXMOB_WEBSITE,
  pixmobDraft,
} from "@/lib/sales/seed/pixmob";
import type { Contact, Organization } from "@/lib/sales/types";

const SEEDED_FLAG = "pixmobSeeded";

export async function findPixmobOrganization(): Promise<Organization | null> {
  return findExistingOrganization(PIXMOB_NAME, PIXMOB_WEBSITE);
}

function contactEmails(): string[] {
  return PIXMOB_CONTACTS.map((contact) => contact.email);
}

export function pixmobMetadata(
  existing: Record<string, unknown> | null | undefined,
  nowIso: string
): Record<string, unknown> {
  const note = `Product interest: ${PIXMOB_PRODUCT}. Partnership and sponsorship. ${PIXMOB_PRODUCT_URL}`;
  const priorNotes = typeof existing?.operatorNotes === "string" ? existing.operatorNotes.trim() : "";
  const operatorNotes =
    priorNotes && !priorNotes.includes(PIXMOB_PRODUCT)
      ? `${note}\n\n---\n${priorNotes}`.slice(0, 4000)
      : priorNotes || note;

  return withSalesInitiative(
    {
      ...(existing ?? {}),
      operatorNotes,
      productInterest: PIXMOB_PRODUCT,
      productUrl: PIXMOB_PRODUCT_URL,
      businessCategory: "commissioned",
      productExperience: "custom_activation",
      dealType: "strategic_partnership",
      editionBloom: PIXMOB_PRODUCT,
      revenueEngine: "partnership",
      hunterCreditsSpent: 4,
      [SEEDED_FLAG]: true,
      pixmobSeededAt: nowIso,
    },
    "sponsor_partners"
  );
}

export type SeedPixmobResult = {
  ok: boolean;
  skipped: boolean;
  createdOrganization: boolean;
  organizationId: string | null;
  organizationName: string | null;
  queueItemId: string | null;
  contacts: Array<{ fullName: string; email: string | null; roleTitle: string }>;
  error: string | null;
};

export async function seedPixmob(options?: { force?: boolean }): Promise<SeedPixmobResult> {
  const force = Boolean(options?.force);
  const nowIso = new Date().toISOString();
  try {
    let organization = await findPixmobOrganization();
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
        name: PIXMOB_NAME,
        websiteUrl: PIXMOB_WEBSITE,
        locationCity: "Montreal",
        locationRegion: "QC",
        locationCountry: "CA",
        organizationTypeId: orgType?.id ?? null,
        source: "manual",
        isExistingClient: false,
        importMetadata: pixmobMetadata(null, nowIso),
      });
      createdOrganization = true;
    }

    let primaryContactId: string | null = null;
    for (const spec of PIXMOB_CONTACTS) {
      const email = spec.email.trim().toLowerCase();
      const existing = await findExistingContact(organization.id, email, spec.fullName);
      const importMetadata = {
        ...(existing?.importMetadata ?? {}),
        seededManually: true,
        pixmobContact: true,
        roleDescription: spec.roleDescription,
        hunterVerification: spec.hunterVerification,
        sourceUrl: PIXMOB_PRODUCT_URL,
      };
      let saved: Contact;
      if (existing) {
        saved = await updateContact(existing.id, {
          fullName: spec.fullName,
          roleTitle: spec.roleTitle,
          roleCategory: spec.roleCategory,
          email,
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
      title: PIXMOB_QUEUE_TITLE,
      description: PIXMOB_QUEUE_DESCRIPTION,
      eventOrInitiativeName: PIXMOB_PRODUCT,
      eventDateEstimate: null,
      eventDateConfidence: "unknown",
      opportunityTypeKey: "other",
      totalScoreHint: 72,
      onlyEmails: contactEmails(),
    });

    const latest = (await getOrganization(organization.id)) ?? organization;
    await updateOrganization(latest.id, {
      websiteUrl: latest.websiteUrl ?? PIXMOB_WEBSITE,
      locationCity: latest.locationCity ?? "Montreal",
      locationRegion: latest.locationRegion ?? "QC",
      locationCountry: latest.locationCountry ?? "CA",
      organizationTypeId: latest.organizationTypeId ?? orgType?.id ?? null,
      importMetadata: pixmobMetadata(latest.importMetadata, nowIso),
    });

    const opp = await getOpportunity(queued.opportunityId);
    await updateOpportunityImportMetadata(queued.opportunityId, {
      ...(opp?.importMetadata ?? {}),
      productInterest: PIXMOB_PRODUCT,
      productUrl: PIXMOB_PRODUCT_URL,
      businessCategory: "commissioned",
      productExperience: "custom_activation",
      dealType: "strategic_partnership",
      editionBloom: PIXMOB_PRODUCT,
      revenueEngine: "partnership",
      salesInitiative: "sponsor_partners",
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
      const wanted = contactEmails().includes((contact.email ?? "").trim().toLowerCase());
      if (!wanted) continue;
      if (
        (draft.status === "draft" || draft.status === "qa_flagged") &&
        draft.editedSubject == null &&
        draft.editedBody == null
      ) {
        const copy = pixmobDraft(contact.fullName);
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

    const wanted = new Set(PIXMOB_CONTACTS.map((contact) => contact.fullName.toLowerCase()));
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
export async function getPixmobStatus(): Promise<{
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
  const organization = await findPixmobOrganization();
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
  const wanted = new Set(PIXMOB_CONTACTS.map((contact) => contact.fullName.toLowerCase()));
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
    done: markedSeeded && queued && matchedContactNames.length === PIXMOB_CONTACTS.length,
  };
}
