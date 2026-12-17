import assert from "node:assert/strict";
import { mergeAutoSendSlots } from "@/lib/sales/autosend/plan";
import { autoSendSkipReason, classifyAutoSendLane } from "@/lib/sales/autosend/policy";
import { normalizeAutoSendState } from "@/lib/sales/autosend/store";
import type { AutoSendCandidate, AutoSendSlot } from "@/lib/sales/autosend/types";
import { looksLikePersonName } from "@/lib/sales/dedupe";
import { sortQueueSidebarItems } from "@/lib/sales/queue/sidebar";
import {
  buildExpoContactDraft,
  expoOpportunityTitle,
  mergeExpoContactMetadata,
  mergeExpoOrganizationMetadata,
  nextSendBusinessDayYmd,
  SEATTLE_SPORTS_CAREER_EXPO_CONTACTS,
  SEATTLE_SPORTS_CAREER_EXPO_ORGS,
  SEATTLE_SPORTS_CAREER_EXPO_TAG,
} from "@/lib/sales/seed/seattle-sports-career-expo";
import type { QueueSidebarItem } from "@/lib/sales/types";

function mockSidebarItem(
  overrides: Partial<QueueSidebarItem> & { id: string; organizationName: string }
): QueueSidebarItem {
  return {
    queueItem: {
      id: overrides.id,
      opportunityId: `opp-${overrides.id}`,
      outreachDraftId: `draft-${overrides.id}`,
      prospectScoreId: `score-${overrides.id}`,
      kind: "initial",
      duplicateWarning: false,
      status: "pending",
      decisionNotes: null,
      decidedBy: null,
      decidedAt: null,
      deferredUntil: null,
      lastDigestedAt: null,
      createdAt: "2026-12-08T21:00:00.000Z",
    },
    organizationId: overrides.organizationId ?? `org-${overrides.id}`,
    organizationName: overrides.organizationName,
    opportunityId: `opp-${overrides.id}`,
    opportunityTitle: overrides.opportunityTitle ?? "Opportunity",
    totalScore: overrides.totalScore ?? 90,
    draftConfidence: 0.9,
    category: overrides.category ?? "sports",
    opportunityTypeKey: overrides.opportunityTypeKey ?? "fan_engagement_initiative",
    organizationTypeKey: overrides.organizationTypeKey ?? "sports_team",
    recentlyAddedAt: "2026-12-08T21:00:00.000Z",
    outreachKind: overrides.outreachKind ?? "none",
    nextFollowUpAt: overrides.nextFollowUpAt ?? null,
    gmailThreadId: null,
    followUpDue: false,
    relationshipStage: null,
    eventDateEstimate: null,
    revenueEngine: "partnership",
    flagshipOffer: "crowdsource_partnership",
    potentialAmount: 25_000,
    workstream: "partnership",
    businessCategory: "commissioned",
    productExperience: "fan_chant",
    dealType: "strategic_partnership",
    editionBloom: null,
    qualificationScore: 3,
    locationCity: "Seattle",
    locationRegion: "WA",
    pnwSportsPriorityTier: overrides.pnwSportsPriorityTier ?? 3,
    operatorQueuedForDate: overrides.operatorQueuedForDate ?? null,
    operatorQueueOrder: overrides.operatorQueueOrder ?? null,
  };
}

function main() {
  // 1. Complete roster & organization counts
  assert.equal(SEATTLE_SPORTS_CAREER_EXPO_ORGS.length, 19);
  assert.equal(SEATTLE_SPORTS_CAREER_EXPO_CONTACTS.length, 16);

  const orgByKey = new Map(SEATTLE_SPORTS_CAREER_EXPO_ORGS.map((o) => [o.key, o]));
  const seenEmails = new Set<string>();
  const seenLinkedIn = new Set<string>();
  const seenOrders = new Set<number>();

  for (const contact of SEATTLE_SPORTS_CAREER_EXPO_CONTACTS) {
    const org = orgByKey.get(contact.orgKey);
    assert.ok(org, `Missing org spec for ${contact.fullName}`);
    assert.ok(looksLikePersonName(contact.fullName), `Expected valid person name: ${contact.fullName}`);
    assert.match(contact.email, /^[^@\s]+@[^@\s]+\.[^@\s]+$/);
    assert.ok(!seenEmails.has(contact.email), `Duplicate email ${contact.email}`);
    seenEmails.add(contact.email);
    assert.ok(!seenLinkedIn.has(contact.linkedinUrl), `Duplicate LinkedIn ${contact.linkedinUrl}`);
    seenLinkedIn.add(contact.linkedinUrl);
    assert.ok(!seenOrders.has(contact.queueOrder), `Duplicate queueOrder ${contact.queueOrder}`);
    seenOrders.add(contact.queueOrder);

    const copy = buildExpoContactDraft(org, contact);
    assert.ok(copy.subject.length > 10);
    assert.ok(copy.body.includes(`Hi ${contact.firstName},`));
    assert.ok(copy.body.includes("Crowdsource Choir"));

    const skipReason = autoSendSkipReason(
      {
        organizationName: org.organizationName,
        eventTitle: expoOpportunityTitle(org, contact),
        organizationTypeKey: org.organizationTypeKey,
        opportunityTypeKey: "fan_engagement_initiative",
        salesInitiative: org.salesInitiative,
        suggestedFee: org.potentialAmount,
        potentialAmount: org.potentialAmount,
        dealType: org.dealType,
        doNotProspect: false,
        existingClient: false,
        alreadyContacted: false,
        duplicateWarning: false,
        eventDate: null,
        totalScore: 96,
        audienceScore: 9,
        budgetScore: 9,
        email: contact.email,
        emailVerificationStatus: contact.emailVerificationStatus,
        personName: looksLikePersonName(contact.fullName),
        draftOpen: true,
        blockedEmail: false,
        queueKind: "initial",
        queueStatus: "pending",
      },
      "2026-12-08"
    );
    assert.equal(skipReason, "athletics", `Expected ${contact.fullName} to stay off the daily list, got ${skipReason}`);
  }

  assert.deepEqual(
    Array.from(seenOrders).sort((a, b) => a - b),
    Array.from({ length: 16 }, (_, idx) => idx + 1)
  );

  // 2. Tag merging preserves existing metadata & searchHaystack
  const mergedOrgMeta = mergeExpoOrganizationMetadata(
    {
      salesInitiative: "pnw_sports_teams",
      tags: ["Existing Tag"],
      operatorNotes: "Existing operator note.",
      pnwSportsPartnerSeededV1: true,
    },
    orgByKey.get("seattle_kraken")!,
    "2026-12-08T21:10:00.000Z"
  );
  assert.equal(mergedOrgMeta.pnwSportsPartnerSeededV1, true);
  assert.equal(mergedOrgMeta.salesInitiative, "pnw_sports_teams");
  assert.deepEqual(mergedOrgMeta.tags, ["Existing Tag", SEATTLE_SPORTS_CAREER_EXPO_TAG]);
  assert.match(String(mergedOrgMeta.searchHaystack), /Seattle Sports & Entertainment Career Expo/i);

  const mergedContactMeta = mergeExpoContactMetadata(
    { tags: ["VIP"] },
    SEATTLE_SPORTS_CAREER_EXPO_CONTACTS[0],
    "2026-12-08T21:10:00.000Z"
  );
  assert.deepEqual(mergedContactMeta.tags, ["VIP", SEATTLE_SPORTS_CAREER_EXPO_TAG]);

  // 3. Next business day calculation in Pacific time
  // Tuesday Dec 8, 2026 1:04 PM PST -> Wednesday Dec 9, 2026
  assert.equal(nextSendBusinessDayYmd(new Date("2026-12-08T21:04:00.000Z")), "2026-12-09");
  // Friday Dec 11, 2026 2:00 PM PST -> Monday Dec 14, 2026
  assert.equal(nextSendBusinessDayYmd(new Date("2026-12-11T22:00:00.000Z")), "2026-12-14");

  // 4. Athletics stay off the daily list, including pinned Career Expo contacts.
  // A conference still takes a seat. An earlier drafted Kraken note stays in history.
  const tuesdayEvening = new Date("2026-12-08T21:30:00.000Z"); // 1:30 PM PST Tue Dec 8
  const existingPriorDraft: AutoSendSlot = {
    queueItemId: "prior-kraken-draft",
    opportunityId: "opp-prior-kraken",
    organizationId: "org-seattle_kraken",
    organizationName: "Seattle Kraken",
    contactName: "Prior Kraken Contact",
    contactEmail: "prior@seattlekraken.com",
    subject: "Earlier draft",
    body: "Hi Prior,",
    suggestedFee: 50_000,
    eventTitle: "Seattle Kraken — Fan Chant",
    eventDate: "",
    score: 94,
    lane: "partnership",
    pnwSportsPriorityTier: 3,
    day: "2026-12-07",
    scheduledAt: "2026-12-07T17:00:00.000Z",
    status: "drafted",
    statusSince: "2026-12-07T17:00:00.000Z",
    sentAt: "2026-12-07T17:00:00.000Z",
    draftUrl: "https://mail.google.com/mail/u/0/#drafts?compose=abc",
    gmailDraftId: "r-123",
    error: null,
    attempts: 0,
  };

  const expoCandidates: AutoSendCandidate[] = SEATTLE_SPORTS_CAREER_EXPO_CONTACTS.map((c) => {
    const org = orgByKey.get(c.orgKey)!;
    const copy = buildExpoContactDraft(org, c);
    return {
      queueItemId: `q-expo-${c.queueOrder}`,
      opportunityId: `opp-expo-${c.queueOrder}`,
      organizationId: `org-${c.orgKey}`,
      organizationName: org.organizationName,
      contactName: c.fullName,
      contactEmail: c.email,
      subject: copy.subject,
      body: copy.body,
      suggestedFee: org.potentialAmount,
      eventTitle: expoOpportunityTitle(org, c),
      eventDate: "",
      score: 96,
      lane: classifyAutoSendLane({
        organizationName: org.organizationName,
        eventTitle: expoOpportunityTitle(org, c),
        organizationTypeKey: org.organizationTypeKey,
        opportunityTypeKey: "fan_engagement_initiative",
        salesInitiative: org.salesInitiative,
        suggestedFee: org.potentialAmount,
        potentialAmount: org.potentialAmount,
        dealType: org.dealType,
      }),
      pnwSportsPriorityTier: 3,
      pinnedDay: "2026-12-09",
      operatorPriority: true,
      operatorQueueOrder: c.queueOrder,
    };
  });

  const backgroundCandidate: AutoSendCandidate = {
    queueItemId: "q-bg-1",
    opportunityId: "opp-bg-1",
    organizationId: "org-bg-1",
    organizationName: "Acme Annual Summit",
    contactName: "Dana Summit",
    contactEmail: "dana@acmesummit.com",
    subject: "Opening moment",
    body: "Hi Dana,",
    suggestedFee: 25_000,
    eventTitle: "Acme Annual Summit 2027",
    eventDate: "2027-04-15",
    score: 92,
    lane: "large",
    pnwSportsPriorityTier: 0,
  };

  const dailyListExpo = expoCandidates.filter((candidate) => {
    const contact = SEATTLE_SPORTS_CAREER_EXPO_CONTACTS.find((row) => `q-expo-${row.queueOrder}` === candidate.queueItemId);
    const org = contact ? orgByKey.get(contact.orgKey) : undefined;
    return (
      autoSendSkipReason(
        {
          organizationName: candidate.organizationName,
          eventTitle: candidate.eventTitle,
          organizationTypeKey: org?.organizationTypeKey ?? null,
          opportunityTypeKey: "fan_engagement_initiative",
          salesInitiative: org?.salesInitiative ?? null,
          suggestedFee: candidate.suggestedFee,
          potentialAmount: org?.potentialAmount ?? null,
          dealType: org?.dealType ?? null,
          doNotProspect: false,
          existingClient: false,
          alreadyContacted: false,
          duplicateWarning: false,
          eventDate: null,
          totalScore: candidate.score,
          audienceScore: 9,
          budgetScore: 9,
          email: candidate.contactEmail,
          emailVerificationStatus: "verified_deliverable",
          personName: true,
          draftOpen: true,
          blockedEmail: false,
          queueKind: "initial",
          queueStatus: "pending",
        },
        "2026-12-08"
      ) === null
    );
  });
  assert.equal(dailyListExpo.length, 0);

  const mergedSlots = mergeAutoSendSlots(
    [existingPriorDraft],
    [backgroundCandidate, ...dailyListExpo],
    tuesdayEvening
  );

  const queued = mergedSlots.filter((s) => s.status === "queued");
  assert.equal(queued.filter((s) => s.operatorPriority).length, 0);
  assert.equal(queued.some((s) => s.queueItemId === "q-bg-1"), true);
  assert.equal(
    mergedSlots.some((s) => s.organizationName === "Seattle Kraken" && s.status === "queued"),
    false
  );
  assert.equal(
    mergedSlots.some((s) => s.queueItemId === "prior-kraken-draft" && s.status === "drafted"),
    true
  );

  // Storage round-trip preserves pinnedDay, operatorPriority, operatorQueueOrder
  const summit = queued.find((s) => s.queueItemId === "q-bg-1");
  assert.ok(summit);
  const normalized = normalizeAutoSendState({
    enabled: true,
    updatedAt: tuesdayEvening.toISOString(),
    slots: [{ ...summit, pinnedDay: "2026-12-09", operatorPriority: true, operatorQueueOrder: 1 }],
    reports: [],
    ready: null,
  });
  const roundTrip = normalized.slots.filter((s) => s.operatorPriority);
  assert.equal(roundTrip.length, 1);
  assert.equal(roundTrip[0].pinnedDay, "2026-12-09");
  assert.equal(roundTrip[0].operatorQueueOrder, 1);

  // 5. Approval Queue sidebar puts the 16 Career Expo people ahead of other uncontacted rows
  const sidebarItems = sortQueueSidebarItems([
    mockSidebarItem({
      id: "other-sports",
      organizationName: "Seattle Mariners",
      totalScore: 99,
      pnwSportsPriorityTier: 3,
    }),
    mockSidebarItem({
      id: "expo-2",
      organizationName: "RAJ Sports",
      totalScore: 96,
      operatorQueuedForDate: "2026-12-09",
      operatorQueueOrder: 2,
    }),
    mockSidebarItem({
      id: "expo-1",
      organizationName: "University of Washington Athletics",
      totalScore: 96,
      operatorQueuedForDate: "2026-12-09",
      operatorQueueOrder: 1,
    }),
  ], "2026-12-09");
  assert.deepEqual(
    sidebarItems.map((i) => i.queueItem.id),
    ["expo-1", "expo-2", "other-sports"]
  );

  console.log("seattle-sports-career-expo.test.ts: all assertions passed");
}

main();
