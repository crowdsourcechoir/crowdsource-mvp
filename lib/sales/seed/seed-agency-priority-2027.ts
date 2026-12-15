import { listContactsForOrganization } from "@/lib/sales/db/contacts";
import { findExistingOrganization, updateOrganization } from "@/lib/sales/db/organizations";
import {
  AGENCY_PRIORITY_LIST,
  AGENCY_PRIORITY_NEW_SEEDS,
  type AgencyPriorityEntry,
} from "@/lib/sales/seed/agency-priority-2027";
import { seedOrgWithContacts } from "@/lib/sales/seed/seed-org-with-contacts";

const SEEDED_FLAG = "agencyPriority2027Seeded";

function priorityMetadata(
  existing: Record<string, unknown> | null | undefined,
  entry: AgencyPriorityEntry
): Record<string, unknown> {
  return {
    ...(existing ?? {}),
    agencyPriority: entry.priority,
    agencyLeadWith: entry.leadWith,
    agencyWhyPursue: entry.why,
    agencyPriorityList: "2026-12",
    bookingAgentKind: "experiential_agency",
    salesInitiative: "booking_agents",
    revenueEngine: "premium",
  };
}

export type SeedAgencyPriorityResult = {
  attempted: number;
  created: string[];
  alreadyPresent: string[];
  stamped: string[];
  missingExisting: string[];
  contactsCreated: number;
  contactsUpdated: number;
  enqueued: number;
  errors: Array<{ name: string; error: string }>;
};

/**
 * Idempotent. Agencies already in the queue only get their priority and "lead with" stamped
 * (no new queue item, no new contacts). Unseeded ones are created with contacts and queued
 * in Booking agents. Safe to re-run when the priority list grows (11–13 sports agencies, etc.).
 */
export async function seedAgencyPriority2027(options?: { force?: boolean }): Promise<SeedAgencyPriorityResult> {
  const force = Boolean(options?.force);
  const result: SeedAgencyPriorityResult = {
    attempted: AGENCY_PRIORITY_LIST.length,
    created: [],
    alreadyPresent: [],
    stamped: [],
    missingExisting: [],
    contactsCreated: 0,
    contactsUpdated: 0,
    enqueued: 0,
    errors: [],
  };

  for (const entry of AGENCY_PRIORITY_LIST) {
    try {
      const existing = await findExistingOrganization(entry.name, entry.websiteUrl);
      const meta = (existing?.importMetadata ?? {}) as Record<string, unknown>;

      if (entry.alreadySeeded) {
        if (!existing) {
          result.missingExisting.push(entry.name);
          continue;
        }
        if (meta.agencyPriority !== entry.priority || meta.agencyLeadWith !== entry.leadWith) {
          await updateOrganization(existing.id, { importMetadata: priorityMetadata(existing.importMetadata, entry) });
          result.stamped.push(entry.name);
        } else {
          result.alreadyPresent.push(entry.name);
        }
        continue;
      }

      if (existing && meta[SEEDED_FLAG] === true && !force) {
        result.alreadyPresent.push(entry.name);
        continue;
      }

      const seed = AGENCY_PRIORITY_NEW_SEEDS.find((s) => s.name === entry.name);
      if (!seed) throw new Error(`No seed for ${entry.name}`);
      const seeded = await seedOrgWithContacts(seed);
      await updateOrganization(seeded.organization.id, {
        importMetadata: {
          ...priorityMetadata(seeded.organization.importMetadata, entry),
          [SEEDED_FLAG]: true,
          agencyPriority2027SeededAt: new Date().toISOString(),
          hunterCreditsSpent: 5,
        },
      });
      if (seeded.created) result.created.push(entry.name);
      else result.alreadyPresent.push(entry.name);
      result.contactsCreated += seeded.contactsCreated;
      result.contactsUpdated += seeded.contactsUpdated;
      if (seeded.manualEnqueue?.queueItemId) result.enqueued += 1;
    } catch (err) {
      result.errors.push({ name: entry.name, error: err instanceof Error ? err.message : String(err) });
    }
  }

  return result;
}

/** Names and counts only. Safe for the public cron status check. */
export async function getAgencyPriority2027Status(): Promise<{
  expected: number;
  present: number;
  done: boolean;
  agencies: Array<{
    priority: number;
    name: string;
    present: boolean;
    stamped: boolean;
    contactCount: number;
  }>;
}> {
  const agencies: Awaited<ReturnType<typeof getAgencyPriority2027Status>>["agencies"] = [];
  for (const entry of AGENCY_PRIORITY_LIST) {
    const existing = await findExistingOrganization(entry.name, entry.websiteUrl);
    const meta = (existing?.importMetadata ?? {}) as Record<string, unknown>;
    const contacts = existing ? await listContactsForOrganization(existing.id) : [];
    agencies.push({
      priority: entry.priority,
      name: entry.name,
      present: Boolean(existing),
      stamped: meta.agencyPriority === entry.priority,
      contactCount: contacts.length,
    });
  }
  const present = agencies.filter((a) => a.present).length;
  return {
    expected: agencies.length,
    present,
    done: agencies.every((a) => a.present && a.stamped && a.contactCount > 0),
    agencies,
  };
}
