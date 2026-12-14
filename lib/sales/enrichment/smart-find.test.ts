import assert from "node:assert/strict";
import type { HunterDomainSearchPerson, HunterDomainSearchResult } from "./hunter-domain-search";
import { defaultPlaybooksFor } from "./role-playbooks";
import {
  buildFindRequest,
  domainVariants,
  editDistance,
  runSmartFind,
  sameCompany,
  scoreHunterPerson,
  type SmartSearchArgs,
} from "./smart-find";
import { describeSmartResult, rememberedHunterDomains } from "./smart-find-message";

function person(
  first: string,
  last: string,
  position: string,
  extra: Partial<HunterDomainSearchPerson> = {}
): HunterDomainSearchPerson {
  return {
    email: `${first}.${last}@example.com`.toLowerCase(),
    type: "personal",
    confidence: 90,
    firstName: first,
    lastName: last,
    position,
    seniority: "senior",
    department: "operations",
    linkedin: null,
    phone: null,
    verificationStatus: null,
    ...extra,
  };
}

function result(people: HunterDomainSearchPerson[], org: string | null, total = people.length): HunterDomainSearchResult {
  return { ok: true, people, results: total, organization: org, error: null, httpStatus: 200 };
}

async function main() {
  // Typos and synonyms resolve to role playbooks instead of failing silently.
  assert.equal(editDistance("evetn", "event"), 1);
  const typo = buildFindRequest({ query: "evetn", defaults: ["partnerships"] });
  assert.deepEqual(typo.playbooks.map((p) => p.key), ["events"]);
  assert.equal(typo.usedDefaults, false);
  assert.deepEqual(buildFindRequest({ query: "experience", defaults: ["partnerships"] }).playbooks.map((p) => p.key), ["events"]);
  assert.deepEqual(buildFindRequest({ query: "sponsorship", defaults: ["events"] }).playbooks.map((p) => p.key), ["partnerships"]);
  assert.deepEqual(
    buildFindRequest({ query: "business development", defaults: ["events"] }).playbooks.map((p) => p.key),
    ["partnerships"]
  );
  assert.deepEqual(
    buildFindRequest({ query: "head of fan experience", defaults: ["partnerships"] }).playbooks.map((p) => p.key),
    ["sports_fan", "events"]
  );
  const unknown = buildFindRequest({ query: "ticketing", defaults: ["partnerships", "events"] });
  assert.deepEqual(unknown.extraTerms, ["ticketing"]);
  assert.ok(unknown.jobTitles.includes("ticketing"));
  assert.equal(unknown.playbooks.length, 2);

  // Nothing typed means the org's defaults, and a partnership deal leads with partnership roles.
  const bare = buildFindRequest({ query: "", defaults: ["sports_fan", "partnerships", "events"] });
  assert.equal(bare.usedDefaults, true);
  assert.deepEqual(bare.playbooks.map((p) => p.key), ["sports_fan", "partnerships", "events"]);
  assert.deepEqual(defaultPlaybooksFor({ importMetadata: { salesInitiative: "sports_fan_culture" } }), [
    "sports_fan",
    "partnerships",
    "events",
  ]);
  assert.equal(
    defaultPlaybooksFor({ importMetadata: { salesInitiative: "sports_fan_culture" }, hints: "Fan Chant sponsorship" })[0],
    "partnerships"
  );
  assert.deepEqual(defaultPlaybooksFor({ importMetadata: null }), ["partnerships", "events", "leadership"]);
  assert.ok(buildFindRequest({ query: "", playbookKeys: ["fundraising"], defaults: ["events"] }).playbooks[0]!.key === "fundraising");

  // Hunter's fuzzy title filter returns noise ("production" matches "Product Manager"); scoring drops it.
  const events = buildFindRequest({ query: "event", defaults: [] });
  assert.equal(scoreHunterPerson(person("Jess", "Miller", "Event Director", { seniority: "executive" }), events).direct, true);
  assert.equal(scoreHunterPerson(person("Sam", "Lee", "Product Manager"), events).direct, false);
  const related = scoreHunterPerson(person("Ann", "Roe", "Head of Go-To-Market", { department: "marketing", seniority: "executive" }), events);
  assert.equal(related.direct, false);
  assert.ok(related.score > 0);
  const partner = buildFindRequest({ query: "", playbookKeys: ["partnerships"], defaults: [] });
  assert.ok(
    scoreHunterPerson(person("A", "B", "VP of Business Development", { seniority: "executive" }), partner).score >
      scoreHunterPerson(person("C", "D", "Partnerships Coordinator", { seniority: "junior" }), partner).score
  );
  const dev = buildFindRequest({ query: "", playbookKeys: ["fundraising"], defaults: [] });
  assert.equal(scoreHunterPerson(person("P", "Q", "Director of Business Development"), dev).direct, false);
  assert.equal(scoreHunterPerson(person("P", "Q", "Director of Development"), dev).direct, true);

  // Related mailbox domains: the real staff are often on a second domain.
  assert.ok(domainVariants("fanatics.com").includes("fanaticsinc.com"));
  assert.ok(domainVariants("fanaticsinc.com").includes("fanatics.com"));
  assert.ok(!domainVariants("fanatics.com", ["fanaticsinc.com"]).includes("fanaticsinc.com"));
  assert.ok(domainVariants("seahawks.org").includes("seahawks.com"));
  assert.equal(sameCompany("Fanatics", "Fanatics Inc."), true);
  assert.equal(sameCompany("Fanatics", "Fanatics Fest"), true);
  assert.equal(sameCompany("Fanatics", "Acme Holdings"), false);
  assert.equal(sameCompany(null, "Fanatics"), false);

  // Orchestrator: finds the second domain, rejects a lookalike, remembers where people were.
  {
    const calls: string[] = [];
    const search = async (args: SmartSearchArgs) => {
      calls.push(`${args.domain}:${args.jobTitles ? "titles" : args.departments ? "related" : "lead"}`);
      if (args.domain === "fanatics.com") return result([], "Fanatics");
      if (args.domain === "fanaticsinc.com")
        return result(
          [
            person("Andrew", "Morgenstern", "Director of Corporate Partnerships", { seniority: "executive" }),
            person("Brendan", "Aranda", "Director of Partnerships", { seniority: "executive" }),
            person("Mark", "Chatham", "VP of Business Development", { seniority: "executive" }),
            person("Sam", "Noise", "Product Manager"),
          ],
          "Fanatics"
        );
      if (args.domain === "fanaticsgroup.com") return result([person("Wrong", "Company", "Director of Partnerships")], "Fanatics Group Staffing");
      return result([], null);
    };
    const out = await runSmartFind({ request: partner, domains: ["fanatics.com"], orgName: "Fanatics", search });
    assert.deepEqual(out.productiveDomains, ["fanaticsinc.com"]);
    assert.equal(out.picks.length, 3);
    assert.ok(out.picks.every((p) => p.direct && p.domain === "fanaticsinc.com"));
    assert.ok(!out.picks.some((p) => p.person.lastName === "Company"), "lookalike domain must be rejected");
    assert.ok(!out.picks.some((p) => p.person.lastName === "Noise"));
    assert.equal(out.paidSearches, 2, "only searches that returned people count as paid");
    assert.ok(out.attempts.some((a) => a.domain === "fanaticsgroup.com" && !a.accepted));
  }

  // Strong matches on the first domain stop the search without probing anything else.
  {
    const calls: string[] = [];
    const many = ["A", "B", "C", "D", "E", "F"].map((n) => person(n, "Partner", `Director of Partnerships ${n}`, { seniority: "executive" }));
    const out = await runSmartFind({
      request: partner,
      domains: ["acme.com"],
      orgName: "Acme",
      search: async (args) => {
        calls.push(args.domain);
        return result(many, "Acme");
      },
    });
    assert.deepEqual(calls, ["acme.com"]);
    assert.equal(out.stoppedBecause, "enough");
  }

  // A full page with more behind it fetches page two.
  {
    const offsets: Array<number | undefined> = [];
    await runSmartFind({
      request: partner,
      domains: ["acme.com"],
      orgName: "Acme",
      maxVariantProbes: 0,
      search: async (args) => {
        offsets.push(args.offset);
        return args.offset ? result([person("N", "Two", "Director of Partnerships")], "Acme", 11) : result([person("N", "One", "Partnerships Manager")], "Acme", 11);
      },
    });
    assert.deepEqual(offsets.slice(0, 2), [undefined, 1]);
  }

  // Thin results are padded with at most a couple of clearly-labelled related people.
  {
    const out = await runSmartFind({
      request: events,
      domains: ["acme.com"],
      orgName: "Acme",
      maxVariantProbes: 0,
      search: async (args) =>
        args.jobTitles
          ? result([person("Jess", "Miller", "Event Director", { seniority: "executive" })], "Acme")
          : result(
              [1, 2, 3, 4, 5].map((n) => person("Lead", `R${n}`, `Head of Strategy ${n}`, { department: "operations", seniority: "executive" })),
              "Acme"
            ),
    });
    assert.equal(out.picks.filter((p) => p.direct).length, 1);
    assert.equal(out.picks.filter((p) => p.tier === "related").length, 2);
    assert.equal(out.picks[0]!.person.lastName, "Miller");
  }

  // Nothing fits at all: fall back to leadership so the operator is never left empty-handed.
  {
    const out = await runSmartFind({
      request: events,
      domains: ["acme.com"],
      orgName: "Acme",
      maxVariantProbes: 0,
      search: async (args) =>
        args.decisionMaker ? result([person("Pat", "Boss", "Chief Executive Officer", { seniority: "executive", department: "executive" })], "Acme") : result([], "Acme"),
    });
    assert.deepEqual(out.picks.map((p) => p.tier), ["leadership"]);
  }

  // A bad key stops immediately instead of hammering Hunter.
  {
    let calls = 0;
    const out = await runSmartFind({
      request: events,
      domains: ["acme.com", "acme2.com"],
      orgName: "Acme",
      search: async () => {
        calls += 1;
        return { ok: false, people: [], results: 0, error: "Hunter HTTP 401", httpStatus: 401 };
      },
    });
    assert.equal(calls, 1);
    assert.equal(out.stoppedBecause, "error");
    assert.match(out.error ?? "", /401/);
  }

  // Messages: say what was searched and what to do when Hunter is thin.
  assert.deepEqual(rememberedHunterDomains({ hunterDomains: ["fanaticsinc.com", "bad domain", 5] }), ["fanaticsinc.com"]);
  assert.deepEqual(rememberedHunterDomains(null), []);
  const smartOut = await runSmartFind({
    request: events,
    domains: ["fanatics.com"],
    orgName: "Fanatics",
    search: async (args) =>
      args.domain === "fanaticsinc.com" && args.jobTitles
        ? result([person("Jess", "Miller", "Event Director", { seniority: "executive" })], "Fanatics")
        : result([], "Fanatics"),
  });
  const message = describeSmartResult({
    smart: smartOut,
    label: "Events & programming",
    added: [{ fullName: "Jess Miller", roleTitle: "Event Director", email: "jess.miller@example.com" }],
    skippedExisting: 0,
    skippedInvalid: 0,
    domainsAttempted: ["fanatics.com", "fanaticsinc.com"],
    orgName: "Fanatics",
    creditBit: " Hunter used 1 credit.",
    reopenBit: "",
  });
  assert.match(message, /Added 1 for Events & programming: Jess Miller \(Event Director\)\./);
  assert.match(message, /Found them at fanaticsinc\.com\. Also checked fanatics\.com\./);
  assert.match(message, /thinner than LinkedIn/);
  assert.match(message, /Hunter used 1 credit\./);
  const none = describeSmartResult({
    smart: { ...smartOut, picks: [] },
    label: "Events & programming",
    added: [],
    skippedExisting: 0,
    skippedInvalid: 0,
    domainsAttempted: ["fanatics.com"],
    orgName: "Fanatics",
    creditBit: "",
    reopenBit: "",
  });
  assert.match(none, /nobody at fanatics\.com for Events & programming/);

  console.log("smart-find tests passed");
}

void main();
