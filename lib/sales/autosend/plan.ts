import {
  AUTO_SEND_DAILY_CAP,
  AUTO_SEND_HORIZON_DAYS,
  AUTO_SEND_LANES,
  LANE_DAILY_QUOTA,
  addDaysYmd,
  bandRank,
  eventDateBand,
  openSlotTimes,
  pacificClock,
  upcomingBusinessDays,
  type AutoSendLane,
} from "./policy";
import { isSportsTeamOrAthleticsOpportunity, pnwSportsPriorityTier } from "@/lib/sales/queue/pnw-sports-priority";
import type { AutoSendCandidate, AutoSendSlot } from "./types";

const STUCK_SENDING_MS = 10 * 60 * 1000;
const HISTORY_DAYS = 14;

function onDailyList(candidate: AutoSendCandidate): boolean {
  if (candidate.lane !== "large" && candidate.lane !== "partnership") return false;
  return !isSportsTeamOrAthleticsOpportunity({
    organizationName: candidate.organizationName,
    opportunityTitle: candidate.eventTitle,
  });
}

function candidatePnwTier(candidate: AutoSendCandidate): 0 | 1 | 2 | 3 {
  if (candidate.pnwSportsPriorityTier != null) return candidate.pnwSportsPriorityTier;
  return pnwSportsPriorityTier({
    organizationName: candidate.organizationName,
    opportunityTitle: candidate.eventTitle,
  });
}

function compareCandidates(a: AutoSendCandidate, b: AutoSendCandidate, todayYmd: string): number {
  const aPnw = candidatePnwTier(a);
  const bPnw = candidatePnwTier(b);
  if (aPnw !== bPnw) return bPnw - aPnw;
  const band =
    bandRank(eventDateBand(a.eventDate, todayYmd)) - bandRank(eventDateBand(b.eventDate, todayYmd));
  if (band !== 0) return band;
  if (b.score !== a.score) return b.score - a.score;
  return a.eventDate.localeCompare(b.eventDate) || a.organizationName.localeCompare(b.organizationName);
}

function slotFromCandidate(candidate: AutoSendCandidate, day: string, scheduledAt: string): AutoSendSlot {
  return {
    queueItemId: candidate.queueItemId,
    opportunityId: candidate.opportunityId,
    organizationId: candidate.organizationId,
    organizationName: candidate.organizationName,
    contactName: candidate.contactName,
    contactEmail: candidate.contactEmail,
    subject: candidate.subject,
    body: candidate.body,
    suggestedFee: candidate.suggestedFee,
    eventTitle: candidate.eventTitle,
    eventDate: candidate.eventDate,
    score: candidate.score,
    lane: candidate.lane,
    pnwSportsPriorityTier: candidatePnwTier(candidate),
    pinnedDay: candidate.pinnedDay ?? null,
    operatorPriority: Boolean(candidate.operatorPriority),
    operatorQueueOrder: candidate.operatorQueueOrder ?? null,
    day,
    scheduledAt,
    status: "queued",
    statusSince: null,
    sentAt: null,
    draftUrl: null,
    gmailDraftId: null,
    error: null,
    attempts: 0,
  };
}

function refreshQueued(slot: AutoSendSlot, candidate: AutoSendCandidate): AutoSendSlot {
  return {
    ...slot,
    organizationName: candidate.organizationName,
    contactName: candidate.contactName,
    contactEmail: candidate.contactEmail,
    subject: candidate.subject,
    body: candidate.body,
    suggestedFee: candidate.suggestedFee,
    eventTitle: candidate.eventTitle,
    eventDate: candidate.eventDate,
    score: candidate.score,
    lane: candidate.lane,
    pnwSportsPriorityTier: candidatePnwTier(candidate),
    pinnedDay: candidate.pinnedDay ?? slot.pinnedDay ?? null,
    operatorPriority: Boolean(candidate.operatorPriority ?? slot.operatorPriority),
    operatorQueueOrder: candidate.operatorQueueOrder ?? slot.operatorQueueOrder ?? null,
  };
}

function nextLane(used: Record<AutoSendLane, number>, pools: Record<AutoSendLane, AutoSendCandidate[]>): AutoSendLane | null {
  const order: AutoSendLane[] = ["large", "partnership", "sponsorship", "other"];
  let best: AutoSendLane | null = null;
  let bestRatio = Infinity;
  let bestOrder = Infinity;
  for (const lane of AUTO_SEND_LANES) {
    if (used[lane] >= LANE_DAILY_QUOTA[lane] || pools[lane].length === 0) continue;
    const ratio = used[lane] / LANE_DAILY_QUOTA[lane];
    const laneOrder = order.indexOf(lane);
    if (ratio < bestRatio || (ratio === bestRatio && laneOrder < bestOrder)) {
      best = lane;
      bestRatio = ratio;
      bestOrder = laneOrder;
    }
  }
  return best;
}

/**
 * Keep finished sends. Rebuild the unsent line so each day follows the lane quotas:
 * 16 conference, 9 partnership. Sponsorship, athletics, and other stay off.
 * A short lane is left short. Inside a lane, Q1–Q2 2027 is used before Q3, then the rolling window.
 */
export function mergeAutoSendSlots(
  existing: AutoSendSlot[],
  candidates: AutoSendCandidate[],
  now: Date
): AutoSendSlot[] {
  const today = pacificClock(now).ymd;
  const days = upcomingBusinessDays(now, AUTO_SEND_HORIZON_DAYS);
  const daySet = new Set(days);
  const historyFloor = addDaysYmd(today, -HISTORY_DAYS);
  const byItem = new Map(candidates.map((candidate) => [candidate.queueItemId, candidate]));

  const kept: AutoSendSlot[] = [];
  for (const slot of existing) {
    if (slot.status === "sent" || slot.status === "drafted" || slot.status === "failed" || slot.status === "skipped") {
      if (slot.day >= historyFloor) kept.push(slot);
      continue;
    }
    if (slot.status === "sending") {
      const since = Date.parse(slot.statusSince ?? slot.scheduledAt);
      if (Number.isFinite(since) && now.getTime() - since > STUCK_SENDING_MS) {
        const candidate = byItem.get(slot.queueItemId);
        if (candidate && daySet.has(slot.day)) {
          kept.push(refreshQueued({ ...slot, status: "queued", error: "Draft was interrupted and returned to the line." }, candidate));
        }
      } else if (daySet.has(slot.day)) {
        kept.push(slot);
      }
      continue;
    }
  }

  // Only completed / active sends & drafts hold an org off the board for automated discovery rows.
  // Operator-prioritized rows are keyed per contact/queueItemId and claim seats on their pinned day first.
  const usedItems = new Set(kept.map((slot) => slot.queueItemId));
  const usedOrgs = new Set(
    kept
      .filter((slot) => slot.status === "sent" || slot.status === "drafted" || slot.status === "sending")
      .map((slot) => slot.organizationId)
  );

  const operatorPinned = candidates
    .filter((candidate) => onDailyList(candidate) && candidate.operatorPriority && !usedItems.has(candidate.queueItemId))
    .sort((a, b) => {
      const aDay = a.pinnedDay ?? "";
      const bDay = b.pinnedDay ?? "";
      if (aDay !== bDay) return aDay.localeCompare(bDay);
      const aOrd = a.operatorQueueOrder ?? 9999;
      const bOrd = b.operatorQueueOrder ?? 9999;
      if (aOrd !== bOrd) return aOrd - bOrd;
      return compareCandidates(a, b, today);
    });

  const next = [...kept];
  const operatorPinnedByDay = new Map<string, AutoSendCandidate[]>();
  for (const candidate of operatorPinned) {
    const targetDay =
      (candidate.pinnedDay && daySet.has(candidate.pinnedDay)
        ? candidate.pinnedDay
        : candidate.pinnedDay
          ? days.find((d) => d >= candidate.pinnedDay!)
          : undefined) ?? days[0];
    if (!targetDay) continue;
    const bucket = operatorPinnedByDay.get(targetDay) ?? [];
    bucket.push(candidate);
    operatorPinnedByDay.set(targetDay, bucket);
  }

  for (const [day, dayCandidates] of Array.from(operatorPinnedByDay.entries())) {
    const onDay = next.filter(
      (slot) =>
        slot.day === day &&
        (slot.status === "queued" || slot.status === "sending" || slot.status === "sent" || slot.status === "drafted")
    );
    const seats = AUTO_SEND_DAILY_CAP - onDay.length;
    if (seats <= 0) continue;
    const slice = dayCandidates.slice(0, seats);
    const times = openSlotTimes(
      day,
      now,
      onDay.map((slot) => slot.scheduledAt),
      slice.length
    );
    slice.forEach((candidate, index) => {
      const scheduledAt = times[index];
      if (!scheduledAt) return;
      usedItems.add(candidate.queueItemId);
      usedOrgs.add(candidate.organizationId);
      next.push(slotFromCandidate(candidate, day, scheduledAt));
    });
  }

  const pool = candidates
    .filter(
      (candidate) =>
        onDailyList(candidate) &&
        !candidate.operatorPriority &&
        !usedItems.has(candidate.queueItemId) &&
        !usedOrgs.has(candidate.organizationId)
    )
    .sort((a, b) => compareCandidates(a, b, today));

  const seenOrgs = new Set(usedOrgs);
  const uniquePool: AutoSendCandidate[] = [];
  for (const candidate of pool) {
    if (seenOrgs.has(candidate.organizationId)) continue;
    seenOrgs.add(candidate.organizationId);
    uniquePool.push(candidate);
  }

  const pools: Record<AutoSendLane, AutoSendCandidate[]> = {
    large: [],
    sponsorship: [],
    partnership: [],
    other: [],
  };
  for (const candidate of uniquePool) pools[candidate.lane].push(candidate);

  for (const day of days) {
    const onDay = next.filter(
      (slot) =>
        slot.day === day &&
        (slot.status === "queued" || slot.status === "sending" || slot.status === "sent" || slot.status === "drafted")
    );
    let seats = AUTO_SEND_DAILY_CAP - onDay.length;
    if (seats <= 0) continue;
    const used: Record<AutoSendLane, number> = { large: 0, sponsorship: 0, partnership: 0, other: 0 };
    for (const slot of onDay) used[slot.lane] += 1;

    const picks: AutoSendCandidate[] = [];
    while (picks.length < seats) {
      const lane = nextLane(used, pools);
      const candidate = lane ? pools[lane].shift() : undefined;
      if (!lane || !candidate) break;
      used[lane] += 1;
      picks.push(candidate);
    }
    const times = openSlotTimes(
      day,
      now,
      onDay.map((slot) => slot.scheduledAt),
      picks.length
    );
    picks.forEach((candidate, index) => {
      const scheduledAt = times[index];
      if (!scheduledAt) return;
      next.push(slotFromCandidate(candidate, day, scheduledAt));
    });
  }

  return next.sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt) || a.organizationName.localeCompare(b.organizationName));
}
