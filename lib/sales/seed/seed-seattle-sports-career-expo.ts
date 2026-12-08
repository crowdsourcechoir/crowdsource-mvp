import { loadPriorOutreachSuppression } from "@/lib/sales/autosend/candidates";
import { refreshAutoSendPlan } from "@/lib/sales/autosend/tick";
import {
  createContact,
  findExistingContact,
  listContactsForOrganization,
  updateContact,
} from "@/lib/sales/db/contacts";
import { findOpportunityTypeByKey, findOrganizationTypeByKey } from "@/lib/sales/db/lookups";
import {
  createOpportunity,
  findExistingOpportunityByTitle,
  listOpportunitiesForOrganization,
  updateOpportunityImportMetadata,
  updateOpportunityStatus,
  updateOpportunityTouchTimestamps,
} from "@/lib/sales/db/opportunities";
import {
  createOrganization,
  findExistingOrganization,
  getOrganization,
  updateOrganization,
} from "@/lib/sales/db/organizations";
import {
  createOutreachDraft,
  listDraftsForOpportunity,
  updateDraftAiCopy,
} from "@/lib/sales/db/outreach";
import { createPipelineRun, updatePipelineRun } from "@/lib/sales/db/pipeline";
import { createOrUpdateQueueItem, getInitialQueueItemByOpportunity } from "@/lib/sales/db/queue";
import { createProspectScore } from "@/lib/sales/db/scores";
import { extractDomain, normalizeEmail } from "@/lib/sales/dedupe";
import { followUpFromDateInput } from "@/lib/sales/follow-up/calendar";
import { PRICING_FRAMEWORK_VERSION } from "@/lib/sales/pricing/metadata";
import { computeTotalScore } from "@/lib/sales/scoring/score";
import {
  buildExpoContactDraft,
  EXPO_SHARED_DOMAINS,
  expoOpportunityTitle,
  mergeExpoContactMetadata,
  mergeExpoOrganizationMetadata,
  nextSendBusinessDayYmd,
  SEATTLE_SPORTS_CAREER_EXPO_CONTACTS,
  SEATTLE_SPORTS_CAREER_EXPO_ORGS,
  SEATTLE_SPORTS_CAREER_EXPO_SEEDED_FLAG,
  SEATTLE_SPORTS_CAREER_EXPO_TAG,
  type CareerExpoContactSpec,
  type CareerExpoOrgKey,
  type CareerExpoOrgSpec,
} from "@/lib/sales/seed/seattle-sports-career-expo";
import {
  SCORE_COMPONENT_KEYS,
  type Contact,
  type Organization,
  type ScoreComponentKey,
} from "@/lib/sales/types";

export type SeedSeattleSportsCareerExpoResult = {
  tag: string;
  targetSendDay: string;
  orgsAttempted: number;
  orgsMatchedExisting: number;
  orgsCreated: number;
  contactsAttempted: number;
  contactsCreated: number;
  contactsUpdated: number;
  contactsQueuedForTomorrow: number;
  contactsSkippedAlreadyContacted: number;
  linedUpOnTargetDay: number;
  errors: Array<{ name: string; error: string }>;
  queuedPeople: Array<{
    queueOrder: number;
    fullName: string;
    organizationName: string;
    roleTitle: string;
    matchedExistingOrg: boolean;
    opportunityId: string;
    queueItemId: string;
    targetSendDay: string;
  }>;
};

export async function findCareerExpoOrganization(spec: CareerExpoOrgSpec): Promise<Organization | null> {
  const byExactName = await findExistingOrganization(spec.organizationName, null);
  if (byExactName) return byExactName;

  for (const alias of spec.alternateNames) {
    const byAlias = await findExistingOrganization(alias, null);
    if (byAlias) return byAlias;
  }

  const domain = extractDomain(spec.websiteUrl);
  if (domain && !EXPO_SHARED_DOMAINS.has(domain)) {
    const byDomain = await findExistingOrganization(spec.organizationName, spec.websiteUrl);
    if (byDomain) return byDomain;
  }

  return null;
}

function buildExpoScore() {
  const raw = {} as Record<ScoreComponentKey, { score: number; rationale: string; findingIds: string[] }>;
  for (const key of SCORE_COMPONENT_KEYS) {
    raw[key] = {
      score: 9,
      rationale: `Seattle Sports & Entertainment Career Expo executive/panelist lead prioritized by operator.`,
      findingIds: [],
    };
  }
  raw.audience_size.score = 9;
  raw.budget_likelihood.score = 9;
  raw.decision_maker_access.score = 10;
  raw.contact_quality.score = 10;
  raw.participatory_program_fit.score = 9;
  raw.strategic_value.score = 10;
  return computeTotalScore(raw);
}

export async function seedSeattleSportsCareerExpo(options?: {
  force?: boolean;
  now?: Date;
  targetSendDay?: string;
}): Promise<SeedSeattleSportsCareerExpoResult> {
  const now = options?.now ?? new Date();
  const nowIso = now.toISOString();
  const targetSendDay = options?.targetSendDay ?? nextSendBusinessDayYmd(now);
  const nextFollowUpIso = followUpFromDateInput(targetSendDay);

  const orgKeysWithNamedContacts = new Set<CareerExpoOrgKey>(
    SEATTLE_SPORTS_CAREER_EXPO_CONTACTS.map((c) => c.orgKey)
  );

  const result: SeedSeattleSportsCareerExpoResult = {
    tag: SEATTLE_SPORTS_CAREER_EXPO_TAG,
    targetSendDay,
    orgsAttempted: SEATTLE_SPORTS_CAREER_EXPO_ORGS.length,
    orgsMatchedExisting: 0,
    orgsCreated: 0,
    contactsAttempted: SEATTLE_SPORTS_CAREER_EXPO_CONTACTS.length,
    contactsCreated: 0,
    contactsUpdated: 0,
    contactsQueuedForTomorrow: 0,
    contactsSkippedAlreadyContacted: 0,
    linedUpOnTargetDay: 0,
    errors: [],
    queuedPeople: [],
  };

  const orgByKey = new Map<CareerExpoOrgKey, { org: Organization; spec: CareerExpoOrgSpec; matchedExisting: boolean }>();

  for (const spec of SEATTLE_SPORTS_CAREER_EXPO_ORGS) {
    try {
      const existing = await findCareerExpoOrganization(spec);
      const orgType = await findOrganizationTypeByKey(spec.organizationTypeKey);
      const hasNamedExpoContacts = orgKeysWithNamedContacts.has(spec.key);

      if (existing) {
        const mergedMeta = mergeExpoOrganizationMetadata(existing.importMetadata, spec, nowIso);
        const updated = await updateOrganization(existing.id, {
          websiteUrl: existing.websiteUrl || spec.websiteUrl,
          locationCity: existing.locationCity || spec.locationCity,
          locationRegion: existing.locationRegion || spec.locationRegion,
          locationCountry: existing.locationCountry || spec.locationCountry,
          organizationTypeId: existing.organizationTypeId ?? orgType?.id ?? null,
          importMetadata: mergedMeta,
        });
        result.orgsMatchedExisting += 1;
        orgByKey.set(spec.key, { org: updated, spec, matchedExisting: true });
      } else {
        const baseMeta = mergeExpoOrganizationMetadata(
          hasNamedExpoContacts ? {} : { holdAutoPipeline: true },
          spec,
          nowIso
        );
        const created = await createOrganization({
          name: spec.organizationName,
          websiteUrl: spec.websiteUrl,
          locationCity: spec.locationCity,
          locationRegion: spec.locationRegion,
          locationCountry: spec.locationCountry,
          organizationTypeId: orgType?.id ?? null,
          source: "manual",
          importMetadata: baseMeta,
        });
        result.orgsCreated += 1;
        orgByKey.set(spec.key, { org: created, spec, matchedExisting: false });
      }
    } catch (err) {
      result.errors.push({
        name: spec.organizationName,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const oppType = await findOpportunityTypeByKey("fan_engagement_initiative");
  const { total: computedTotal, components } = buildExpoScore();
  const effectiveScore = Math.max(96, computedTotal);

  for (const contactSpec of SEATTLE_SPORTS_CAREER_EXPO_CONTACTS) {
    const entry = orgByKey.get(contactSpec.orgKey);
    if (!entry) {
      result.errors.push({
        name: contactSpec.fullName,
        error: `Organization ${contactSpec.orgKey} was not loaded.`,
      });
      continue;
    }

    try {
      const { org, spec: orgSpec, matchedExisting } = entry;
      const existingContact = await findExistingContact(
        org.id,
        contactSpec.email,
        contactSpec.fullName
      );

      let savedContact: Contact;
      if (existingContact) {
        savedContact = await updateContact(existingContact.id, {
          fullName: contactSpec.fullName,
          roleTitle: contactSpec.roleTitle,
          roleCategory: contactSpec.roleCategory,
          email: existingContact.email || contactSpec.email,
          linkedinUrl: existingContact.linkedinUrl || contactSpec.linkedinUrl,
          emailVerificationStatus:
            existingContact.emailVerificationStatus === "verified_deliverable"
              ? "verified_deliverable"
              : contactSpec.emailVerificationStatus,
          importMetadata: mergeExpoContactMetadata(
            existingContact.importMetadata as Record<string, unknown> | null,
            contactSpec,
            nowIso
          ),
        });
        result.contactsUpdated += 1;
      } else {
        savedContact = await createContact({
          organizationId: org.id,
          fullName: contactSpec.fullName,
          roleTitle: contactSpec.roleTitle,
          roleCategory: contactSpec.roleCategory,
          email: contactSpec.email,
          linkedinUrl: contactSpec.linkedinUrl,
          source: "manual",
          emailVerificationStatus: contactSpec.emailVerificationStatus,
          importMetadata: mergeExpoContactMetadata(null, contactSpec, nowIso),
        });
        result.contactsCreated += 1;
      }

      // Guard against ever re-emailing a person we already contacted or met on Calendar
      const suppression = await loadPriorOutreachSuppression([], [savedContact.id]);
      const normEmail = normalizeEmail(savedContact.email);
      if (
        suppression.contactedContactIds.has(savedContact.id) ||
        (normEmail && suppression.contactedEmails.has(normEmail))
      ) {
        result.contactsSkippedAlreadyContacted += 1;
        continue;
      }

      const oppTitle = expoOpportunityTitle(orgSpec, contactSpec);
      const description = `[${SEATTLE_SPORTS_CAREER_EXPO_TAG}] ${contactSpec.roleDescription}`;
      let opportunity = await findExistingOpportunityByTitle(org.id, oppTitle);

      if (opportunity && (opportunity.lastOutboundAt || opportunity.lastInboundAt)) {
        result.contactsSkippedAlreadyContacted += 1;
        continue;
      }

      const existingQueue = opportunity
        ? await getInitialQueueItemByOpportunity(opportunity.id)
        : null;
      if (
        !options?.force &&
        opportunity &&
        opportunity.importMetadata?.[SEATTLE_SPORTS_CAREER_EXPO_SEEDED_FLAG] === true &&
        existingQueue &&
        (existingQueue.status === "pending" || existingQueue.status === "deferred")
      ) {
        // Refresh target send day if needed, otherwise keep idempotent
        if (opportunity.importMetadata?.operatorQueuedForDate !== targetSendDay) {
          await updateOpportunityImportMetadata(opportunity.id, {
            ...(opportunity.importMetadata ?? {}),
            operatorQueuedForDate: targetSendDay,
            operatorQueueOrder: contactSpec.queueOrder,
          });
          if (nextFollowUpIso) {
            await updateOpportunityTouchTimestamps(opportunity.id, {
              nextFollowUpAt: nextFollowUpIso,
            });
          }
        }
        result.contactsQueuedForTomorrow += 1;
        result.queuedPeople.push({
          queueOrder: contactSpec.queueOrder,
          fullName: savedContact.fullName ?? contactSpec.fullName,
          organizationName: org.name,
          roleTitle: contactSpec.roleTitle,
          matchedExistingOrg: matchedExisting,
          opportunityId: opportunity.id,
          queueItemId: existingQueue.id,
          targetSendDay,
        });
        continue;
      }

      if (!opportunity) {
        opportunity = await createOpportunity({
          organizationId: org.id,
          opportunityTypeId: oppType?.id ?? null,
          title: oppTitle,
          eventOrInitiativeName: SEATTLE_SPORTS_CAREER_EXPO_TAG,
          description,
          status: "ready_for_review",
          targetContactRoleHint: contactSpec.roleTitle,
          importMetadata: {
            enqueuedManually: true,
            tags: [SEATTLE_SPORTS_CAREER_EXPO_TAG],
            searchTags: [SEATTLE_SPORTS_CAREER_EXPO_TAG, "seattle-sports-entertainment-career-expo"],
            salesInitiative: orgSpec.salesInitiative,
            revenueEngine: orgSpec.dealType === "sponsorship" ? "partnership" : "partnership",
            flagshipOffer: "crowdsource_partnership",
            businessCategory: "commissioned",
            productExperience: "fan_chant",
            dealType: orgSpec.dealType,
            suggestedAnthemFee: orgSpec.potentialAmount,
            potentialAmount: orgSpec.potentialAmount,
            pricingCategory: "sports",
            pricingTier: "season_partnership",
            pricingConfidence: "medium",
            pricingRationale: `${SEATTLE_SPORTS_CAREER_EXPO_TAG} outreach — Fan Chant & participatory music partnership.`,
            pricingEvaluatedAt: nowIso,
            pricingFrameworkVersion: PRICING_FRAMEWORK_VERSION,
            operatorQueuedForDate: targetSendDay,
            operatorQueueOrder: contactSpec.queueOrder,
            [SEATTLE_SPORTS_CAREER_EXPO_SEEDED_FLAG]: true,
          },
        });
      } else {
        await updateOpportunityStatus(opportunity.id, "ready_for_review");
        await updateOpportunityImportMetadata(opportunity.id, {
          ...(opportunity.importMetadata ?? {}),
          enqueuedManually: true,
          tags: [SEATTLE_SPORTS_CAREER_EXPO_TAG],
          searchTags: [SEATTLE_SPORTS_CAREER_EXPO_TAG, "seattle-sports-entertainment-career-expo"],
          salesInitiative: orgSpec.salesInitiative,
          revenueEngine: "partnership",
          flagshipOffer: "crowdsource_partnership",
          businessCategory: "commissioned",
          productExperience: "fan_chant",
          dealType: orgSpec.dealType,
          suggestedAnthemFee: orgSpec.potentialAmount,
          potentialAmount: orgSpec.potentialAmount,
          pricingCategory: "sports",
          pricingTier: "season_partnership",
          pricingConfidence: "medium",
          pricingEvaluatedAt: nowIso,
          pricingFrameworkVersion: PRICING_FRAMEWORK_VERSION,
          operatorQueuedForDate: targetSendDay,
          operatorQueueOrder: contactSpec.queueOrder,
          [SEATTLE_SPORTS_CAREER_EXPO_SEEDED_FLAG]: true,
        });
      }

      if (nextFollowUpIso) {
        await updateOpportunityTouchTimestamps(opportunity.id, {
          nextFollowUpAt: nextFollowUpIso,
        });
      }

      const pipelineRun = await createPipelineRun(org.id, "manual");
      const score = await createProspectScore({
        opportunityId: opportunity.id,
        pipelineRunId: pipelineRun.id,
        totalScore: effectiveScore,
        componentScores: components,
        rationale: `${SEATTLE_SPORTS_CAREER_EXPO_TAG}: ${contactSpec.fullName} (${contactSpec.roleTitle}) queued for ${targetSendDay}.`,
        confidence: "high",
        missingInformation: [],
        model: "manual",
      });

      const copy = buildExpoContactDraft(orgSpec, contactSpec);
      const existingDrafts = await listDraftsForOpportunity(opportunity.id);
      const openForContact = existingDrafts.find(
        (d) =>
          d.kind === "initial" &&
          d.contactId === savedContact.id &&
          (d.status === "draft" || d.status === "qa_passed" || d.status === "qa_flagged")
      );

      const draft = openForContact
        ? openForContact.editedSubject == null && openForContact.editedBody == null
          ? await updateDraftAiCopy(openForContact.id, {
              aiSubject: copy.subject,
              aiBody: copy.body,
            })
          : openForContact
        : await createOutreachDraft({
            opportunityId: opportunity.id,
            contactId: savedContact.id,
            pipelineRunId: pipelineRun.id,
            kind: "initial",
            status: "draft",
            confidenceScore: 0.92,
            aiSubject: copy.subject,
            aiBody: copy.body,
          });

      const queueItem = await createOrUpdateQueueItem({
        opportunityId: opportunity.id,
        outreachDraftId: draft.id,
        prospectScoreId: score.id,
        duplicateWarning: false,
        reopenDecided: Boolean(options?.force),
        touchCreatedAt: true,
      });

      const latestOrg = await getOrganization(org.id);
      if (latestOrg) {
        await updateOrganization(org.id, {
          importMetadata: {
            ...(latestOrg.importMetadata ?? {}),
            operatorQueuedAt: nowIso,
          },
        }).catch(() => undefined);
      }

      await updatePipelineRun(pipelineRun.id, {
        status: "succeeded",
        currentStage: "queue",
        finishedAt: nowIso,
      });

      result.contactsQueuedForTomorrow += 1;
      result.queuedPeople.push({
        queueOrder: contactSpec.queueOrder,
        fullName: savedContact.fullName ?? contactSpec.fullName,
        organizationName: org.name,
        roleTitle: contactSpec.roleTitle,
        matchedExistingOrg: matchedExisting,
        opportunityId: opportunity.id,
        queueItemId: queueItem.id,
        targetSendDay,
      });
    } catch (err) {
      result.errors.push({
        name: `${contactSpec.fullName} (${entry.org.name})`,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const refreshed = await refreshAutoSendPlan(now).catch(() => null);
  if (refreshed) {
    result.linedUpOnTargetDay = refreshed.state.slots.filter(
      (s) => s.day === targetSendDay && (s.status === "queued" || s.status === "drafted")
    ).length;
  }

  return result;
}

export async function getSeattleSportsCareerExpoSeedStatus(): Promise<{
  tag: string;
  expectedOrgs: number;
  seededOrgs: number;
  expectedContacts: number;
  presentContacts: number;
  queuedOpportunities: number;
  done: boolean;
  organizations: Array<{
    name: string;
    present: boolean;
    tagged: boolean;
    contactCount: number;
    expoOpportunityCount: number;
  }>;
}> {
  const organizations: Array<{
    name: string;
    present: boolean;
    tagged: boolean;
    contactCount: number;
    expoOpportunityCount: number;
  }> = [];

  let presentContacts = 0;
  let queuedOpportunities = 0;

  const contactsByOrgKey = new Map<CareerExpoOrgKey, CareerExpoContactSpec[]>();
  for (const c of SEATTLE_SPORTS_CAREER_EXPO_CONTACTS) {
    const list = contactsByOrgKey.get(c.orgKey) ?? [];
    list.push(c);
    contactsByOrgKey.set(c.orgKey, list);
  }

  for (const spec of SEATTLE_SPORTS_CAREER_EXPO_ORGS) {
    const existing = await findCareerExpoOrganization(spec);
    if (!existing) {
      organizations.push({
        name: spec.organizationName,
        present: false,
        tagged: false,
        contactCount: 0,
        expoOpportunityCount: 0,
      });
      continue;
    }

    const meta = (existing.importMetadata ?? {}) as Record<string, unknown>;
    const tagged =
      meta[SEATTLE_SPORTS_CAREER_EXPO_SEEDED_FLAG] === true ||
      (Array.isArray(meta.tags) && meta.tags.includes(SEATTLE_SPORTS_CAREER_EXPO_TAG));

    const contacts = (await listContactsForOrganization(existing.id)).filter(
      (c) => !c.duplicateOfContactId
    );
    const opps = await listOpportunitiesForOrganization(existing.id);
    const expectedForOrg = contactsByOrgKey.get(spec.key) ?? [];

    for (const cSpec of expectedForOrg) {
      const normSpecEmail = normalizeEmail(cSpec.email);
      const foundContact = contacts.some(
        (c) =>
          (normSpecEmail && normalizeEmail(c.email) === normSpecEmail) ||
          (c.fullName ?? "").trim().toLowerCase() === cSpec.fullName.toLowerCase()
      );
      if (foundContact) presentContacts += 1;
    }

    const expoOpps = opps.filter(
      (o) => o.importMetadata?.[SEATTLE_SPORTS_CAREER_EXPO_SEEDED_FLAG] === true
    );
    queuedOpportunities += expoOpps.length;

    organizations.push({
      name: existing.name,
      present: true,
      tagged,
      contactCount: contacts.length,
      expoOpportunityCount: expoOpps.length,
    });
  }

  const seededOrgs = organizations.filter((o) => o.present && o.tagged).length;
  const done =
    seededOrgs === SEATTLE_SPORTS_CAREER_EXPO_ORGS.length &&
    presentContacts === SEATTLE_SPORTS_CAREER_EXPO_CONTACTS.length &&
    queuedOpportunities >= SEATTLE_SPORTS_CAREER_EXPO_CONTACTS.length;

  return {
    tag: SEATTLE_SPORTS_CAREER_EXPO_TAG,
    expectedOrgs: SEATTLE_SPORTS_CAREER_EXPO_ORGS.length,
    seededOrgs,
    expectedContacts: SEATTLE_SPORTS_CAREER_EXPO_CONTACTS.length,
    presentContacts,
    queuedOpportunities,
    done,
    organizations,
  };
}
