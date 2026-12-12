import { requireSupabaseAdmin } from "./client";
import { sortQueueSidebarItems } from "../queue/sidebar";
import { isHiddenFromWorkingQueue, salesTodayYmd } from "../queue/priority";
import { classifyQueueCategory } from "../queue/category";
import { pnwSportsPriorityTier } from "../queue/pnw-sports-priority";
import { resolveQueueRecentlyAddedAt } from "../queue/added";
import { resolveBusinessModelFromMetadata } from "../business-model";
import { readSalesInitiative } from "../initiatives";
import { readDealForecast, resolveFlagshipOffer, resolveRevenueEngine } from "../engines";
import { readAnthemPricing } from "../pricing/metadata";
import { classifyWorkstream, qualificationScore } from "../strategy/playbook";
import { isFollowUpDueOnOrBeforeToday } from "../follow-up/calendar";
import { isParkedOpportunity } from "../follow-up/parked";
import { opportunityOutreachKind } from "../outreach/contact-outreach";
import { isDoNotProspect } from "../prospecting/do-not-prospect";
import { loadSalesTodayTasks } from "./follow-ups";
import type { QueueScope } from "../queue/scope";
import type { ApprovalQueueItem, ApprovalQueueItemKind, ApprovalQueueItemStatus, QueueSidebarItem, RelationshipStage } from "../types";

const IN_CHUNK = 150;

const CHUNK_CONCURRENCY = 4;

async function fetchInChunks<T>(
  ids: string[],
  run: (chunk: string[]) => Promise<{ data: T[] | null; error: { message: string } | null }>
): Promise<T[]> {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += IN_CHUNK) chunks.push(unique.slice(i, i + IN_CHUNK));
  const out: T[] = [];
  for (let i = 0; i < chunks.length; i += CHUNK_CONCURRENCY) {
    const batch = await Promise.all(chunks.slice(i, i + CHUNK_CONCURRENCY).map((chunk) => run(chunk)));
    for (const { data, error } of batch) {
      if (error) throw new Error(error.message);
      if (data) out.push(...data);
    }
  }
  return out;
}

function rowToQueueItem(row: Record<string, unknown>): ApprovalQueueItem {
  return {
    id: row.id as string,
    opportunityId: row.opportunity_id as string,
    outreachDraftId: (row.outreach_draft_id as string | null) ?? null,
    prospectScoreId: (row.prospect_score_id as string | null) ?? null,
    kind: ((row.kind as ApprovalQueueItemKind | null) ?? "initial") as ApprovalQueueItemKind,
    duplicateWarning: (row.duplicate_warning as boolean) ?? false,
    status: (row.status as ApprovalQueueItemStatus) ?? "pending",
    decisionNotes: (row.decision_notes as string | null) ?? null,
    decidedBy: (row.decided_by as string | null) ?? null,
    decidedAt: (row.decided_at as string | null) ?? null,
    deferredUntil: (row.deferred_until as string | null) ?? null,
    lastDigestedAt: (row.last_digested_at as string | null) ?? null,
    createdAt: row.created_at as string,
  };
}

function isMissingLastDigestedColumn(message: string): boolean {
  return /last_digested_at/i.test(message) || /column .* does not exist/i.test(message);
}

/** Upserts the *initial* pipeline queue row for an opportunity (partial unique on kind=initial). */
export async function createOrUpdateQueueItem(input: {
  opportunityId: string;
  outreachDraftId?: string | null;
  prospectScoreId?: string | null;
  duplicateWarning?: boolean;
  /**
   * Explicit operator reopen (manual seed / force queue). Default false so the AI pipeline
   * never clobbers a human reject/defer/duplicate decision.
   */
  reopenDecided?: boolean;
  /**
   * Bump created_at so "Last 7 days" treats a manual re-queue / seed as newly added.
   * Pipeline refreshes leave created_at alone.
   */
  touchCreatedAt?: boolean;
}): Promise<ApprovalQueueItem> {
  const db = requireSupabaseAdmin();
  const existing = await getInitialQueueItemByOpportunity(input.opportunityId);
  if (existing) {
    // Only refresh draft/score pointers while still pending — never clobber a human decision
    // unless reopenDecided is explicitly requested (e.g. Joel asks to put Seahawks back).
    if (existing.status !== "pending" && !input.reopenDecided) return existing;
    const row: Record<string, unknown> = {
      outreach_draft_id: input.outreachDraftId ?? null,
      prospect_score_id: input.prospectScoreId ?? null,
      duplicate_warning: input.duplicateWarning ?? false,
      kind: "initial",
    };
    if (existing.status !== "pending" && input.reopenDecided) {
      row.status = "pending";
      row.decision_notes = null;
      row.decided_by = null;
      row.decided_at = null;
      row.deferred_until = null;
    }
    if (input.touchCreatedAt || (existing.status !== "pending" && input.reopenDecided)) {
      row.created_at = new Date().toISOString();
    }
    const { data, error } = await db
      .from("approval_queue_items")
      .update(row)
      .eq("id", existing.id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return rowToQueueItem(data);
  }

  const { data, error } = await db
    .from("approval_queue_items")
    .insert({
      opportunity_id: input.opportunityId,
      outreach_draft_id: input.outreachDraftId ?? null,
      prospect_score_id: input.prospectScoreId ?? null,
      duplicate_warning: input.duplicateWarning ?? false,
      kind: "initial",
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return rowToQueueItem(data);
}

export async function createNudgeQueueItem(input: {
  opportunityId: string;
  outreachDraftId: string;
  prospectScoreId?: string | null;
}): Promise<ApprovalQueueItem> {
  const db = requireSupabaseAdmin();
  const { data, error } = await db
    .from("approval_queue_items")
    .insert({
      opportunity_id: input.opportunityId,
      outreach_draft_id: input.outreachDraftId,
      prospect_score_id: input.prospectScoreId ?? null,
      duplicate_warning: false,
      kind: "nudge",
      status: "pending",
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return rowToQueueItem(data);
}

export async function hasPendingNudgeQueueItem(opportunityId: string): Promise<boolean> {
  const db = requireSupabaseAdmin();
  const { count, error } = await db
    .from("approval_queue_items")
    .select("id", { count: "exact", head: true })
    .eq("opportunity_id", opportunityId)
    .eq("kind", "nudge")
    .eq("status", "pending");
  if (error) throw new Error(error.message);
  return (count ?? 0) > 0;
}

export async function findPendingNudgeQueueItemId(opportunityId: string, draftId: string): Promise<string | null> {
  const db = requireSupabaseAdmin();
  const { data, error } = await db
    .from("approval_queue_items")
    .select("id")
    .eq("opportunity_id", opportunityId)
    .eq("outreach_draft_id", draftId)
    .eq("kind", "nudge")
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.id ? String(data.id) : null;
}

export async function hasPendingNudgeForContact(opportunityId: string, contactId: string): Promise<boolean> {
  const db = requireSupabaseAdmin();
  const { data: items, error } = await db
    .from("approval_queue_items")
    .select("outreach_draft_id")
    .eq("opportunity_id", opportunityId)
    .eq("kind", "nudge")
    .eq("status", "pending");
  if (error) throw new Error(error.message);
  const draftIds = (items ?? []).map((row) => row.outreach_draft_id as string | null).filter((id): id is string => Boolean(id));
  if (draftIds.length === 0) return false;
  const { data: drafts, error: draftErr } = await db.from("outreach_drafts").select("id, contact_id").in("id", draftIds);
  if (draftErr) throw new Error(draftErr.message);
  return (drafts ?? []).some((row) => row.contact_id === contactId);
}

export async function listQueueItems(status?: ApprovalQueueItemStatus | "all"): Promise<ApprovalQueueItem[]> {
  const db = requireSupabaseAdmin();
  // PostgREST silently caps unpaged selects at 1000. Pending used to take that path ordered
  // oldest-first, which dropped recently seeded Elevate/Amplify rows from "To send" / Last 7 days.
  // Pages are fetched together so a long pending list is one round trip, not one per thousand rows.
  const pageSize = 1000;
  let countQuery = db.from("approval_queue_items").select("id", { count: "exact", head: true });
  if (status !== "all") countQuery = countQuery.eq("status", status ?? "pending");
  const { count, error: countErr } = await countQuery;
  if (countErr) throw new Error(countErr.message);
  const total = Math.min(count ?? 0, 9000);
  if (total === 0) return [];
  const pages = Math.ceil(total / pageSize);
  const pageResults = await Promise.all(
    Array.from({ length: pages }, (_, page) => {
      const from = page * pageSize;
      let query = db.from("approval_queue_items").select("*").order("created_at", { ascending: true });
      if (status !== "all") query = query.eq("status", status ?? "pending");
      return query.range(from, from + pageSize - 1);
    })
  );
  const out: ApprovalQueueItem[] = [];
  for (const { data, error } of pageResults) {
    if (error) throw new Error(error.message);
    out.push(...(data ?? []).map(rowToQueueItem));
  }
  return out;
}

/**
 * Sidebar payload for the approval queue. A handful of batched selects instead of
 * assembling contacts/drafts/findings for every pending org (that N+1 is what 522'd
 * Cloudflare once the D1 seed filled the queue).
 */
export async function listQueueSidebarItems(status?: ApprovalQueueItemStatus): Promise<QueueSidebarItem[]> {
  return assembleQueueSidebar(await listQueueItems(status));
}

export async function listQueueSidebarByScope(
  scope: QueueScope,
  options?: { includeSnoozed?: boolean }
): Promise<QueueSidebarItem[]> {
  if (scope === "due") return listDueQueueSidebar();
  const items = await listQueueItems(scope === "all" ? "all" : "pending");
  let sidebar = await assembleQueueSidebar(items);
  if (!options?.includeSnoozed) {
    const today = salesTodayYmd();
    sidebar = sidebar.filter((item) => !isHiddenFromWorkingQueue(item, today));
  }
  if (scope !== "all") return sortQueueSidebarItems(sidebar);
  return dedupeSidebarByOrganization(sidebar);
}

/** Follow-ups: live replies, plus any reminder dated today or earlier (including parked check-ins). */
async function listDueQueueSidebar(): Promise<QueueSidebarItem[]> {
  const todayTasks = await loadSalesTodayTasks();
  const taskIds = new Set(todayTasks.tasks.map((task) => task.queueItemId).filter((id): id is string => Boolean(id)));
  const pending = await listQueueItems("pending");
  const sidebar = await assembleQueueSidebar(pending);
  const today = salesTodayYmd();
  const due = sidebar.filter(
    (item) =>
      taskIds.has(item.queueItem.id) ||
      (Boolean(item.nextFollowUpAt) && !isHiddenFromWorkingQueue(item, today))
  );
  const missing = Array.from(taskIds).filter((id) => !due.some((item) => item.queueItem.id === id));
  if (missing.length > 0) {
    const extras = (await Promise.all(missing.map((id) => getQueueItem(id)))).filter((row): row is ApprovalQueueItem => Boolean(row));
    due.push(...(await assembleQueueSidebar(extras)));
  }
  return sortQueueSidebarItems(due);
}

/**
 * Queue sidebar for a CRM funnel stage (same population as /admin/sales/funnel + dashboard).
 * Picks the best queue row per opportunity (pending nudge preferred, else newest).
 */
export async function listQueueSidebarByFunnelStage(stage: RelationshipStage): Promise<QueueSidebarItem[]> {
  const db = requireSupabaseAdmin();
  const { data: oppRows, error: oppErr } = await db
    .from("opportunities")
    .select("id")
    .eq("relationship_stage", stage)
    .order("stage_updated_at", { ascending: true });
  if (oppErr) throw new Error(oppErr.message);
  const oppIds = (oppRows ?? []).map((row) => String(row.id));
  if (oppIds.length === 0) return [];

  const queueRows = await fetchInChunks<Record<string, unknown>>(oppIds, async (chunk) =>
    db.from("approval_queue_items").select("*").in("opportunity_id", chunk)
  );
  const byOpp = new Map<string, ApprovalQueueItem>();
  for (const row of queueRows) {
    const item = rowToQueueItem(row);
    const prev = byOpp.get(item.opportunityId);
    if (!prev) {
      byOpp.set(item.opportunityId, item);
      continue;
    }
    const prevPending = prev.status === "pending";
    const nextPending = item.status === "pending";
    if (nextPending && !prevPending) {
      byOpp.set(item.opportunityId, item);
      continue;
    }
    if (nextPending === prevPending && item.createdAt > prev.createdAt) {
      byOpp.set(item.opportunityId, item);
    }
  }
  const sidebar = await assembleQueueSidebar(Array.from(byOpp.values()));
  if (stage === "parked") return sidebar;
  const today = salesTodayYmd();
  return sidebar.filter((item) => !isHiddenFromWorkingQueue(item, today));
}

function dedupeSidebarByOrganization(items: QueueSidebarItem[]): QueueSidebarItem[] {
  const byOrg = new Map<string, QueueSidebarItem>();
  for (const item of items) {
    const prev = byOrg.get(item.organizationId);
    if (!prev) {
      byOrg.set(item.organizationId, item);
      continue;
    }
    const prevPending = prev.queueItem.status === "pending";
    const nextPending = item.queueItem.status === "pending";
    if (nextPending && !prevPending) {
      byOrg.set(item.organizationId, item);
      continue;
    }
    if (nextPending === prevPending && item.queueItem.createdAt > prev.queueItem.createdAt) {
      byOrg.set(item.organizationId, item);
    }
  }
  return sortQueueSidebarItems(Array.from(byOrg.values()));
}

async function assembleQueueSidebar(
  items: ApprovalQueueItem[],
  options?: { includeHidden?: boolean }
): Promise<QueueSidebarItem[]> {
  if (items.length === 0) return [];
  const db = requireSupabaseAdmin();

  const scoreIds = items.map((item) => item.prospectScoreId).filter((id): id is string => Boolean(id));
  const draftIds = items.map((item) => item.outreachDraftId).filter((id): id is string => Boolean(id));

  const [opportunities, scoreRows, draftRows, opportunityTypes, organizationTypes] = await Promise.all([
    fetchInChunks<{
      id: string;
      title: string;
      organization_id: string;
      opportunity_type_id: string | null;
      gmail_thread_id: string | null;
      next_follow_up_at: string | null;
      last_inbound_at: string | null;
      last_outbound_at: string | null;
      relationship_stage: string | null;
      event_date_estimate: string | null;
      import_metadata: Record<string, unknown> | null;
    }>(
      items.map((item) => item.opportunityId),
      async (chunk) =>
        db
          .from("opportunities")
          .select(
            "id, title, organization_id, opportunity_type_id, gmail_thread_id, next_follow_up_at, last_inbound_at, last_outbound_at, relationship_stage, event_date_estimate, import_metadata"
          )
          .in("id", chunk)
    ),
    scoreIds.length > 0
      ? fetchInChunks<{ id: string; total_score: number }>(scoreIds, async (chunk) =>
          db.from("prospect_scores").select("id, total_score").in("id", chunk)
        )
      : Promise.resolve([]),
    draftIds.length > 0
      ? fetchInChunks<{ id: string; confidence_score: number | null }>(draftIds, async (chunk) =>
          db.from("outreach_drafts").select("id, confidence_score").in("id", chunk)
        )
      : Promise.resolve([]),
    db.from("opportunity_types").select("id, key"),
    db.from("organization_types").select("id, key"),
  ]);
  if (opportunityTypes.error) throw new Error(opportunityTypes.error.message);
  if (organizationTypes.error) throw new Error(organizationTypes.error.message);
  const oppById = new Map(opportunities.map((row) => [row.id, row]));
  const scoresById = new Map(scoreRows.map((row) => [row.id, Number(row.total_score)]));
  const confidenceByDraft = new Map<string, number>();
  for (const row of draftRows) {
    if (row.confidence_score != null) confidenceByDraft.set(row.id, Number(row.confidence_score));
  }
  const oppTypeKeyById = new Map(
    ((opportunityTypes.data ?? []) as { id: string; key: string }[]).map((row) => [row.id, row.key])
  );
  const orgTypeKeyById = new Map(
    ((organizationTypes.data ?? []) as { id: string; key: string }[]).map((row) => [row.id, row.key])
  );

  const organizations = await fetchInChunks<{
    id: string;
    name: string;
    organization_type_id: string | null;
    location_city: string | null;
    location_region: string | null;
    location_country: string | null;
    import_metadata: Record<string, unknown> | null;
  }>(
    opportunities.map((row) => row.organization_id),
    async (chunk) =>
      db
        .from("organizations")
        .select("id, name, organization_type_id, location_city, location_region, location_country, import_metadata")
        .in("id", chunk)
  );
  const orgById = new Map(organizations.map((row) => [row.id, row]));

  const sidebar: QueueSidebarItem[] = [];
  for (const queueItem of items) {
    const opportunity = oppById.get(queueItem.opportunityId);
    if (!opportunity) continue;
    const organization = orgById.get(opportunity.organization_id);
    if (!organization) continue;
    // Soft-hidden orgs (e.g. uncontacted state associations) stay out of the queue UI.
    // Already-contacted threads are never flagged do-not-prospect, so they remain visible.
    if (!options?.includeHidden && isDoNotProspect(organization.import_metadata)) continue;
    const opportunityTypeKey = opportunity.opportunity_type_id
      ? oppTypeKeyById.get(opportunity.opportunity_type_id) ?? null
      : null;
    const organizationTypeKey = organization.organization_type_id
      ? orgTypeKeyById.get(organization.organization_type_id) ?? null
      : null;
    const category = classifyQueueCategory({
      organizationName: organization.name,
      opportunityTitle: opportunity.title,
      opportunityTypeKey,
      organizationTypeKey,
      salesInitiative: readSalesInitiative(organization.import_metadata),
    });
    const nextFollowUpAt = opportunity.next_follow_up_at ?? null;
    const followUpDue =
      isFollowUpDueOnOrBeforeToday(nextFollowUpAt) || Boolean(opportunity.last_inbound_at && !nextFollowUpAt);
    const revenueEngine = resolveRevenueEngine(opportunity.import_metadata, organization.import_metadata);
    const flagshipOffer = resolveFlagshipOffer(opportunity.import_metadata, organization.import_metadata);
    const potentialAmount = readDealForecast(opportunity.import_metadata).potentialAmount;
    const suggestedFee = readAnthemPricing(opportunity.import_metadata).suggestedAnthemFee;
    const salesInitiative = readSalesInitiative(organization.import_metadata);
    const workstream = classifyWorkstream({
      revenueEngine,
      flagshipOffer,
      salesInitiative,
      category,
      organizationTypeKey,
    });
    const businessModel = resolveBusinessModelFromMetadata(
      opportunity.import_metadata,
      organization.import_metadata,
      {
        revenueEngine,
        flagshipOffer,
        salesInitiative,
        category,
        organizationTypeKey,
        workstream,
        opportunityTitle: opportunity.title,
      }
    );
    const relationshipStage = (opportunity.relationship_stage as RelationshipStage | null) ?? null;
    const outreachKind = opportunityOutreachKind({
      lastInboundAt: opportunity.last_inbound_at ?? null,
      lastOutboundAt: opportunity.last_outbound_at ?? null,
    });
    const qual = qualificationScore({
      hasDecisionMaker:
        Boolean(opportunity.last_inbound_at) ||
        relationshipStage === "interest" ||
        relationshipStage === "purchase",
      hasEventDate: Boolean(opportunity.event_date_estimate),
      hasPotentialAmount: potentialAmount != null && potentialAmount > 0,
      hasNextStep: Boolean(nextFollowUpAt) || followUpDue,
    });
    sidebar.push({
      queueItem,
      organizationId: organization.id,
      organizationName: organization.name,
      opportunityId: opportunity.id,
      opportunityTitle: opportunity.title,
      totalScore: queueItem.prospectScoreId ? scoresById.get(queueItem.prospectScoreId) ?? null : null,
      draftConfidence: queueItem.outreachDraftId
        ? confidenceByDraft.get(queueItem.outreachDraftId) ?? null
        : null,
      category,
      opportunityTypeKey,
      organizationTypeKey,
      recentlyAddedAt: resolveQueueRecentlyAddedAt(queueItem.createdAt, organization.import_metadata),
      outreachKind,
      nextFollowUpAt,
      gmailThreadId: opportunity.gmail_thread_id ?? null,
      followUpDue,
      relationshipStage,
      parked: isParkedOpportunity({
        relationshipStage,
        importMetadata: opportunity.import_metadata,
      }),
      eventDateEstimate: opportunity.event_date_estimate ?? null,
      revenueEngine,
      flagshipOffer,
      potentialAmount,
      suggestedFee,
      salesInitiative,
      needsContact: !queueItem.outreachDraftId && outreachKind === "none",
      workstream,
      businessCategory: businessModel.businessCategory,
      productExperience: businessModel.productExperience,
      dealType: businessModel.dealType,
      editionBloom: businessModel.editionBloom,
      qualificationScore: qual,
      locationCity: organization.location_city ?? null,
      locationRegion: organization.location_region ?? null,
      pnwSportsPriorityTier: pnwSportsPriorityTier({
        organizationName: organization.name,
        opportunityTitle: opportunity.title,
        category,
        opportunityTypeKey,
        organizationTypeKey,
        salesInitiative,
        productExperience: businessModel.productExperience,
        locationCity: organization.location_city,
        locationRegion: organization.location_region,
        locationCountry: organization.location_country,
      }),
      operatorQueuedForDate:
        typeof opportunity.import_metadata?.operatorQueuedForDate === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(opportunity.import_metadata.operatorQueuedForDate)
          ? opportunity.import_metadata.operatorQueuedForDate
          : null,
      operatorQueueOrder:
        typeof opportunity.import_metadata?.operatorQueueOrder === "number" &&
        Number.isFinite(opportunity.import_metadata.operatorQueueOrder)
          ? opportunity.import_metadata.operatorQueueOrder
          : null,
    });
  }
  return sortQueueSidebarItems(sidebar);
}

/**
 * Batched score lookup keyed by queue item id. Callers that only need to rank or filter by score
 * must not assemble every pending item first — that N+1 fans out into thousands of queries and
 * times out once the backlog is large (it is what stalled the morning digest).
 */
export async function scoresByQueueItemId(items: ApprovalQueueItem[]): Promise<Map<string, number>> {
  const scoreIds = items.map((item) => item.prospectScoreId).filter((id): id is string => Boolean(id));
  if (scoreIds.length === 0) return new Map();
  const db = requireSupabaseAdmin();
  const rows = await fetchInChunks<{ id: string; total_score: number }>(scoreIds, async (chunk) =>
    db.from("prospect_scores").select("id, total_score").in("id", chunk)
  );
  const byScoreId = new Map(rows.map((row) => [row.id, Number(row.total_score)]));
  const byQueueItem = new Map<string, number>();
  for (const item of items) {
    const score = item.prospectScoreId ? byScoreId.get(item.prospectScoreId) : undefined;
    if (score !== undefined && Number.isFinite(score)) byQueueItem.set(item.id, score);
  }
  return byQueueItem;
}

/** Pending queue items created at/after `sinceIso` — the "what's new since the last digest" query. */
export async function listQueueItemsCreatedSince(sinceIso: string): Promise<ApprovalQueueItem[]> {
  const db = requireSupabaseAdmin();
  const { data, error } = await db
    .from("approval_queue_items")
    .select("*")
    .eq("status", "pending")
    .gte("created_at", sinceIso)
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map(rowToQueueItem);
}

/**
 * Pending queue items that have never been included in a digest email.
 * Returns `null` when the `last_digested_at` column isn't migrated yet so callers can fall back.
 * Paginated — PostgREST silently caps unpaged selects at 1000 rows.
 */
export async function listPendingNeverDigestedQueueItems(): Promise<ApprovalQueueItem[] | null> {
  const db = requireSupabaseAdmin();
  const pageSize = 1000;
  const out: ApprovalQueueItem[] = [];
  let from = 0;
  for (;;) {
    const { data, error } = await db
      .from("approval_queue_items")
      .select("*")
      .eq("status", "pending")
      .is("last_digested_at", null)
      .order("created_at", { ascending: false })
      .range(from, from + pageSize - 1);
    if (error) {
      if (isMissingLastDigestedColumn(error.message)) return null;
      throw new Error(error.message);
    }
    const rows = (data ?? []).map(rowToQueueItem);
    out.push(...rows);
    if (rows.length < pageSize || from > 8000) break;
    from += pageSize;
  }
  return out;
}

/**
 * Marks queue rows as included in a digest. No-op (warn) if the tracking column isn't migrated.
 */
export async function markQueueItemsDigested(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const db = requireSupabaseAdmin();
  const { error } = await db
    .from("approval_queue_items")
    .update({ last_digested_at: new Date().toISOString() })
    .in("id", ids);
  if (error) {
    if (isMissingLastDigestedColumn(error.message)) {
      console.warn(
        "[digest] last_digested_at column missing — run supabase/sales-platform-add-digest-item-tracking.sql"
      );
      return;
    }
    throw new Error(error.message);
  }
}

/** Total pending backlog size, regardless of when it was created — included in the digest as a health signal. */
export async function countPendingQueueItems(): Promise<number> {
  const db = requireSupabaseAdmin();
  const { count, error } = await db.from("approval_queue_items").select("id", { count: "exact", head: true }).eq("status", "pending");
  if (error) throw new Error(error.message);
  return count ?? 0;
}

/** One sidebar row for a search/deep link, including accounts the bulk list hides. */
export async function getQueueSidebarItem(id: string): Promise<QueueSidebarItem | null> {
  const item = await getQueueItem(id);
  if (!item) return null;
  const rows = await assembleQueueSidebar([item], { includeHidden: true });
  return rows[0] ?? null;
}

export async function getQueueItem(id: string): Promise<ApprovalQueueItem | null> {
  const db = requireSupabaseAdmin();
  const { data, error } = await db.from("approval_queue_items").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? rowToQueueItem(data) : null;
}

export async function getInitialQueueItemByOpportunity(opportunityId: string): Promise<ApprovalQueueItem | null> {
  const db = requireSupabaseAdmin();
  const { data, error } = await db
    .from("approval_queue_items")
    .select("*")
    .eq("opportunity_id", opportunityId)
    .eq("kind", "initial")
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? rowToQueueItem(data) : null;
}

/** Prefer a pending item for this opportunity, else the most recently created row. */
export async function getQueueItemByOpportunity(opportunityId: string): Promise<ApprovalQueueItem | null> {
  const db = requireSupabaseAdmin();
  const { data: pending, error: pendingErr } = await db
    .from("approval_queue_items")
    .select("*")
    .eq("opportunity_id", opportunityId)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (pendingErr) throw new Error(pendingErr.message);
  if (pending) return rowToQueueItem(pending);

  const { data, error } = await db
    .from("approval_queue_items")
    .select("*")
    .eq("opportunity_id", opportunityId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? rowToQueueItem(data) : null;
}

/**
 * Removes a stale, never-decided queue row for an opportunity that a re-run has now determined
 * is NOT actually contact-ready. ONLY deletes pending *initial* items — nudge drafts are left alone.
 */
export async function retractPendingQueueItemForOpportunity(opportunityId: string): Promise<boolean> {
  const db = requireSupabaseAdmin();
  const { data, error } = await db
    .from("approval_queue_items")
    .delete()
    .eq("opportunity_id", opportunityId)
    .eq("status", "pending")
    .eq("kind", "initial")
    .select("id");
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

export async function decideQueueItem(
  id: string,
  input: { status: ApprovalQueueItemStatus; decisionNotes?: string | null; decidedBy?: string; deferredUntil?: string | null }
): Promise<ApprovalQueueItem> {
  const db = requireSupabaseAdmin();
  const row: Record<string, unknown> = {
    status: input.status,
    decision_notes: input.decisionNotes ?? null,
    decided_by: input.decidedBy ?? "operator",
    decided_at: new Date().toISOString(),
  };
  if (input.deferredUntil !== undefined) row.deferred_until = input.deferredUntil;
  const { data, error } = await db.from("approval_queue_items").update(row).eq("id", id).select().single();
  if (error) throw new Error(error.message);
  return rowToQueueItem(data);
}

/** Put a decided queue row back to pending so multi-contact outreach can continue. */
export async function reopenQueueItem(id: string): Promise<ApprovalQueueItem> {
  const db = requireSupabaseAdmin();
  const { data, error } = await db
    .from("approval_queue_items")
    .update({
      status: "pending",
      decision_notes: null,
      decided_by: null,
      decided_at: null,
      deferred_until: null,
    })
    .eq("id", id)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return rowToQueueItem(data);
}

/** Point a still-pending queue row at a different contact's draft (multi-contact picker). */
export async function setQueueItemOutreachDraft(id: string, outreachDraftId: string): Promise<ApprovalQueueItem> {
  const db = requireSupabaseAdmin();
  const { data, error } = await db
    .from("approval_queue_items")
    .update({ outreach_draft_id: outreachDraftId })
    .eq("id", id)
    .eq("status", "pending")
    .select()
    .single();
  if (error) throw new Error(error.message);
  return rowToQueueItem(data);
}
