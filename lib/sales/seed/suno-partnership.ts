import { listContactsForOrganization } from "@/lib/sales/db/contacts";
import { getOpportunity, updateOpportunityImportMetadata } from "@/lib/sales/db/opportunities";
import { findExistingOrganization, updateOrganization } from "@/lib/sales/db/organizations";
import {
  seedOrgWithContacts,
  type SeedOrgWithContactsInput,
  type SeedOrgWithContactsResult,
} from "@/lib/sales/seed/seed-org-with-contacts";

/**
 * Suno — AI music platform; partnership / sponsorship doorway via Artist Partnerships.
 * Contact: Hunter Email Finder + Verifier (2026-11-22) — 1.5 credits
 * (find Sam Berger @ suno.com score 99; SMTP verify deliverable score 92).
 */
export const SUNO_PARTNERSHIP_SEED: SeedOrgWithContactsInput = {
  name: "Suno",
  websiteUrl: "https://suno.com",
  locationCity: "Los Angeles",
  locationRegion: "CA",
  locationCountry: "US",
  organizationTypeKey: "corporation",
  salesInitiative: "sponsor_partners",
  opportunityTypeKey: "other",
  forceManualQueue: true,
  runPipeline: false,
  manualEventName: "Suno artist partnerships / brand underwriting",
  manualQueueTitle: "Suno — Sam Berger (Artist Partnerships) sponsorship & partnership doorway",
  manualQueueDescription:
    "Suno (AI music) — Sr. Director of Artist Partnerships Sam Berger (Los Angeles; formerly Spotify / Patreon / Moment House). Pitch partnership or sponsorship underwriting for Crowdsource Choir owned entertainment (Rave Choir, Song Garden) and artist-collab participatory moments. Hunter Email Finder + Verifier confirmed sam.berger@suno.com deliverable (2026-11-22).",
  eventDateEstimate: null,
  eventDateConfidence: "unknown",
  contacts: [
    {
      fullName: "Sam Berger",
      email: "sam.berger@suno.com",
      roleTitle: "Senior Director of Artist Partnerships",
      roleCategory: "partnerships",
      emailVerificationStatus: "verified_deliverable",
      roleDescription:
        "Sr. Director of Artist Partnerships at Suno (Los Angeles) — develops partnerships with artists, managers, and creative teams; reports to CMO Paul Sinclair. Hunter Finder score 99; Verifier deliverable (score 92, 2026-11-22).",
    },
  ],
};

export const SUNO_PARTNERSHIP_DEAL_TYPE = "sponsorship" as const;

export type SeedSunoPartnershipResult = {
  attempted: number;
  createdOrgs: number;
  updatedOrgs: number;
  contactsCreated: number;
  contactsUpdated: number;
  enqueued: number;
  skippedAlreadySeeded: number;
  errors: Array<{ name: string; error: string }>;
  organizations: Array<{
    id: string;
    name: string;
    created: boolean;
    contactCount: number;
    queueItemId: string | null;
  }>;
};

/**
 * Idempotent upsert of Suno + Sam Berger.
 * Skips when import_metadata.sunoPartnershipSeeded is already true.
 */
export async function seedSunoPartnership(options?: {
  force?: boolean;
}): Promise<SeedSunoPartnershipResult> {
  const force = Boolean(options?.force);
  const seed = SUNO_PARTNERSHIP_SEED;
  const result: SeedSunoPartnershipResult = {
    attempted: 1,
    createdOrgs: 0,
    updatedOrgs: 0,
    contactsCreated: 0,
    contactsUpdated: 0,
    enqueued: 0,
    skippedAlreadySeeded: 0,
    errors: [],
    organizations: [],
  };

  try {
    if (!force) {
      const existing = await findExistingOrganization(seed.name, seed.websiteUrl);
      const meta = (existing?.importMetadata ?? {}) as Record<string, unknown>;
      if (existing && meta.sunoPartnershipSeeded === true) {
        result.skippedAlreadySeeded = 1;
        result.organizations.push({
          id: existing.id,
          name: existing.name,
          created: false,
          contactCount: 0,
          queueItemId: null,
        });
        return result;
      }
    }

    const seeded: SeedOrgWithContactsResult = await seedOrgWithContacts(seed);
    const nowIso = new Date().toISOString();

    await updateOrganization(seeded.organization.id, {
      importMetadata: {
        ...(seeded.organization.importMetadata ?? {}),
        sunoPartnershipSeeded: true,
        sunoPartnershipSeededAt: nowIso,
        dealType: SUNO_PARTNERSHIP_DEAL_TYPE,
        hunterEnrichment: {
          contact: "Sam Berger",
          email: "sam.berger@suno.com",
          finderScore: 99,
          verifierStatus: "valid",
          verifierResult: "deliverable",
          verifierScore: 92,
          creditsUsed: 1.5,
          enrichedAt: "2026-11-22",
        },
      },
    });

    if (seeded.manualEnqueue?.opportunityId) {
      const opp = await getOpportunity(seeded.manualEnqueue.opportunityId);
      if (opp) {
        await updateOpportunityImportMetadata(opp.id, {
          ...(opp.importMetadata ?? {}),
          dealType: SUNO_PARTNERSHIP_DEAL_TYPE,
          businessCategory: "owned",
          productExperience: "rave_choir",
        });
      }
    }

    if (seeded.created) result.createdOrgs = 1;
    else result.updatedOrgs = 1;
    result.contactsCreated = seeded.contactsCreated;
    result.contactsUpdated = seeded.contactsUpdated;
    if (seeded.manualEnqueue?.queueItemId) result.enqueued = 1;

    result.organizations.push({
      id: seeded.organization.id,
      name: seeded.organization.name,
      created: seeded.created,
      contactCount: seeded.contacts.length,
      queueItemId: seeded.manualEnqueue?.queueItemId ?? null,
    });
  } catch (err) {
    result.errors.push({
      name: seed.name,
      error: err instanceof Error ? err.message : String(err),
    });
  }

  return result;
}

/** Read-only progress check — no emails. */
export async function getSunoPartnershipSeedStatus(): Promise<{
  expected: number;
  present: boolean;
  markedSeeded: boolean;
  contactCount: number;
  done: boolean;
  organization: {
    name: string;
    present: boolean;
    markedSeeded: boolean;
    contactCount: number;
  };
}> {
  const seed = SUNO_PARTNERSHIP_SEED;
  const existing = await findExistingOrganization(seed.name, seed.websiteUrl);
  if (!existing) {
    return {
      expected: 1,
      present: false,
      markedSeeded: false,
      contactCount: 0,
      done: false,
      organization: {
        name: seed.name,
        present: false,
        markedSeeded: false,
        contactCount: 0,
      },
    };
  }
  const meta = (existing.importMetadata ?? {}) as Record<string, unknown>;
  const contacts = await listContactsForOrganization(existing.id);
  const markedSeeded = meta.sunoPartnershipSeeded === true;
  const contactCount = contacts.length;
  return {
    expected: 1,
    present: true,
    markedSeeded,
    contactCount,
    done: markedSeeded && contactCount >= 1,
    organization: {
      name: existing.name,
      present: true,
      markedSeeded,
      contactCount,
    },
  };
}
