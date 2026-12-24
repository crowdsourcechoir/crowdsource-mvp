import { refreshAutoSendPlan } from "@/lib/sales/autosend/tick";
import { requireSupabaseAdmin } from "@/lib/sales/db/client";
import {
  createContact,
  findExistingContact,
  listContactsForOrganization,
  updateContact,
} from "@/lib/sales/db/contacts";
import { findOpportunityTypeByKey, findOrganizationTypeByKey } from "@/lib/sales/db/lookups";
import {
  createOpportunity,
  getOpportunity,
  listOpportunitiesForOrganization,
  updateOpportunityImportMetadata,
  updateOpportunityStatus,
} from "@/lib/sales/db/opportunities";
import {
  createOrganization,
  findExistingOrganization,
  getOrganization,
  updateOrganization,
} from "@/lib/sales/db/organizations";
import { listDraftsForOpportunity, updateDraftAiCopy } from "@/lib/sales/db/outreach";
import { createOrUpdateQueueItem } from "@/lib/sales/db/queue";
import { isPlausibleEmail, looksLikePersonName } from "@/lib/sales/dedupe";
import { withSalesInitiative } from "@/lib/sales/initiatives";
import { enqueueOrgManually } from "@/lib/sales/seed/enqueue-manual";
import {
  LEADA_WEEK52_FLAG,
  LEADA_WEEK52_LEADS,
  LEADA_WEEK52_SOURCE,
  buildLeadaDraft,
  type LeadaLeadSpec,
} from "@/lib/sales/seed/leada-week52";
import type { Organization } from "@/lib/sales/types";

const DAILY_PIN = "2026-12-24";
/** First Leada week-52 production write. Orgs created before this were already in the book. */
const LEADA_IMPORT_STARTED_AT = "2026-12-24T02:20:00.000Z";

export type LeadaSeedRow = {
  leadaId: string;
  name: string;
  createdOrg: boolean;
  duplicate: boolean;
  duplicateOf: string | null;
  alreadyContacted: boolean;
  queued: boolean;
  awaitingContact: boolean;
  dailyPinned: boolean;
  contactName: string | null;
  hasEmail: boolean;
  error: string | null;
};

async function findLeadOrganization(lead: LeadaLeadSpec): Promise<Organization | null> {
  const byPrimary = await findExistingOrganization(lead.name, lead.websiteUrl);
  if (byPrimary) return byPrimary;
  for (const alt of lead.alternateNames) {
    const found = await findExistingOrganization(alt, null);
    if (found) return found;
  }
  return null;
}

function orgMetadata(
  lead: LeadaLeadSpec,
  existing: Record<string, unknown> | null | undefined,
  nowIso: string,
  existingName?: string | null
) {
  return withSalesInitiative(
    {
      ...(existing ?? {}),
      [LEADA_WEEK52_FLAG]: true,
      leadaWeek52SeededAt: nowIso,
      leadaId: lead.leadaId,
      leadaSource: LEADA_WEEK52_SOURCE,
      leadaPriority: lead.priority,
      hunterRestricted: true,
      leadaMatchedExisting: existingName ?? null,
    },
    lead.salesInitiative
  );
}

function oppMetadata(lead: LeadaLeadSpec, existing: Record<string, unknown> | null | undefined, pinDaily: boolean) {
  return {
    ...(existing ?? {}),
    [LEADA_WEEK52_FLAG]: true,
    leadaId: lead.leadaId,
    suggestedAnthemFee: lead.suggestedAnthemFee,
    potentialAmount: lead.suggestedAnthemFee,
    dealType: lead.lane === "partnership" ? "strategic_partnership" : "client_booking",
    businessCategory: "commissioned",
    productExperience: "anthem",
    salesInitiative: lead.salesInitiative,
    ...(pinDaily
      ? { operatorQueuedForDate: DAILY_PIN, operatorQueueOrder: lead.dailyOrder }
      : {}),
  };
}

async function ensureNamedContact(organization: Organization, lead: LeadaLeadSpec) {
  if (!lead.contact) return null;
  const existing = await findExistingContact(organization.id, lead.contact.email, lead.contact.fullName);
  if (existing) {
    return updateContact(existing.id, {
      fullName: lead.contact.fullName,
      roleTitle: lead.contact.roleTitle,
      email: lead.contact.email,
      linkedinUrl: lead.contact.linkedinUrl ?? existing.linkedinUrl,
      emailVerificationStatus: lead.contact.email ? lead.contact.emailVerificationStatus : existing.emailVerificationStatus,
      importMetadata: {
        ...((existing.importMetadata as Record<string, unknown> | null) ?? {}),
        leadaId: lead.leadaId,
        roleDescription: lead.contact.roleDescription,
        hunterRestricted: true,
      },
    });
  }
  return createContact({
    organizationId: organization.id,
    fullName: lead.contact.fullName,
    roleTitle: lead.contact.roleTitle,
    roleCategory: "events",
    email: lead.contact.email,
    linkedinUrl: lead.contact.linkedinUrl ?? null,
    source: "csv_import",
    emailVerificationStatus: lead.contact.emailVerificationStatus,
    importMetadata: {
      leadaId: lead.leadaId,
      roleDescription: lead.contact.roleDescription,
      hunterRestricted: true,
    },
  });
}

async function seedOne(lead: LeadaLeadSpec, nowIso: string): Promise<LeadaSeedRow> {
  const existing = await findLeadOrganization(lead);
  const priorMeta = (existing?.importMetadata ?? {}) as Record<string, unknown>;
  const priorMatch = typeof priorMeta.leadaMatchedExisting === "string" ? priorMeta.leadaMatchedExisting : null;
  const existedBeforeImport = Boolean(existing?.createdAt && existing.createdAt < LEADA_IMPORT_STARTED_AT);
  const matchedExisting =
    priorMatch ?? (existing && (existedBeforeImport || existing.source !== "csv_import") ? existing.name : null);
  const duplicate = Boolean(matchedExisting);
  const alreadyContacted = Boolean(existing?.id && (await orgAlreadyContacted(existing.id)));
  const orgType = await findOrganizationTypeByKey(lead.organizationTypeKey);
  let organization: Organization;
  let createdOrg = false;

  if (!existing) {
    organization = await createOrganization({
      name: lead.name,
      websiteUrl: lead.websiteUrl,
      locationCity: lead.locationCity,
      locationRegion: lead.locationRegion,
      locationCountry: "US",
      organizationTypeId: orgType?.id ?? null,
      source: "csv_import",
      isExistingClient: false,
      importMetadata: orgMetadata(lead, null, nowIso, null),
    });
    createdOrg = true;
  } else {
    organization = await updateOrganization(existing.id, {
      websiteUrl: existing.websiteUrl ?? lead.websiteUrl,
      locationCity: existing.locationCity ?? lead.locationCity,
      locationRegion: existing.locationRegion ?? lead.locationRegion,
      organizationTypeId: existing.organizationTypeId ?? orgType?.id ?? null,
      importMetadata: orgMetadata(lead, existing.importMetadata, nowIso, matchedExisting),
    });
  }

  const contact = await ensureNamedContact(organization, lead);
  const sendable = Boolean(
    contact?.email &&
      isPlausibleEmail(contact.email) &&
      looksLikePersonName(contact.fullName) &&
      (contact.emailVerificationStatus === "valid_format" || contact.emailVerificationStatus === "verified_deliverable")
  );

  if (alreadyContacted) {
    return {
      leadaId: lead.leadaId,
      name: organization.name,
      createdOrg,
      duplicate,
      duplicateOf: matchedExisting,
      alreadyContacted: true,
      queued: false,
      awaitingContact: false,
      dailyPinned: false,
      contactName: contact?.fullName ?? null,
      hasEmail: Boolean(contact?.email),
      error: null,
    };
  }

  if (!sendable || !contact?.email) {
    const oppType = await findOpportunityTypeByKey(lead.opportunityTypeKey);
    const opps = await listOpportunitiesForOrganization(organization.id);
    let opportunity =
      opps.find((opp) => opp.title === lead.title) ??
      opps.find((opp) => (opp.importMetadata as Record<string, unknown> | null)?.leadaId === lead.leadaId) ??
      null;
    if (!opportunity) {
      opportunity = await createOpportunity({
        organizationId: organization.id,
        opportunityTypeId: oppType?.id ?? null,
        title: lead.title,
        eventOrInitiativeName: lead.eventName,
        eventDateEstimate: lead.eventDateEstimate,
        eventDateConfidence: lead.eventDateConfidence,
        description: lead.description,
        status: "awaiting_contact",
        targetContactRoleHint: lead.contact?.roleTitle ?? "Events lead",
        importMetadata: oppMetadata(lead, null, false),
      });
    } else {
      await updateOpportunityStatus(opportunity.id, "awaiting_contact");
      await updateOpportunityImportMetadata(opportunity.id, oppMetadata(lead, opportunity.importMetadata, false));
    }
    return {
      leadaId: lead.leadaId,
      name: organization.name,
      createdOrg,
      duplicate,
      duplicateOf: matchedExisting,
      alreadyContacted: false,
      queued: false,
      awaitingContact: true,
      dailyPinned: false,
      contactName: contact?.fullName ?? null,
      hasEmail: Boolean(contact?.email),
      error: null,
    };
  }

  const manual = await enqueueOrgManually({
    organization,
    title: lead.title,
    description: lead.description,
    eventOrInitiativeName: lead.eventName,
    eventDateEstimate: lead.eventDateEstimate,
    eventDateConfidence: lead.eventDateConfidence,
    opportunityTypeKey: lead.opportunityTypeKey,
    totalScoreHint: lead.priority === "High" ? 88 : 82,
    onlyEmails: [contact.email],
  });
  const opp = await getOpportunity(manual.opportunityId);
  await updateOpportunityImportMetadata(manual.opportunityId, oppMetadata(lead, opp?.importMetadata ?? null, true));

  const drafts = await listDraftsForOpportunity(manual.opportunityId);
  const copy = buildLeadaDraft(lead, contact.fullName ?? "there");
  let primaryDraftId: string | null = null;
  for (const draft of drafts) {
    if (draft.kind !== "initial" || draft.contactId !== contact.id) continue;
    if (draft.status === "draft" || draft.status === "qa_flagged" || draft.status === "qa_passed") {
      await updateDraftAiCopy(draft.id, { aiSubject: copy.subject, aiBody: copy.body, clearEdited: true });
      primaryDraftId = draft.id;
    }
  }
  if (primaryDraftId && primaryDraftId !== manual.outreachDraftId) {
    await createOrUpdateQueueItem({
      opportunityId: manual.opportunityId,
      outreachDraftId: primaryDraftId,
      prospectScoreId: manual.prospectScoreId,
      touchCreatedAt: true,
    });
  }

  const reloaded = await getOrganization(organization.id);
  if (reloaded) {
    await updateOrganization(organization.id, {
      importMetadata: orgMetadata(
        lead,
        reloaded.importMetadata,
        nowIso,
        typeof reloaded.importMetadata?.leadaMatchedExisting === "string"
          ? reloaded.importMetadata.leadaMatchedExisting
          : null
      ),
    });
  }

  return {
    leadaId: lead.leadaId,
    name: organization.name,
    createdOrg,
    duplicate,
    duplicateOf: matchedExisting,
    alreadyContacted: false,
    queued: true,
    awaitingContact: false,
    dailyPinned: true,
    contactName: contact.fullName,
    hasEmail: true,
    error: null,
  };
}

async function orgAlreadyContacted(organizationId: string): Promise<boolean> {
  const opps = await listOpportunitiesForOrganization(organizationId);
  return opps.some((opp) => Boolean(opp.lastOutboundAt || opp.lastInboundAt || opp.gmailThreadId));
}

export async function seedLeadaWeek52(): Promise<{ rows: LeadaSeedRow[]; error: string | null }> {
  const nowIso = new Date().toISOString();
  const rows: LeadaSeedRow[] = [];
  for (const lead of LEADA_WEEK52_LEADS) {
    try {
      rows.push(await seedOne(lead, nowIso));
    } catch (err) {
      rows.push({
        leadaId: lead.leadaId,
        name: lead.name,
        createdOrg: false,
        duplicate: false,
        duplicateOf: null,
        alreadyContacted: false,
        queued: false,
        awaitingContact: false,
        dailyPinned: false,
        contactName: lead.contact?.fullName ?? null,
        hasEmail: Boolean(lead.contact?.email),
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
  await refreshAutoSendPlan().catch(() => null);
  const failed = rows.find((row) => row.error);
  return { rows, error: failed?.error ?? null };
}

export async function getLeadaWeek52Status(): Promise<{
  done: boolean;
  hunterRestricted: true;
  leads: Array<{
    leadaId: string;
    name: string;
    present: boolean;
    duplicateMarked: boolean;
    matchedExisting: string | null;
    queued: boolean;
    awaitingContact: boolean;
    opportunityStatus: string | null;
    alreadyContacted: boolean;
    dailyPinned: boolean;
    contactName: string | null;
    hasEmail: boolean;
    orgSource: string | null;
    orgCreatedAt: string | null;
    preExisting: boolean;
    draftSubject: string | null;
    draftUsesRecentVoice: boolean;
  }>;
}> {
  requireSupabaseAdmin();
  const leads = [];
  for (const lead of LEADA_WEEK52_LEADS) {
    const org = await findLeadOrganization(lead);
    if (!org) {
      leads.push({
        leadaId: lead.leadaId,
        name: lead.name,
        present: false,
        duplicateMarked: false,
        matchedExisting: null,
        queued: false,
        awaitingContact: false,
        opportunityStatus: null,
        alreadyContacted: false,
        dailyPinned: false,
        contactName: lead.contact?.fullName ?? null,
        hasEmail: Boolean(lead.contact?.email),
        orgSource: null,
        orgCreatedAt: null,
        preExisting: false,
        draftSubject: null,
        draftUsesRecentVoice: false,
      });
      continue;
    }
    const meta = (org.importMetadata ?? {}) as Record<string, unknown>;
    const opps = await listOpportunitiesForOrganization(org.id);
    const opp =
      opps.find((row) => (row.importMetadata as Record<string, unknown> | null)?.leadaId === lead.leadaId) ??
      opps.find((row) => row.title === lead.title) ??
      null;
    const oppMeta = (opp?.importMetadata ?? {}) as Record<string, unknown>;
    let queued = false;
    if (opp) {
      const db = requireSupabaseAdmin();
      const { count } = await db
        .from("approval_queue_items")
        .select("id", { count: "exact", head: true })
        .eq("opportunity_id", opp.id)
        .eq("status", "pending");
      queued = (count ?? 0) > 0;
    }
    const contacts = await listContactsForOrganization(org.id);
    const contact = lead.contact
      ? contacts.find((row) => row.fullName === lead.contact?.fullName) ?? null
      : null;
    const drafts = opp ? await listDraftsForOpportunity(opp.id) : [];
    const draft =
      drafts.find((row) => row.kind === "initial" && (row.status === "draft" || row.status === "qa_flagged" || row.status === "qa_passed")) ??
      drafts.find((row) => row.kind === "initial") ??
      null;
    const draftBody = draft?.editedBody || draft?.aiBody || "";
    const draftSubject = draft?.editedSubject || draft?.aiSubject || null;
    const preExisting = Boolean(org.createdAt && org.createdAt < LEADA_IMPORT_STARTED_AT);
    leads.push({
      leadaId: lead.leadaId,
      name: org.name,
      present: meta[LEADA_WEEK52_FLAG] === true || Boolean(opp),
      duplicateMarked: typeof meta.leadaMatchedExisting === "string" && meta.leadaMatchedExisting.length > 0,
      matchedExisting: typeof meta.leadaMatchedExisting === "string" ? meta.leadaMatchedExisting : null,
      queued,
      awaitingContact: opp?.status === "awaiting_contact",
      opportunityStatus: opp?.status ?? null,
      alreadyContacted: opps.some((row) => Boolean(row.lastOutboundAt || row.lastInboundAt || row.gmailThreadId)),
      dailyPinned: oppMeta.operatorQueuedForDate === DAILY_PIN,
      contactName: contact?.fullName ?? lead.contact?.fullName ?? null,
      hasEmail: Boolean(contact?.email),
      orgSource: org.source ?? null,
      orgCreatedAt: org.createdAt ?? null,
      preExisting,
      draftSubject,
      draftUsesRecentVoice:
        Boolean(draftBody) &&
        !/sing-along/i.test(draftBody) &&
        !/Crowd Source Choir/.test(draftBody) &&
        (/Song Garden/.test(draftBody) || /live audience into the choir/.test(draftBody)),
    });
  }
  return {
    done: leads.every((lead) => lead.present),
    hunterRestricted: true,
    leads,
  };
}
