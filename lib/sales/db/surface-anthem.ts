import { readProductExperience } from "@/lib/sales/business-model";
import { readDealForecast } from "@/lib/sales/engines";
import { isAnthemConferenceWork, isHiddenFromWorkingQueue, salesTodayYmd } from "@/lib/sales/queue/priority";
import { readAnthemPricing } from "@/lib/sales/pricing/metadata";
import { isDoNotProspect } from "@/lib/sales/prospecting/do-not-prospect";
import { isParkedOpportunity } from "@/lib/sales/follow-up/parked";
import { readSalesInitiative } from "@/lib/sales/initiatives";
import { requireSupabaseAdmin } from "./client";
import { updateOpportunityImportMetadata } from "./opportunities";
import { createOrUpdateQueueItem } from "./queue";

type OppRow = {
  id: string;
  title: string;
  organization_id: string;
  opportunity_type_id: string | null;
  event_or_initiative_name: string | null;
  event_date_estimate: string | null;
  relationship_stage: string | null;
  next_follow_up_at: string | null;
  import_metadata: Record<string, unknown> | null;
};

type OrgRow = {
  id: string;
  name: string;
  organization_type_id: string | null;
  is_existing_client: boolean | null;
  import_metadata: Record<string, unknown> | null;
};

/**
 * Put awaiting-contact Anthem conferences on the queue even when they have no
 * email yet. The pipeline used to keep those rows off the list. Each call
 * enqueues a bounded batch so opening the queue drains the backlog.
 */
export async function surfaceAwaitingAnthemConferences(limit = 25): Promise<number> {
  if (limit <= 0) return 0;
  const db = requireSupabaseAdmin();
  const today = salesTodayYmd();

  const [oppTypes, orgTypes] = await Promise.all([
    db.from("opportunity_types").select("id, key"),
    db.from("organization_types").select("id, key"),
  ]);
  if (oppTypes.error) throw new Error(oppTypes.error.message);
  if (orgTypes.error) throw new Error(orgTypes.error.message);
  const oppTypeKey = new Map(
    ((oppTypes.data ?? []) as { id: string; key: string }[]).map((row) => [row.id, row.key])
  );
  const orgTypeKey = new Map(
    ((orgTypes.data ?? []) as { id: string; key: string }[]).map((row) => [row.id, row.key])
  );

  const conferenceTypeIds = Array.from(oppTypeKey.entries())
    .filter(([, key]) => key === "annual_conference" || key === "association_convention")
    .map(([id]) => id);
  const titleMatch = "title.ilike.%conference%,title.ilike.%summit%,title.ilike.%convention%,title.ilike.%congress%";
  const orFilter = conferenceTypeIds.length
    ? `opportunity_type_id.in.(${conferenceTypeIds.join(",")}),${titleMatch}`
    : titleMatch;

  const candidates: { opp: OppRow; org: OrgRow; scoreId: string | null; value: number; eventDate: string }[] = [];
  // Oldest first. Stamping metadata bumps updated_at, so the next open drains the next batch
  // instead of rereading the same newest page.
  const { data, error } = await db
    .from("opportunities")
    .select(
      "id, title, organization_id, opportunity_type_id, event_or_initiative_name, event_date_estimate, relationship_stage, next_follow_up_at, import_metadata"
    )
    .eq("status", "awaiting_contact")
    .or(orFilter)
    .order("updated_at", { ascending: true })
    .limit(150);
  if (error) throw new Error(error.message);
  const opps = (data ?? []) as OppRow[];
  if (opps.length > 0) {

    const orgIds = Array.from(new Set(opps.map((row) => row.organization_id)));
    const oppIds = opps.map((row) => row.id);
    const [orgRes, queuedRes, scoreRes] = await Promise.all([
      db
        .from("organizations")
        .select("id, name, organization_type_id, is_existing_client, import_metadata")
        .in("id", orgIds),
      db.from("approval_queue_items").select("opportunity_id").eq("kind", "initial").in("opportunity_id", oppIds),
      db.from("prospect_scores").select("id, opportunity_id, total_score, created_at").in("opportunity_id", oppIds),
    ]);
    if (orgRes.error) throw new Error(orgRes.error.message);
    if (queuedRes.error) throw new Error(queuedRes.error.message);
    if (scoreRes.error) throw new Error(scoreRes.error.message);

    const orgById = new Map(((orgRes.data ?? []) as OrgRow[]).map((row) => [row.id, row]));
    const alreadyQueued = new Set(
      ((queuedRes.data ?? []) as { opportunity_id: string }[]).map((row) => row.opportunity_id)
    );
    const scoreByOpp = new Map<string, { id: string; createdAt: string }>();
    for (const row of (scoreRes.data ?? []) as { id: string; opportunity_id: string; created_at: string }[]) {
      const prev = scoreByOpp.get(row.opportunity_id);
      if (!prev || row.created_at > prev.createdAt) scoreByOpp.set(row.opportunity_id, { id: row.id, createdAt: row.created_at });
    }

    for (const opp of opps) {
      if (alreadyQueued.has(opp.id)) continue;
      const org = orgById.get(opp.organization_id);
      if (!org || org.is_existing_client) continue;
      if (isDoNotProspect(org.import_metadata)) continue;
      if (
        isParkedOpportunity({
          relationshipStage: opp.relationship_stage,
          importMetadata: opp.import_metadata,
        })
      ) {
        continue;
      }
      if (isHiddenFromWorkingQueue({ nextFollowUpAt: opp.next_follow_up_at, relationshipStage: opp.relationship_stage }, today)) {
        continue;
      }
      const salesInitiative = readSalesInitiative(org.import_metadata);
      const opportunityTypeKey = opp.opportunity_type_id ? oppTypeKey.get(opp.opportunity_type_id) ?? null : null;
      const organizationTypeKey = org.organization_type_id ? orgTypeKey.get(org.organization_type_id) ?? null : null;
      const productExperience =
        readProductExperience(opp.import_metadata) ?? readProductExperience(org.import_metadata);
      const title = [opp.title, opp.event_or_initiative_name].filter(Boolean).join(" ");
      if (
        !isAnthemConferenceWork({
          organizationName: org.name,
          opportunityTitle: title,
          salesInitiative,
          opportunityTypeKey,
          organizationTypeKey,
          productExperience,
        })
      ) {
        continue;
      }
      const potential = readDealForecast(opp.import_metadata).potentialAmount;
      const suggested = readAnthemPricing(opp.import_metadata).suggestedAnthemFee;
      const value = (potential != null && potential > 0 ? potential : suggested) ?? 0;
      candidates.push({
        opp,
        org,
        scoreId: scoreByOpp.get(opp.id)?.id ?? null,
        value,
        eventDate: opp.event_date_estimate?.slice(0, 10) || "9999-12-31",
      });
    }
  }

  candidates.sort((a, b) => b.value - a.value || a.eventDate.localeCompare(b.eventDate) || a.org.name.localeCompare(b.org.name));

  const batch = candidates.slice(0, limit);
  const WRITE_CONCURRENCY = 5;
  for (let i = 0; i < batch.length; i += WRITE_CONCURRENCY) {
    await Promise.all(
      batch.slice(i, i + WRITE_CONCURRENCY).map(async (candidate) => {
        await createOrUpdateQueueItem({
          opportunityId: candidate.opp.id,
          outreachDraftId: null,
          prospectScoreId: candidate.scoreId,
        });
        await updateOpportunityImportMetadata(candidate.opp.id, {
          ...(candidate.opp.import_metadata ?? {}),
          queueWithoutEmail: true,
        });
      })
    );
  }
  return batch.length;
}
