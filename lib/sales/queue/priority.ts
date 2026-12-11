/**
 * Working-list order for the sales queue.
 *
 * Anthem conferences are the cash engine, so they lead — including rows that
 * still need an email. Fan Chant (sports) follows. Rave Choir and other owned
 * or sponsor work come after that. A future follow-up, including a parked
 * reminder, leaves this list until that date.
 */

import { classifyProductExperience, type ProductExperienceKey } from "@/lib/sales/business-model";
import { ymdInSalesZone } from "@/lib/sales/follow-up/calendar";
import type { QueueFunnelFilter } from "@/lib/sales/queue/funnel";

const CONFERENCE_TEXT = /\b(conferences?|summits?|conventions?|congress(?:es)?|symposiums?|annual meetings?)\b/i;

export type QueueWorkInput = {
  organizationName?: string | null;
  opportunityTitle?: string | null;
  category?: string | null;
  opportunityTypeKey?: string | null;
  organizationTypeKey?: string | null;
  salesInitiative?: string | null;
  productExperience?: string | null;
  flagshipOffer?: string | null;
  revenueEngine?: string | null;
  workstream?: string | null;
  potentialAmount?: number | null;
  suggestedFee?: number | null;
  totalScore?: number | null;
  draftConfidence?: number | null;
  eventDateEstimate?: string | null;
  nextFollowUpAt?: string | null;
  parked?: boolean;
  relationshipStage?: string | null;
  pnwSportsPriorityTier?: number | null;
  operatorQueuedForDate?: string | null;
  operatorQueueOrder?: number | null;
};

export function salesTodayYmd(now: Date = new Date()): string {
  return ymdInSalesZone(now.toISOString());
}

export function isAnthemConferenceWork(input: QueueWorkInput): boolean {
  const product = resolveProduct(input);
  if (product !== "anthem") return false;

  const opp = (input.opportunityTypeKey ?? "").toLowerCase();
  const org = (input.organizationTypeKey ?? "").toLowerCase();
  const initiative = input.salesInitiative ?? "";
  if (opp === "annual_conference" || opp === "association_convention") return true;
  if (org === "conference" || org === "association") return true;
  if (initiative === "conferences_associations" || initiative === "tech_conferences") return true;
  if (input.category === "tech") return true;
  const text = `${input.organizationName ?? ""} ${input.opportunityTitle ?? ""}`;
  return CONFERENCE_TEXT.test(text);
}

/** 400 Anthem conferences, 300 other Anthem, 200 Fan Chant, 100 everything else. */
export function queueWorkBand(input: QueueWorkInput): number {
  if (isAnthemConferenceWork(input)) return 400;
  const product = resolveProduct(input);
  if (product === "anthem") return 300;
  if (product === "fan_chant" || input.category === "sports") return 200;
  return 100;
}

/**
 * Future reminders are not today's work. Parked deals with no date stay hidden
 * until someone returns them. A reminder dated today (or earlier) comes back.
 */
export function isHiddenFromWorkingQueue(
  item: { parked?: boolean; relationshipStage?: string | null; nextFollowUpAt?: string | null },
  todayYmd: string
): boolean {
  const parked = Boolean(item.parked) || item.relationshipStage === "parked";
  const ymd = ymdInSalesZone(item.nextFollowUpAt ?? null);
  if (parked) return !ymd || ymd > todayYmd;
  return Boolean(ymd) && ymd > todayYmd;
}

export function matchesWorkingQueue(
  item: { parked?: boolean; relationshipStage?: string | null; nextFollowUpAt?: string | null },
  funnel: QueueFunnelFilter,
  todayYmd: string
): boolean {
  const parked = Boolean(item.parked) || item.relationshipStage === "parked";
  if (funnel === "parked") return parked;
  if (isHiddenFromWorkingQueue(item, todayYmd)) return false;
  if (funnel === "all") return true;
  if (parked) return false;
  return item.relationshipStage === funnel;
}

export function commercialValue(input: QueueWorkInput): number {
  if (input.potentialAmount != null && input.potentialAmount > 0) return input.potentialAmount;
  if (input.suggestedFee != null && input.suggestedFee > 0) return input.suggestedFee;
  return 0;
}

export function compareQueueWork(a: QueueWorkInput, b: QueueWorkInput, todayYmd: string): number {
  const band = queueWorkBand(b) - queueWorkBand(a);
  if (band !== 0) return band;

  const pin = pinRank(a, todayYmd) - pinRank(b, todayYmd);
  if (pin !== 0) return pin;

  const value = commercialValue(b) - commercialValue(a);
  if (value !== 0) return value;

  if (queueWorkBand(a) === 200) {
    const sports = (b.pnwSportsPriorityTier ?? 0) - (a.pnwSportsPriorityTier ?? 0);
    if (sports !== 0) return sports;
  }

  const score = rankScore(b) - rankScore(a);
  if (score !== 0) return score;

  const aDate = a.eventDateEstimate?.slice(0, 10) || "9999-12-31";
  const bDate = b.eventDateEstimate?.slice(0, 10) || "9999-12-31";
  if (aDate !== bDate) return aDate.localeCompare(bDate);

  return (a.organizationName ?? "").localeCompare(b.organizationName ?? "");
}

function resolveProduct(input: QueueWorkInput): ProductExperienceKey {
  return classifyProductExperience({
    productExperience: input.productExperience,
    flagshipOffer: input.flagshipOffer,
    revenueEngine: input.revenueEngine,
    salesInitiative: input.salesInitiative,
    category: input.category,
    organizationTypeKey: input.organizationTypeKey,
    workstream: input.workstream,
    opportunityTitle: input.opportunityTitle,
  });
}

function rankScore(input: QueueWorkInput): number {
  if (input.totalScore != null) return input.totalScore;
  if (input.draftConfidence != null) return input.draftConfidence * 100;
  return -1;
}

/** Lower sorts first. Unpinned and past pins sort after today's explicit send order. */
function pinRank(input: QueueWorkInput, todayYmd: string): number {
  const date = input.operatorQueuedForDate ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < todayYmd) return 10_000;
  return input.operatorQueueOrder ?? 9_999;
}
