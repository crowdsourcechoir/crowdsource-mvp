import { FILLER, type HunterDepartment, type HunterSeniority } from "./find-query";
import { hunterPersonRank } from "./hunter-org-budget";
import type { HunterDomainSearchPerson, HunterDomainSearchResult } from "./hunter-domain-search";
import {
  PLAYBOOK_KEYS,
  ROLE_PLAYBOOKS,
  isPlaybookKey,
  type PlaybookKey,
  type RolePlaybook,
} from "./role-playbooks";

/**
 * Smart find: turn "who" (a role goal, free text, or nothing) into a ranked set of people.
 * Pure and dependency-injected so it can be tested without Hunter or the database.
 */

export type FindRequest = {
  playbooks: RolePlaybook[];
  /** Literal words from the operator's text that no playbook explained. */
  extraTerms: string[];
  /** Human label, e.g. "Partnerships & sponsorship + Events & programming". */
  label: string;
  /** True when the operator picked nothing and the org's defaults were used. */
  usedDefaults: boolean;
  jobTitles: string[];
  departments: HunterDepartment[];
  seniority: HunterSeniority[];
};

/** Title words that describe level, not function. Scored lightly and never sent as Hunter titles. */
const GENERIC_TITLE_WORDS = new Set([
  "director",
  "directors",
  "manager",
  "managers",
  "head",
  "vp",
  "vice",
  "chief",
  "lead",
  "senior",
  "junior",
  "coordinator",
  "assistant",
  "associate",
  "officer",
  "specialist",
  "department",
  "dept",
  "role",
  "roles",
  "contact",
  "contacts",
  "right",
  "best",
  "good",
  "relevant",
  "decision",
  "makers",
  "maker",
]);

const MAX_JOB_TITLES = 14;

function tokenize(raw: string): string[] {
  return raw
    .toLowerCase()
    .replace(/\bbusiness development\b/g, "bizdev")
    .replace(/[^a-z0-9+]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** Optimal string alignment distance, so a swapped pair like "evetn" counts as one edit. */
export function editDistance(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d: number[][] = Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
  for (let i = 0; i < rows; i++) d[i]![0] = i;
  for (let j = 0; j < cols; j++) d[0]![j] = j;
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, d[i - 2]![j - 2]! + 1);
      }
      d[i]![j] = best;
    }
  }
  return d[a.length]![b.length]!;
}

let aliasIndex: Map<string, PlaybookKey> | null = null;
function aliasMap(): Map<string, PlaybookKey> {
  if (aliasIndex) return aliasIndex;
  const map = new Map<string, PlaybookKey>();
  for (const key of PLAYBOOK_KEYS) {
    for (const alias of ROLE_PLAYBOOKS[key].aliases) {
      if (!map.has(alias)) map.set(alias, key);
    }
  }
  // "bizdev" is what "business development" is rewritten to before lookup.
  map.set("bizdev", "partnerships");
  aliasIndex = map;
  return map;
}

function playbookForToken(token: string): PlaybookKey | null {
  const aliases = aliasMap();
  const exact = aliases.get(token);
  if (exact) return exact;
  if (token.length < 4) return null;
  const maxEdits = token.length >= 8 ? 2 : 1;
  let best: { key: PlaybookKey; dist: number } | null = null;
  for (const [alias, key] of Array.from(aliases.entries())) {
    if (alias.length < 4 || Math.abs(alias.length - token.length) > maxEdits) continue;
    const dist = editDistance(token, alias);
    if (dist <= maxEdits && (!best || dist < best.dist)) best = { key, dist };
  }
  return best?.key ?? null;
}

function uniq<T>(values: T[]): T[] {
  return Array.from(new Set(values));
}

/**
 * Build the search from three inputs, in this order of trust: playbooks the operator picked,
 * roles named in their text (typos and synonyms understood), then the org's defaults.
 */
export function buildFindRequest(input: {
  query?: string | null;
  playbookKeys?: Array<string | null | undefined> | null;
  defaults: PlaybookKey[];
}): FindRequest {
  const picked = (input.playbookKeys ?? []).filter(isPlaybookKey);
  const fromText: PlaybookKey[] = [];
  const extraTerms: string[] = [];

  for (const token of tokenize(input.query ?? "")) {
    if (FILLER.has(token) || token.length < 2) continue;
    const key = playbookForToken(token);
    if (key) {
      fromText.push(key);
      continue;
    }
    if (/^\d+$/.test(token)) continue;
    extraTerms.push(token);
  }

  let keys = uniq<PlaybookKey>([...picked, ...fromText]);
  const usedDefaults = keys.length === 0 && extraTerms.every((t) => GENERIC_TITLE_WORDS.has(t));
  if (keys.length === 0) keys = input.defaults.slice(0, 3);

  const playbooks = keys.map((key) => ROLE_PLAYBOOKS[key]);
  const hunterExtra = extraTerms.filter((t) => !GENERIC_TITLE_WORDS.has(t));
  const jobTitles = uniq([...hunterExtra, ...playbooks.flatMap((p) => p.jobTitles)]).slice(0, MAX_JOB_TITLES);
  const departments = uniq(playbooks.flatMap((p) => p.departments));
  const seniority = uniq<HunterSeniority>(playbooks.flatMap((p) => p.seniority));
  const label = [...playbooks.map((p) => p.label), ...(hunterExtra.length ? [`"${hunterExtra.join(" ")}"`] : [])].join(" + ");

  return { playbooks, extraTerms, label, usedDefaults, jobTitles, departments, seniority };
}

export type ScoredPerson = {
  score: number;
  /** A title keyword matched, as opposed to being a senior person in a related department. */
  direct: boolean;
  reasons: string[];
};

const PLAYBOOK_FACTOR = [1, 0.8, 0.6, 0.5, 0.4, 0.4, 0.4, 0.4];

function wordRegex(term: string): RegExp {
  return new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i");
}

export function scoreHunterPerson(person: HunterDomainSearchPerson, request: FindRequest): ScoredPerson {
  const position = (person.position ?? "").toLowerCase();
  const reasons: string[] = [];
  let keywordScore = 0;

  request.playbooks.forEach((playbook, index) => {
    const weights = playbook.keywords
      .filter((kw) => new RegExp(`\\b(?:${kw.pattern})`, "i").test(position))
      .map((kw) => kw.weight)
      .sort((a, b) => b - a);
    if (weights.length === 0) return;
    const playbookScore = weights[0]! + 0.25 * weights.slice(1).reduce((sum, w) => sum + w, 0);
    keywordScore += playbookScore * (PLAYBOOK_FACTOR[index] ?? 0.4);
    reasons.push(playbook.label);
  });

  for (const term of request.extraTerms) {
    if (!position) break;
    if (GENERIC_TITLE_WORDS.has(term)) {
      if (wordRegex(term).test(position)) keywordScore += 1.5;
      continue;
    }
    if (wordRegex(term).test(position)) {
      keywordScore += 12;
      reasons.push(`"${term}"`);
    }
  }

  const direct = keywordScore > 0;
  const seniorityBonus = Math.min(12, hunterPersonRank(person) / 10);
  let score = keywordScore + seniorityBonus;
  if (/\b(intern|assistant|coordinator|associate)\b/.test(position)) score -= 4;

  if (!direct) {
    const inDept = request.departments.includes((person.department ?? "") as HunterDepartment);
    const senior = person.seniority === "executive" || person.seniority === "senior";
    if (inDept && senior) {
      return { score: seniorityBonus + 1, direct: false, reasons: [`senior in ${person.department}`] };
    }
    return { score: 0, direct: false, reasons: [] };
  }
  return { score, direct, reasons: uniq(reasons) };
}

export type SmartPick = {
  person: HunterDomainSearchPerson;
  domain: string;
  score: number;
  direct: boolean;
  reasons: string[];
  tier: "titles" | "related" | "leadership";
};

export type SmartSearchArgs = {
  domain: string;
  jobTitles?: string[];
  departments?: HunterDepartment[];
  seniority?: HunterSeniority[];
  decisionMaker?: boolean;
  limit: number;
  offset?: number;
};

export type SmartSearchFn = (args: SmartSearchArgs) => Promise<HunterDomainSearchResult>;

export type SmartFindOutcome = {
  picks: SmartPick[];
  attempts: Array<{
    domain: string;
    tier: SmartPick["tier"];
    returned: number;
    organization: string | null;
    accepted: boolean;
    error: string | null;
  }>;
  /** Domains that actually produced people (the ones worth remembering). */
  productiveDomains: string[];
  paidSearches: number;
  stoppedBecause: "enough" | "exhausted" | "budget" | "error";
  error: string | null;
};

const VARIANT_SUFFIXES = ["inc", "hq", "group", "corp", "co", "global"];

/** Other mailbox domains a company commonly uses (fanatics.com -> fanaticsinc.com). */
export function domainVariants(domain: string, exclude: string[] = []): string[] {
  const parts = domain.toLowerCase().split(".").filter(Boolean);
  if (parts.length < 2) return [];
  const tld = parts[parts.length - 1]!;
  const rawLabel = parts[parts.length - 2]!;
  const base = rawLabel.replace(/(?:inc|hq|group|corp|co|global)$/, "");
  const label = base.length >= 3 ? base : rawLabel;
  const out: string[] = [];
  if (label !== rawLabel) out.push(`${label}.${tld}`);
  for (const suffix of VARIANT_SUFFIXES) out.push(`${label}${suffix}.${tld}`);
  if (tld !== "com") out.push(`${label}.com`);
  const skip = new Set([domain.toLowerCase(), ...exclude.map((d) => d.toLowerCase())]);
  return uniq(out).filter((d) => !skip.has(d));
}

function normalizeCompany(name: string | null | undefined): string {
  return (name ?? "")
    .toLowerCase()
    .replace(/\b(inc|llc|ltd|corp|corporation|company|co|group|holdings|the)\b/g, " ")
    .replace(/[^a-z0-9]+/g, "");
}

/** Guard against a lookalike domain belonging to a different company. */
export function sameCompany(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = normalizeCompany(a);
  const y = normalizeCompany(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const shorter = x.length <= y.length ? x : y;
  const longer = shorter === x ? y : x;
  // "Fanatics" vs "Fanatics Fest" is the same company; "Fanatics" vs "Fanatics Group Staffing" is not.
  return shorter.length >= 4 && longer.startsWith(shorter) && longer.length - shorter.length <= 5;
}

export async function runSmartFind(input: {
  request: FindRequest;
  /** Company mailbox first. */
  domains: string[];
  /** Operator-facing org name, used to confirm a variant domain is the same company. */
  orgName?: string | null;
  search: SmartSearchFn;
  /** How many strong title matches are enough to stop spending credits. */
  targetDirect?: number;
  /** Below this many strong matches, also offer senior people in nearby departments. */
  relatedBelow?: number;
  /** How many people to return. */
  take?: number;
  /** Searches that returned people (each costs ~1 credit). Empty searches are free. */
  maxPaidSearches?: number;
  maxVariantProbes?: number;
}): Promise<SmartFindOutcome> {
  const { request, search } = input;
  const targetDirect = input.targetDirect ?? 6;
  const relatedBelow = input.relatedBelow ?? 3;
  const take = input.take ?? 6;
  const maxPaid = input.maxPaidSearches ?? 5;
  const maxProbes = input.maxVariantProbes ?? 6;

  const outcome: SmartFindOutcome = {
    picks: [],
    attempts: [],
    productiveDomains: [],
    paidSearches: 0,
    stoppedBecause: "exhausted",
    error: null,
  };
  const planDomains = uniq(input.domains.map((d) => d.toLowerCase()));
  const seen = new Map<string, SmartPick>();
  // Hunter's own name for the primary mailbox beats our CRM label when judging lookalike domains.
  let knownCompany: string | null = input.orgName ?? null;
  let companyFromHunter = false;
  let fatal = false;

  const addPeople = (people: HunterDomainSearchPerson[], domain: string, tier: SmartPick["tier"]) => {
    for (const person of people) {
      if (person.type && person.type !== "personal") continue;
      const scored = scoreHunterPerson(person, request);
      const leadership = tier === "leadership";
      if (!leadership && scored.score <= 0) continue;
      const pick: SmartPick = {
        person,
        domain,
        score: leadership ? Math.max(scored.score, hunterPersonRank(person) / 10) : scored.score,
        direct: scored.direct,
        reasons: leadership ? ["decision maker"] : scored.reasons,
        tier,
      };
      const prev = seen.get(person.email);
      if (!prev || pick.score > prev.score) seen.set(person.email, pick);
    }
  };

  const directCount = () => Array.from(seen.values()).filter((p) => p.direct).length;
  const budgetLeft = () => outcome.paidSearches < maxPaid;

  const last: { res: HunterDomainSearchResult | null } = { res: null };
  const run = async (
    domain: string,
    tier: SmartPick["tier"],
    args: Omit<SmartSearchArgs, "domain" | "limit">,
    opts: { requireSameCompany?: boolean } = {}
  ): Promise<boolean> => {
    const res = await search({ domain, limit: 10, ...args });
    last.res = res;
    if (!res.ok) {
      outcome.attempts.push({ domain, tier, returned: 0, organization: null, accepted: false, error: res.error });
      // A bad key / rate limit / outage will not fix itself on the next domain.
      if (res.httpStatus === 401 || res.httpStatus === 403 || res.httpStatus === 429 || res.httpStatus === 402) {
        outcome.error = res.error;
        fatal = true;
      }
      return false;
    }
    if (res.people.length > 0) outcome.paidSearches += 1;
    if (!companyFromHunter && res.organization && planDomains.includes(domain)) {
      knownCompany = res.organization;
      companyFromHunter = true;
    }
    const accepted = !opts.requireSameCompany || res.people.length === 0 || sameCompany(knownCompany, res.organization);
    outcome.attempts.push({
      domain,
      tier,
      returned: res.people.length,
      organization: res.organization ?? null,
      accepted,
      error: null,
    });
    if (!accepted || res.people.length === 0) return false;
    addPeople(res.people, domain, tier);
    if (!outcome.productiveDomains.includes(domain)) outcome.productiveDomains.push(domain);
    return true;
  };

  const titleArgs = { jobTitles: request.jobTitles };

  // Tier 1: exact role titles across the known mailbox domains. Empty results cost nothing.
  for (const domain of planDomains) {
    if (fatal || !budgetLeft() || directCount() >= targetDirect) break;
    const ok = await run(domain, "titles", titleArgs);
    // Hunter's title filter is fuzzy, so a full page can hide the real match on page two.
    const page = last.res;
    if (ok && page && page.results > page.people.length && directCount() < targetDirect && budgetLeft()) {
      await run(domain, "titles", { ...titleArgs, offset: page.people.length });
    }
  }

  // Tier 1b: companies often keep staff on a second domain. Probe common variants, same company only.
  if (!fatal && planDomains[0] && directCount() < targetDirect) {
    let probes = 0;
    for (const variant of domainVariants(planDomains[0], planDomains)) {
      if (fatal || !budgetLeft() || directCount() >= targetDirect || probes >= maxProbes) break;
      probes += 1;
      await run(variant, "titles", titleArgs, { requireSameCompany: true });
    }
  }

  // Tier 2: only when strong matches are scarce, offer senior people in the departments that
  // usually own this work (labelled "related" so they are never mistaken for a title match).
  if (!fatal && directCount() < relatedBelow && request.departments.length > 0) {
    const bySize = [...outcome.productiveDomains, ...planDomains.filter((d) => !outcome.productiveDomains.includes(d))];
    for (const domain of bySize.slice(0, 2)) {
      if (fatal || !budgetLeft() || seen.size >= relatedBelow) break;
      await run(domain, "related", { departments: request.departments, seniority: ["senior", "executive"] });
    }
  }

  // Tier 3: nothing fit at all. Offer the decision makers so the operator is never left with nothing.
  if (!fatal && seen.size === 0 && budgetLeft()) {
    const domain = outcome.productiveDomains[0] ?? planDomains[0];
    if (domain) await run(domain, "leadership", { decisionMaker: true, seniority: ["executive"] });
  }

  const ranked = Array.from(seen.values()).sort((a, b) => b.score - a.score);
  const direct = ranked.filter((p) => p.direct);
  const others = ranked.filter((p) => !p.direct);
  // Related / leadership people only pad out a thin result, they never crowd out title matches.
  const padding = Math.max(0, relatedBelow - direct.length);
  outcome.picks = [...direct.slice(0, take), ...others.slice(0, direct.length === 0 ? take : padding)].slice(0, take);
  if (fatal) outcome.stoppedBecause = "error";
  else if (directCount() >= targetDirect) outcome.stoppedBecause = "enough";
  else if (!budgetLeft()) outcome.stoppedBecause = "budget";
  return outcome;
}
