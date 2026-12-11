import assert from "node:assert/strict";
import {
  isAnthemConferenceWork,
  isHiddenFromWorkingQueue,
  matchesWorkingQueue,
  queueWorkBand,
} from "./priority";
import { sortQueueSidebarItems } from "./sidebar";
import type { QueueSidebarItem } from "@/lib/sales/types";

const TODAY = "2026-12-11";

function row(
  partial: Partial<QueueSidebarItem> & { id: string; organizationName: string }
): QueueSidebarItem {
  return {
    queueItem: {
      id: partial.id,
      opportunityId: `opp-${partial.id}`,
      outreachDraftId: partial.needsContact ? null : `draft-${partial.id}`,
      prospectScoreId: null,
      kind: "initial",
      duplicateWarning: false,
      status: "pending",
      decisionNotes: null,
      decidedBy: null,
      decidedAt: null,
      deferredUntil: null,
      lastDigestedAt: null,
      createdAt: "2026-12-01T00:00:00.000Z",
    },
    organizationId: `org-${partial.id}`,
    organizationName: partial.organizationName,
    opportunityId: `opp-${partial.id}`,
    opportunityTitle: partial.opportunityTitle ?? partial.organizationName,
    totalScore: partial.totalScore ?? 70,
    draftConfidence: null,
    category: partial.category ?? "conferences",
    opportunityTypeKey: partial.opportunityTypeKey ?? "annual_conference",
    organizationTypeKey: partial.organizationTypeKey ?? "conference",
    recentlyAddedAt: null,
    outreachKind: partial.outreachKind ?? "none",
    nextFollowUpAt: partial.nextFollowUpAt ?? null,
    gmailThreadId: null,
    followUpDue: false,
    relationshipStage: partial.relationshipStage ?? null,
    parked: partial.parked,
    eventDateEstimate: partial.eventDateEstimate ?? null,
    revenueEngine: "premium",
    flagshipOffer: "anthem_experience",
    potentialAmount: partial.potentialAmount ?? null,
    suggestedFee: partial.suggestedFee ?? null,
    workstream: "premium",
    businessCategory: "commissioned",
    productExperience: partial.productExperience ?? "anthem",
    dealType: "client_booking",
    editionBloom: null,
    qualificationScore: 1,
    salesInitiative: partial.salesInitiative ?? "conferences_associations",
    needsContact: partial.needsContact,
    pnwSportsPriorityTier: partial.pnwSportsPriorityTier,
    operatorQueuedForDate: partial.operatorQueuedForDate,
    operatorQueueOrder: partial.operatorQueueOrder,
  };
}

function main() {
  assert.equal(
    isAnthemConferenceWork({
      organizationName: "Figma",
      opportunityTitle: "Config 2027",
      category: "tech",
      productExperience: "anthem",
    }),
    true
  );
  assert.equal(
    isAnthemConferenceWork({
      organizationName: "Seattle Sounders FC",
      opportunityTitle: "Fan Chant",
      category: "sports",
      productExperience: "fan_chant",
      organizationTypeKey: "sports_team",
    }),
    false
  );
  assert.equal(
    isAnthemConferenceWork({
      organizationName: "Mystery Org",
      opportunityTitle: "Opportunity",
      category: "conferences",
      productExperience: "anthem",
    }),
    false,
    "category fallback alone is not a conference"
  );
  assert.equal(queueWorkBand({ productExperience: "anthem", category: "fundraisers", opportunityTitle: "Gala" }), 300);
  assert.equal(queueWorkBand({ productExperience: "rave_choir", category: "arts" }), 100);

  assert.equal(
    isHiddenFromWorkingQueue({ parked: true, nextFollowUpAt: "2027-03-01T17:00:00.000Z" }, TODAY),
    true
  );
  assert.equal(
    isHiddenFromWorkingQueue({ nextFollowUpAt: "2027-06-01T17:00:00.000Z", relationshipStage: "interest" }, TODAY),
    true,
    "a future reminder leaves the working list even when the parked flag did not stick"
  );
  assert.equal(
    isHiddenFromWorkingQueue({ parked: true, nextFollowUpAt: "2026-12-11T17:00:00.000Z" }, TODAY),
    false
  );
  assert.equal(isHiddenFromWorkingQueue({ parked: true, nextFollowUpAt: null }, TODAY), true);
  assert.equal(
    matchesWorkingQueue({ parked: true, relationshipStage: "parked", nextFollowUpAt: "2027-01-15T17:00:00.000Z" }, "all", TODAY),
    false
  );
  assert.equal(
    matchesWorkingQueue({ parked: true, relationshipStage: "parked", nextFollowUpAt: "2027-01-15T17:00:00.000Z" }, "parked", TODAY),
    true
  );

  const sorted = sortQueueSidebarItems(
    [
      row({
        id: "sports",
        organizationName: "Seattle Sounders FC",
        opportunityTitle: "Fan Chant — Seattle Sounders FC",
        category: "sports",
        productExperience: "fan_chant",
        organizationTypeKey: "sports_team",
        opportunityTypeKey: "fan_engagement_initiative",
        salesInitiative: "sports_fan_culture",
        totalScore: 99,
        potentialAmount: 40_000,
        pnwSportsPriorityTier: 3,
      }),
      row({
        id: "parked-sports",
        organizationName: "Seattle Kraken",
        opportunityTitle: "Fan Chant — Seattle Kraken",
        category: "sports",
        productExperience: "fan_chant",
        organizationTypeKey: "sports_team",
        opportunityTypeKey: "fan_engagement_initiative",
        salesInitiative: "sports_fan_culture",
        parked: true,
        relationshipStage: "parked",
        nextFollowUpAt: "2027-02-01T17:00:00.000Z",
        pnwSportsPriorityTier: 3,
        totalScore: 98,
      }),
      row({
        id: "needs-email",
        organizationName: "SHRM",
        opportunityTitle: "SHRM Annual Conference 2027",
        needsContact: true,
        suggestedFee: 25_000,
        totalScore: 60,
        eventDateEstimate: "2027-06-01",
      }),
      row({
        id: "ready",
        organizationName: "NAFSA",
        opportunityTitle: "NAFSA 2027 Annual Conference",
        potentialAmount: 20_000,
        totalScore: 90,
        eventDateEstimate: "2027-05-01",
      }),
      row({
        id: "gala",
        organizationName: "City Gala",
        opportunityTitle: "2027 Gala",
        category: "fundraisers",
        opportunityTypeKey: "fundraising_gala",
        organizationTypeKey: "nonprofit",
        salesInitiative: "fundraising_galas",
        potentialAmount: 50_000,
        totalScore: 95,
      }),
    ],
    TODAY
  );

  assert.deepEqual(
    sorted.map((item) => item.queueItem.id),
    ["needs-email", "ready", "gala", "sports", "parked-sports"],
    "Anthem conferences lead by value, including ones with no email; Fan Chant follows"
  );

  const visible = sorted.filter((item) => matchesWorkingQueue(item, "all", TODAY));
  assert.deepEqual(
    visible.map((item) => item.queueItem.id),
    ["needs-email", "ready", "gala", "sports"]
  );

  console.log("queue priority tests passed");
}

main();
