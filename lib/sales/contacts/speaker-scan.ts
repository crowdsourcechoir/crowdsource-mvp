import { requireSupabaseAdmin } from "@/lib/sales/db/client";
import { updateContact } from "@/lib/sales/db/contacts";
import {
  CONTACT_CLASS_SPEAKER,
  assessSpeaker,
  isOperatorKept,
  type SpeakerVerdict,
} from "@/lib/sales/contacts/speaker";
import { emailDomainsForOrganization } from "@/lib/sales/enrichment/email-domain";

export type SpeakerScanRow = {
  contactId: string;
  fullName: string | null;
  roleTitle: string | null;
  organizationId: string;
  organizationName: string | null;
  source: string;
  verdict: SpeakerVerdict;
  signals: string[];
  emailDomain: string;
  reason: string;
  alreadyFlagged: boolean;
};

export type SpeakerScanResult = {
  scanned: number;
  speakerOnly: SpeakerScanRow[];
  needsReview: SpeakerScanRow[];
  /** Speak, but also hold a buying role at the right company. Left alone. */
  speakerAndStaff: number;
  keptByOperator: number;
  applied: number;
};

const PAGE = 1000;
const ORG_CHUNK = 100;

/**
 * Reads every contact, scores each for speaker signals, and reports. With `apply`, `speaker_only`
 * rows get `importMetadata.contactClass = "speaker"` so queue selection and sending skip them.
 * Nothing is deleted. `keep` on a contact id clears the flag for good.
 */
export async function scanSpeakerContacts(options?: { apply?: boolean }): Promise<SpeakerScanResult> {
  const db = requireSupabaseAdmin();
  const result: SpeakerScanResult = {
    scanned: 0,
    speakerOnly: [],
    needsReview: [],
    speakerAndStaff: 0,
    keptByOperator: 0,
    applied: 0,
  };

  const orgCache = new Map<string, { name: string | null; domains: string[] }>();
  async function loadOrgs(ids: string[]) {
    const missing = Array.from(new Set(ids)).filter((id) => !orgCache.has(id));
    for (let i = 0; i < missing.length; i += ORG_CHUNK) {
      const chunk = missing.slice(i, i + ORG_CHUNK);
      const { data, error } = await db.from("organizations").select("id,name,website_url").in("id", chunk);
      if (error) throw new Error(error.message);
      for (const row of data ?? []) {
        const websiteUrl = (row.website_url as string | null) ?? null;
        const name = (row.name as string | null) ?? null;
        orgCache.set(row.id as string, {
          name,
          domains: emailDomainsForOrganization({ websiteUrl, organizationName: name }).domains,
        });
      }
      for (const id of chunk) if (!orgCache.has(id)) orgCache.set(id, { name: null, domains: [] });
    }
  }

  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("contacts")
      .select("id,organization_id,full_name,role_title,role_category,email,source,import_metadata,duplicate_of_contact_id")
      .order("created_at", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    await loadOrgs(rows.map((row) => row.organization_id as string));

    for (const row of rows) {
      if (row.duplicate_of_contact_id) continue;
      result.scanned += 1;
      const meta = (row.import_metadata as Record<string, unknown> | null) ?? null;
      if (isOperatorKept(meta)) {
        result.keptByOperator += 1;
        continue;
      }
      const org = orgCache.get(row.organization_id as string);
      const assessment = assessSpeaker(
        {
          roleTitle: row.role_title as string | null,
          roleCategory: row.role_category as string | null,
          email: row.email as string | null,
          source: row.source as string | null,
          importMetadata: meta,
        },
        org?.domains ?? []
      );
      if (assessment.verdict === "not_speaker") continue;
      if (assessment.verdict === "speaker_and_staff") {
        result.speakerAndStaff += 1;
        continue;
      }
      const report: SpeakerScanRow = {
        contactId: row.id as string,
        fullName: (row.full_name as string | null) ?? null,
        roleTitle: (row.role_title as string | null) ?? null,
        organizationId: row.organization_id as string,
        organizationName: org?.name ?? null,
        source: (row.source as string | null) ?? "manual",
        verdict: assessment.verdict,
        signals: assessment.signals,
        emailDomain: assessment.emailDomain,
        reason: assessment.reason,
        alreadyFlagged: meta?.contactClass === CONTACT_CLASS_SPEAKER,
      };
      if (assessment.verdict === "speaker_only") {
        result.speakerOnly.push(report);
        if (options?.apply && !report.alreadyFlagged) {
          await updateContact(report.contactId, {
            importMetadata: {
              ...(meta ?? {}),
              contactClass: CONTACT_CLASS_SPEAKER,
              contactClassReason: assessment.reason,
              contactClassAt: new Date().toISOString(),
            },
          });
          result.applied += 1;
        }
      } else {
        result.needsReview.push(report);
      }
    }
    if (rows.length < PAGE) break;
  }
  return result;
}

/** Operator override: this person is worth contacting even though they speak. */
export async function keepSpeakerContact(contactId: string): Promise<void> {
  const db = requireSupabaseAdmin();
  const { data, error } = await db.from("contacts").select("import_metadata").eq("id", contactId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Contact not found.");
  const meta = { ...((data.import_metadata as Record<string, unknown> | null) ?? {}) };
  delete meta.contactClass;
  delete meta.contactClassReason;
  delete meta.contactClassAt;
  await updateContact(contactId, { importMetadata: { ...meta, speakerOverride: "keep" } });
}
