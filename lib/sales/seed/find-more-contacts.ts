import { createContact, listContactsForOrganization } from "@/lib/sales/db/contacts";
import { assembleQueueItemDetailFromQueueItem } from "@/lib/sales/db/assemble";
import { getOrganization, updateOrganization } from "@/lib/sales/db/organizations";
import { getOpportunity, updateOpportunityStatus } from "@/lib/sales/db/opportunities";
import { createOrUpdateQueueItem, getQueueItem } from "@/lib/sales/db/queue";
import { isPlausibleEmail, looksLikePersonName, normalizeEmail } from "@/lib/sales/dedupe";
import { describeEmailDomainChoice, emailDomainsForOrganization } from "@/lib/sales/enrichment/email-domain";
import { getHunterAccountCredits } from "@/lib/sales/enrichment/hunter-account";
import { describeFindQuery, hunterPersonMatchesQuery, parseFindQuery } from "@/lib/sales/enrichment/find-query";
import { searchHunterDomain, type HunterDomainSearchPerson } from "@/lib/sales/enrichment/hunter-domain-search";
import { defaultPlaybooksFor } from "@/lib/sales/enrichment/role-playbooks";
import { buildFindRequest, runSmartFind, type SmartFindOutcome, type SmartPick } from "@/lib/sales/enrichment/smart-find";
import {
  describeFoundRole,
  describeSmartResult,
  rememberedHunterDomains,
} from "@/lib/sales/enrichment/smart-find-message";
import {
  hunterContactSlotsRemaining,
  hunterCreditBudgetRemaining,
  pickTopHunterPeople,
  withHunterCreditsSpent,
} from "@/lib/sales/enrichment/hunter-org-budget";
import { getEnrichmentConfigStatus } from "@/lib/sales/enrichment/config-status";
import { verifyEmailAddress } from "@/lib/sales/enrichment/verify-email";
import { isDoNotProspect } from "@/lib/sales/prospecting/do-not-prospect";
import { addPastedContactsForQueueItem } from "@/lib/sales/seed/add-pasted-contacts";
import { ensureContactDrafts } from "@/lib/sales/seed/enqueue-manual";
import { parseContactPaste } from "@/lib/sales/seed/parse-contact-paste";
import type { QueueItemDetail } from "@/lib/sales/types";

/**
 * Domain Search returns 1–10 emails per credit. Manual searches take a full page;
 * automated enrichment stays tighter via the per-org budget below.
 */
const MAX_RESULTS_PER_MANUAL_SEARCH = 10;
const MAX_RESULTS_PER_AUTOMATED_SEARCH = 3;

export type FindMoreContactsMode = "manual" | "automated";

export type FindMoreContactsInput = {
  itemId: string;
  /** Free text or pasted names. Optional in manual mode: empty means "best fit for this org". */
  query: string;
  /** Role goals the operator picked (see role-playbooks). Empty falls back to the org's defaults. */
  playbooks?: string[];
  /**
   * `manual` (default) — operator Find more / Search Hunter: no per-org contact or credit cap.
   * `automated` — pipeline / overnight: keep top-3 / ≤3 credits per org.
   */
  mode?: FindMoreContactsMode;
};

export type FindMoreContactsResult = {
  detail: QueueItemDetail | null;
  added: Array<{ id: string; fullName: string | null; email: string | null; roleTitle: string | null }>;
  skippedExisting: number;
  skippedInvalid: number;
  hunterReturned: number;
  matched: number;
  query: string;
  domain: string | null;
  /** Mailbox domains Hunter was asked about, in order (smart manual search only). */
  searchedDomains?: string[];
  /** What the search looked for, e.g. "Partnerships & sponsorship + Events & programming". */
  lookedFor?: string | null;
  /** When paste emails belong to another CRM org, UI should jump here. */
  targetQueueItemId?: string | null;
  targetOrganizationName?: string | null;
  switchedOrganization?: boolean;
  credits: {
    beforeUsed: number | null;
    afterUsed: number | null;
    delta: number | null;
    available: number | null;
  };
  hunter: { attempted: boolean; error: string | null };
  message: string;
};

function personFullName(person: HunterDomainSearchPerson): string | null {
  const first = (person.firstName ?? "").trim();
  const last = (person.lastName ?? "").trim();
  const full = `${first} ${last}`.trim();
  return looksLikePersonName(full) ? full : null;
}

function creditDelta(before: number | null, after: number | null): number | null {
  if (before == null || after == null) return null;
  return Math.max(0, after - before);
}

function creditPhrase(delta: number | null): string {
  if (delta == null) return "";
  if (delta === 0) return " Hunter used 0 credits.";
  if (delta === 1) return " Hunter used 1 credit.";
  return ` Hunter used ${delta} credits.`;
}

/**
 * Hunter Domain Search for this queue org, then insert matching people into
 * the same contacts grid (no screen change). Does not steal the selected contact.
 */
export async function findMoreContactsForQueueItem(input: FindMoreContactsInput): Promise<FindMoreContactsResult> {
  const query = (input.query ?? "").trim();
  const mode: FindMoreContactsMode = input.mode === "automated" ? "automated" : "manual";
  if (!query && mode === "automated") throw new Error("Say who to look for — e.g. events team, director of development.");

  const config = getEnrichmentConfigStatus();
  if (!config.ready) {
    throw new Error(config.message ?? "HUNTER_API_KEY is missing.");
  }

  const item = await getQueueItem(input.itemId);
  if (!item) throw new Error("Queue item not found.");
  // Enrichment is not a queue decision — allow Hunter search even after approve/reject/defer
  // so "Find more contacts" works from All orgs / stale clients / follow-ups.
  const wasDecided = item.status !== "pending";
  const opportunity = await getOpportunity(item.opportunityId);
  if (!opportunity) throw new Error("Opportunity not found.");
  const organization = await getOrganization(opportunity.organizationId);
  if (!organization) throw new Error("Organization not found.");
  if (isDoNotProspect(organization.importMetadata)) {
    throw new Error("This organization is marked do-not-prospect (hidden state/regional association).");
  }

  // Pasted "Name: email" lists — add those people and pull titles from Hunter on the
  // email domain (not a role keyword search against this org's domain).
  const pasted = parseContactPaste(query);
  if (pasted.length > 0) {
    const pastedResult = await addPastedContactsForQueueItem({
      organization,
      opportunity,
      item,
      pasted,
      query,
    });
    return {
      detail: pastedResult.detail,
      added: pastedResult.added,
      skippedExisting: pastedResult.skippedExisting,
      skippedInvalid: pastedResult.skippedInvalid,
      hunterReturned: pastedResult.hunterReturned,
      matched: pastedResult.matched,
      query: pastedResult.query,
      domain: pastedResult.domain,
      targetQueueItemId: pastedResult.targetQueueItemId,
      targetOrganizationName: pastedResult.targetOrganizationName,
      switchedOrganization: pastedResult.switchedOrganization,
      credits: pastedResult.credits,
      hunter: pastedResult.hunter,
      message: pastedResult.message,
    };
  }

  let plan = emailDomainsForOrganization({
    websiteUrl: organization.websiteUrl,
    domain: organization.domain,
    organizationName: organization.name,
  });
  let domain = plan.domains[0] ?? null;
  const emptyCredits = { beforeUsed: null, afterUsed: null, delta: null, available: null };
  if (!domain) {
    return {
      detail: await assembleQueueItemDetailFromQueueItem(item),
      added: [],
      skippedExisting: 0,
      skippedInvalid: 0,
      hunterReturned: 0,
      matched: 0,
      query,
      domain: null,
      credits: emptyCredits,
      hunter: { attempted: false, error: "Need a website/domain on this organization for Hunter." },
      message: "Need a website/domain on this organization for Hunter.",
    };
  }

  const parsed = parseFindQuery(query);
  if (
    mode === "automated" &&
    parsed.keywords.length === 0 &&
    parsed.jobTitles.length === 0 &&
    parsed.departments.length === 0
  ) {
    throw new Error("Say who to look for — e.g. events team, director of development.");
  }
  const existing = await listContactsForOrganization(organization.id);
  plan = emailDomainsForOrganization({
    websiteUrl: organization.websiteUrl,
    domain: organization.domain,
    organizationName: organization.name,
    contactEmails: existing.map((contact) => contact.email),
  });
  domain = plan.domains[0] ?? domain;
  const slotsLeft = hunterContactSlotsRemaining(existing);
  const creditBudget = hunterCreditBudgetRemaining(organization);

  // Per-org budget is for automated enrichment only — manual Search Hunter is uncapped.
  if (mode === "automated" && (slotsLeft <= 0 || creditBudget < 1)) {
    const detail = await assembleQueueItemDetailFromQueueItem(item);
    const reason =
      slotsLeft <= 0
        ? "Already have 3 Hunter contacts on this org — spend credits on new orgs instead."
        : "Already spent 3 Hunter credits on this org — spend the rest on new orgs instead.";
    return {
      detail,
      added: [],
      skippedExisting: 0,
      skippedInvalid: 0,
      hunterReturned: 0,
      matched: 0,
      query,
      domain,
      credits: emptyCredits,
      hunter: { attempted: false, error: null },
      message: reason,
    };
  }

  const before = await getHunterAccountCredits();
  const domainsAttempted: string[] = [];
  let domainUsed = domain;
  let search: Awaited<ReturnType<typeof searchHunterDomain>> | null = null;
  let smart: SmartFindOutcome | null = null;
  let smartLabel: string | null = null;
  let smartReturned = 0;
  let orgMeta: Record<string, unknown> | null = organization.importMetadata;

  if (mode === "manual") {
    // Smart manual find: role playbooks, org-aware defaults, related mailbox domains, ranked locally.
    const remembered = rememberedHunterDomains(organization.importMetadata);
    const request = buildFindRequest({
      query,
      playbookKeys: input.playbooks,
      defaults: defaultPlaybooksFor({
        importMetadata: organization.importMetadata,
        hints: [opportunity.title, opportunity.eventOrInitiativeName, opportunity.description].filter(Boolean).join(" "),
      }),
    });
    smartLabel = request.label;
    const searchDomains = Array.from(new Set([...remembered, ...plan.domains.slice(0, 2)]));
    smart = await runSmartFind({
      request,
      domains: searchDomains,
      orgName: organization.name,
      search: (args) =>
        searchHunterDomain({
          domain: args.domain,
          limit: args.limit,
          offset: args.offset,
          type: "personal",
          requiredFields: ["full_name"],
          jobTitles: args.jobTitles,
          departments: args.departments,
          seniority: args.seniority,
          decisionMaker: args.decisionMaker ?? null,
        }),
    });
    for (const attempt of smart.attempts) if (!domainsAttempted.includes(attempt.domain)) domainsAttempted.push(attempt.domain);
    domainUsed = smart.productiveDomains[0] ?? searchDomains[0] ?? domain;
    smartReturned = smart.attempts.reduce((sum, a) => sum + (a.accepted ? a.returned : 0), 0);
    search = {
      ok: !smart.error,
      people: smart.picks.map((pick) => pick.person),
      results: smartReturned,
      error: smart.error,
      httpStatus: null,
    };
    if (smart.productiveDomains.length > 0) {
      orgMeta = {
        ...(organization.importMetadata ?? {}),
        hunterDomains: Array.from(new Set([...smart.productiveDomains, ...remembered])).slice(0, 4),
      };
    }
  } else {
    const searchLimit = Math.min(MAX_RESULTS_PER_AUTOMATED_SEARCH, Math.max(1, slotsLeft));
    // Automated enrichment uses only the company mailbox so it does not spend the org cap
    // on the event page.
    const domainsToTry = plan.domains.slice(0, 1);

    const runSearch = (candidate: string, filtered: boolean) =>
      searchHunterDomain({
        domain: candidate,
        limit: searchLimit,
        type: "personal",
        requiredFields: ["full_name"],
        ...(filtered
          ? {
              jobTitles: parsed.jobTitles,
              departments: parsed.departments,
              seniority: parsed.seniority,
              decisionMaker: parsed.decisionMaker,
            }
          : {}),
      });

    for (const candidate of domainsToTry) {
      domainUsed = candidate;
      domainsAttempted.push(candidate);
      search = await runSearch(candidate, true);
      if (!search.ok || search.people.length > 0) break;

      const spentSoFar = creditDelta(before.creditsUsed, (await getHunterAccountCredits()).creditsUsed) ?? 0;
      const canAffordBroad = creditBudget - spentSoFar >= 1;
      const wantsBroad = parsed.jobTitles.length > 0 || parsed.departments.length > 0;
      if (!wantsBroad || !canAffordBroad) continue;
      const broad = await runSearch(candidate, false);
      if (broad.ok) {
        search = broad;
        if (broad.people.length > 0) break;
      } else {
        search = broad;
        break;
      }
    }
  }

  const after = await getHunterAccountCredits();
  const credits = {
    beforeUsed: before.creditsUsed,
    afterUsed: after.creditsUsed,
    delta: creditDelta(before.creditsUsed, after.creditsUsed),
    available: after.creditsAvailable,
  };

  if (!search || !search.ok) {
    if ((credits.delta ?? 0) > 0) {
      await updateOrganization(organization.id, {
        importMetadata: withHunterCreditsSpent(orgMeta, credits.delta ?? 0),
      });
    }
    return {
      detail: await assembleQueueItemDetailFromQueueItem(item),
      added: [],
      skippedExisting: 0,
      skippedInvalid: 0,
      hunterReturned: 0,
      matched: 0,
      query,
      domain: domainUsed,
      credits,
      hunter: { attempted: true, error: search?.error ?? "Hunter lookup failed." },
      message: `${search?.error ?? "Hunter lookup failed."} Searched ${describeEmailDomainChoice(plan, domainsAttempted.length > 0 ? domainsAttempted.join(" and ") : domainUsed)}.`,
    };
  }

  const matchesQuery = (p: HunterDomainSearchPerson) => {
    if (p.type && p.type !== "personal") return false;
    if (!isPlausibleEmail(p.email)) return false;
    if (!personFullName(p)) return false;
    return hunterPersonMatchesQuery(
      {
        firstName: p.firstName,
        lastName: p.lastName,
        position: p.position,
        department: p.department,
        seniority: p.seniority,
      },
      parsed
    );
  };

  // Smart manual results are already ranked and qualified by role; automated keeps keyword matching.
  const pickByEmail = new Map<string, SmartPick>((smart?.picks ?? []).map((pick) => [pick.person.email, pick]));
  const people = search.people;
  const matchedPeople = smart
    ? people.filter((p) => isPlausibleEmail(p.email) && Boolean(personFullName(p)))
    : people.filter(matchesQuery);

  const existingEmails = new Set(
    existing.map((c) => c.normalizedEmail ?? normalizeEmail(c.email)).filter((e): e is string => Boolean(e))
  );
  const existingNames = new Set(
    existing.map((c) => (c.fullName ?? "").trim().toLowerCase()).filter(Boolean)
  );

  // Rank by seniority. Automated mode only fills remaining per-org slots.
  const takeLimit = mode === "automated" ? Math.max(0, slotsLeft) : matchedPeople.length;
  const ranked = smart ? matchedPeople : pickTopHunterPeople(matchedPeople, takeLimit);

  const added: FindMoreContactsResult["added"] = [];
  let skippedExisting = 0;
  let skippedInvalid = 0;

  for (const person of ranked) {
    if (mode === "automated" && added.length >= slotsLeft) break;
    if (mode === "automated") {
      // Stop before another verify if we've already hit the per-org credit cap.
      const liveDelta = creditDelta(credits.beforeUsed, (await getHunterAccountCredits()).creditsUsed) ?? 0;
      if (creditBudget - liveDelta < 0.5 && added.length > 0) break;
    }

    const fullName = personFullName(person);
    if (!fullName) continue;
    const email = person.email;
    const nameKey = fullName.toLowerCase();

    if (existingEmails.has(email) || existingNames.has(nameKey)) {
      skippedExisting += 1;
      continue;
    }

    const verified = await verifyEmailAddress(email);
    // Only hard bounces are skipped — accept_all / risky still get added; Joel decides.
    if (verified.status === "invalid") {
      skippedInvalid += 1;
      continue;
    }

    const contact = await createContact({
      organizationId: organization.id,
      fullName,
      roleTitle: person.position,
      roleCategory: person.department,
      email,
      phone: person.phone,
      linkedinUrl: person.linkedin,
      source: "ai_discovered",
      emailVerificationStatus:
        verified.status === "unverified" ? "valid_format" : verified.status,
      importMetadata: {
        hunterQuery: query || smartLabel || "best fit",
        hunterDomainSearch: true,
        hunterConfidence: person.confidence,
        hunterDepartment: person.department,
        hunterSeniority: person.seniority,
        hunterVerifier: verified.hunterStatus,
        roleDescription: describeFoundRole(person, pickByEmail.get(email), query, smartLabel),
      },
    });

    existingEmails.add(email);
    existingNames.add(nameKey);
    added.push({
      id: contact.id,
      fullName: contact.fullName,
      email: contact.email,
      roleTitle: contact.roleTitle,
    });
  }

  const afterAll = await getHunterAccountCredits();
  credits.afterUsed = afterAll.creditsUsed;
  credits.delta = creditDelta(credits.beforeUsed, afterAll.creditsUsed);
  credits.available = afterAll.creditsAvailable;
  if ((credits.delta ?? 0) > 0) {
    await updateOrganization(organization.id, {
      importMetadata: withHunterCreditsSpent(orgMeta, credits.delta ?? 0),
    });
  }

  let reopened = false;
  if (added.length > 0) {
    const created = await ensureContactDrafts({
      organization,
      opportunityId: opportunity.id,
      pipelineRunId: null,
    });
    // Pending items keep the current selected contact. Decided items reopen into To send
    // pointed at a newly added open draft so the operator can email them.
    if (wasDecided) {
      const addedIds = new Set(added.map((c) => c.id));
      const openForAdded = created.drafts.find(
        (d) =>
          d.contactId != null &&
          addedIds.has(d.contactId) &&
          (d.status === "draft" || d.status === "qa_flagged")
      );
      const draft = openForAdded ?? created.primaryDraft;
      await createOrUpdateQueueItem({
        opportunityId: opportunity.id,
        outreachDraftId: draft.id,
        prospectScoreId: item.prospectScoreId,
        reopenDecided: true,
      });
      if (item.kind === "initial") {
        await updateOpportunityStatus(opportunity.id, "ready_for_review");
      }
      reopened = true;
    }
  }

  if (orgMeta !== organization.importMetadata && (credits.delta ?? 0) <= 0) {
    await updateOrganization(organization.id, { importMetadata: orgMeta });
  }

  const refreshed = await getQueueItem(item.id);
  const detail = refreshed ? await assembleQueueItemDetailFromQueueItem(refreshed) : await assembleQueueItemDetailFromQueueItem(item);
  const who = describeFindQuery(parsed);
  const creditBit = creditPhrase(credits.delta);
  const reopenBit = reopened ? " Reopened in To send." : "";
  const where = describeEmailDomainChoice(
    plan,
    domainsAttempted.length > 0 ? domainsAttempted.join(" and ") : domainUsed
  );

  let message: string;
  if (smart) {
    message = describeSmartResult({
      smart,
      label: smartLabel ?? "best fit",
      added,
      skippedExisting,
      skippedInvalid,
      domainsAttempted,
      orgName: organization.name,
      creditBit,
      reopenBit,
    });
  } else if (added.length === 0 && matchedPeople.length === 0) {
    message =
      people.length === 0
        ? `Hunter found nobody at ${where} for “${who}”.${creditBit}`
        : `Hunter returned ${people.length} people at ${where}, but none matched “${who}”.${creditBit}`;
  } else if (added.length === 0) {
    const bounceNote = skippedInvalid > 0 ? ` Skipped ${skippedInvalid} that would bounce.` : "";
    message =
      skippedExisting > 0
        ? `Hunter already has ${skippedExisting} matching contact${skippedExisting === 1 ? "" : "s"} on this org (searched ${where}) — nothing new to add.${bounceNote}${creditBit}`
        : `Hunter found matches at ${where} for “${who}” but none could be added.${bounceNote}${creditBit}`;
  } else {
    const names = added.map((c) => c.fullName).filter(Boolean).join(", ");
    const bounceNote = skippedInvalid > 0 ? ` Skipped ${skippedInvalid} that would bounce.` : "";
    message = `Added ${added.length} contact${added.length === 1 ? "" : "s"} from Hunter at ${where}: ${names}.${bounceNote}${creditBit}${reopenBit}`;
  }

  return {
    detail,
    added,
    skippedExisting,
    skippedInvalid,
    hunterReturned: smart ? smartReturned : people.length,
    matched: matchedPeople.length,
    query,
    domain: domainUsed,
    searchedDomains: domainsAttempted,
    lookedFor: smartLabel,
    credits,
    hunter: { attempted: true, error: search.error },
    message,
  };
}
