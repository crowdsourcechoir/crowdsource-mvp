import type { HunterDomainSearchPerson } from "./hunter-domain-search";
import type { SmartFindOutcome, SmartPick } from "./smart-find";

const DOMAIN_RE = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;

/** Mailbox domains a past search found real people on, stored on the organization. */
export function rememberedHunterDomains(importMetadata: Record<string, unknown> | null | undefined): string[] {
  const raw = importMetadata?.hunterDomains;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((d): d is string => typeof d === "string")
    .map((d) => d.trim().toLowerCase())
    .filter((d) => DOMAIN_RE.test(d))
    .slice(0, 4);
}

export function describeFoundRole(
  person: Pick<HunterDomainSearchPerson, "position">,
  pick: SmartPick | undefined,
  query: string,
  label: string | null
): string {
  const title = person.position?.trim();
  if (!pick) {
    return title ? `${title} — found via Hunter for “${query}”.` : `Found via Hunter for “${query}”.`;
  }
  const why =
    pick.tier === "titles"
      ? `matches ${pick.reasons.join(" + ") || label || "this search"}`
      : pick.tier === "related"
        ? `closest fit for ${label ?? "this search"} (${pick.reasons.join(", ")}), confirm the role`
        : "likely decision maker";
  return `${title ? `${title} — ` : ""}${why}, found at ${pick.domain} via Hunter.`;
}

function list(items: string[], max: number): string {
  if (items.length <= max) return items.join(", ");
  return `${items.slice(0, max).join(", ")} and ${items.length - max} more`;
}

/** Plain-language result: what was looked for, where, what came back, and what to do if it is thin. */
export function describeSmartResult(input: {
  smart: SmartFindOutcome;
  label: string;
  added: Array<{ fullName: string | null; roleTitle: string | null; email: string | null }>;
  skippedExisting: number;
  skippedInvalid: number;
  domainsAttempted: string[];
  orgName: string;
  creditBit: string;
  reopenBit: string;
}): string {
  const { smart, label, added, skippedExisting, skippedInvalid, domainsAttempted, orgName } = input;
  const checked = domainsAttempted.length > 0 ? domainsAttempted.join(", ") : "their domain";
  const tail = `${input.creditBit}${input.reopenBit}`;
  const bounceNote = skippedInvalid > 0 ? ` Skipped ${skippedInvalid} that would bounce.` : "";
  const linkedinTip = ` Hunter's index can be thinner than LinkedIn for ${orgName}.`;

  if (smart.error) {
    return `Hunter stopped: ${smart.error}${tail}`;
  }

  if (added.length > 0) {
    const pickByEmail = new Map(smart.picks.map((pick) => [pick.person.email, pick]));
    const people = added.map((c) => (c.roleTitle ? `${c.fullName} (${c.roleTitle})` : `${c.fullName}`));
    const related = added.filter((c) => c.email && pickByEmail.get(c.email)?.tier !== "titles").length;
    const direct = added.length - related;
    const lines = [`Added ${added.length} for ${label}: ${list(people, 6)}.`];
    const productive = smart.productiveDomains[0];
    lines.push(
      productive && domainsAttempted.length > 1
        ? `Found them at ${productive}. Also checked ${domainsAttempted.filter((d) => d !== productive).join(", ")}.`
        : `Searched ${checked}.`
    );
    if (related > 0) {
      lines.push(
        `${related} ${related === 1 ? "is a" : "are"} closest-fit ${related === 1 ? "leader" : "leaders"} in nearby departments, not an exact role match. Check ${related === 1 ? "their" : "the"} role before sending.`
      );
    }
    if (direct <= 1) lines.push(`Only ${direct} exact ${label} match in Hunter.${linkedinTip}`);
    return `${lines.join("\n")}${bounceNote}${tail}`;
  }

  if (skippedExisting > 0) {
    return `Hunter's best fits for ${label} (${skippedExisting}) are already on this org, nothing new to add. Searched ${checked}.${bounceNote}${tail}`;
  }
  if (smart.picks.length > 0) {
    return `Hunter found people for ${label} at ${checked}, but none could be added.${bounceNote}${tail}`;
  }
  return `Hunter has nobody at ${checked} for ${label}, and no leadership listed either.${linkedinTip}${tail}`;
}
