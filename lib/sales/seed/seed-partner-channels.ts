import { refreshAutoSendPlan } from "@/lib/sales/autosend/tick";
import { listContactsForOrganization } from "@/lib/sales/db/contacts";
import { getOpportunity, updateOpportunityImportMetadata } from "@/lib/sales/db/opportunities";
import { findExistingOrganization, updateOrganization } from "@/lib/sales/db/organizations";
import { listDraftsForOpportunity, updateDraftAiCopy } from "@/lib/sales/db/outreach";
import { createOrUpdateQueueItem } from "@/lib/sales/db/queue";
import {
  PARTNER_CHANNEL_SEEDS,
  partnerChannelDraft,
  type PartnerChannelSeed,
} from "@/lib/sales/seed/partner-channels";
import { seedOrgWithContacts } from "@/lib/sales/seed/seed-org-with-contacts";

const SEEDED_FLAG = "partnerChannelsSeeded";

export type SeedPartnerChannelsResult = {
  attempted: number;
  createdOrgs: number;
  updatedOrgs: number;
  enqueued: number;
  skippedAlreadySeeded: number;
  errors: Array<{ name: string; error: string }>;
  organizations: Array<{
    name: string;
    channel: string;
    created: boolean;
    skipped: boolean;
    queueItemId: string | null;
    contactNames: string[];
  }>;
};

export async function seedPartnerChannels(options?: { force?: boolean }): Promise<SeedPartnerChannelsResult> {
  const force = Boolean(options?.force);
  const result: SeedPartnerChannelsResult = {
    attempted: PARTNER_CHANNEL_SEEDS.length,
    createdOrgs: 0,
    updatedOrgs: 0,
    enqueued: 0,
    skippedAlreadySeeded: 0,
    errors: [],
    organizations: [],
  };

  for (const seed of PARTNER_CHANNEL_SEEDS) {
    try {
      if (!force) {
        const existing = await findExistingOrganization(seed.name, seed.websiteUrl);
        const meta = (existing?.importMetadata ?? {}) as Record<string, unknown>;
        if (existing && meta[SEEDED_FLAG] === true) {
          result.skippedAlreadySeeded += 1;
          result.organizations.push({
            name: existing.name,
            channel: seed.channel,
            created: false,
            skipped: true,
            queueItemId: null,
            contactNames: [],
          });
          continue;
        }
      }

      const seeded = await seedOrgWithContacts(seed);
      const queued = seeded.manualEnqueue;
      if (!queued) throw new Error("Queue item was not created.");

      await updateOrganization(seeded.organization.id, {
        importMetadata: {
          ...(seeded.organization.importMetadata ?? {}),
          [SEEDED_FLAG]: true,
          partnerChannelsSeededAt: new Date().toISOString(),
          partnerChannel: seed.channel,
          bookingAgentKind: seed.channel,
          salesInitiative: "booking_agents",
          businessCategory: "commissioned",
          productExperience: "anthem",
          dealType: "production_partnership",
          revenueEngine: "premium",
        },
      });

      const opp = await getOpportunity(queued.opportunityId);
      await updateOpportunityImportMetadata(queued.opportunityId, {
        ...(opp?.importMetadata ?? {}),
        partnerChannel: seed.channel,
        bookingAgentKind: seed.channel,
        businessCategory: "commissioned",
        productExperience: "anthem",
        dealType: "production_partnership",
        salesInitiative: "booking_agents",
        [SEEDED_FLAG]: true,
      });

      const stored = await listContactsForOrganization(seeded.organization.id);
      const wanted = new Set(seed.contacts.map((contact) => contact.email.toLowerCase()));
      const byId = new Map(stored.map((contact) => [contact.id, contact]));
      const drafts = await listDraftsForOpportunity(queued.opportunityId);
      const primary = stored.find(
        (contact) => (contact.email ?? "").trim().toLowerCase() === seed.primaryEmail
      );
      let primaryDraftId: string | null = null;
      for (const draft of drafts) {
        if (draft.kind !== "initial" || !draft.contactId) continue;
        const contact = byId.get(draft.contactId);
        if (!contact?.email || !wanted.has(contact.email.trim().toLowerCase())) continue;
        if (
          (draft.status === "draft" || draft.status === "qa_flagged") &&
          draft.editedSubject == null &&
          draft.editedBody == null &&
          contact.fullName
        ) {
          const copy = partnerChannelDraft(seed.channel, contact.fullName, seed.name);
          await updateDraftAiCopy(draft.id, { aiSubject: copy.subject, aiBody: copy.body });
        }
        if (draft.contactId === primary?.id) primaryDraftId = draft.id;
      }
      if (primaryDraftId && primaryDraftId !== queued.outreachDraftId) {
        await createOrUpdateQueueItem({
          opportunityId: queued.opportunityId,
          outreachDraftId: primaryDraftId,
          prospectScoreId: queued.prospectScoreId,
          touchCreatedAt: true,
        });
      }

      if (seeded.created) result.createdOrgs += 1;
      else result.updatedOrgs += 1;
      result.enqueued += 1;
      result.organizations.push({
        name: seeded.organization.name,
        channel: seed.channel,
        created: seeded.created,
        skipped: false,
        queueItemId: queued.queueItemId,
        contactNames: seed.contacts.map((contact) => contact.fullName),
      });
    } catch (err) {
      result.errors.push({
        name: seed.name,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  await refreshAutoSendPlan().catch(() => null);
  return result;
}

/** Names and channels only. Safe for the public cron status check. */
export async function getPartnerChannelsStatus(): Promise<{
  expected: number;
  present: number;
  markedSeeded: number;
  queued: number;
  done: boolean;
  organizations: Array<{
    name: string;
    channel: PartnerChannelSeed["channel"];
    present: boolean;
    markedSeeded: boolean;
    contactCount: number;
    matchedContactNames: string[];
  }>;
}> {
  const organizations = [];
  for (const seed of PARTNER_CHANNEL_SEEDS) {
    const existing = await findExistingOrganization(seed.name, seed.websiteUrl);
    const meta = (existing?.importMetadata ?? {}) as Record<string, unknown>;
    const wanted = new Set(seed.contacts.map((contact) => contact.fullName.toLowerCase()));
    let matchedContactNames: string[] = [];
    let contactCount = 0;
    if (existing) {
      const contacts = await listContactsForOrganization(existing.id);
      contactCount = contacts.filter((contact) => !contact.duplicateOfContactId).length;
      matchedContactNames = contacts
        .map((contact) => contact.fullName)
        .filter((name): name is string => Boolean(name && wanted.has(name.toLowerCase())));
    }
    organizations.push({
      name: seed.name,
      channel: seed.channel,
      present: Boolean(existing),
      markedSeeded: Boolean(existing && meta[SEEDED_FLAG] === true),
      contactCount,
      matchedContactNames,
    });
  }
  const markedSeeded = organizations.filter((org) => org.markedSeeded).length;
  return {
    expected: PARTNER_CHANNEL_SEEDS.length,
    present: organizations.filter((org) => org.present).length,
    markedSeeded,
    queued: markedSeeded,
    done: markedSeeded === PARTNER_CHANNEL_SEEDS.length,
    organizations,
  };
}
