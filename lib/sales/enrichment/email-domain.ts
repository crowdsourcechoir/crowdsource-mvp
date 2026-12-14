import { extractDomain } from "@/lib/sales/dedupe";

/**
 * Event microsites are not mailbox domains. Google Next lives at
 * cloud.withgoogle.com/next, but people are @google.com. Hunter Domain Search
 * on the event host returns nobody, so callers must search the company domain.
 */

const EVENT_HOST_LABELS = new Set([
  "events",
  "event",
  "conference",
  "conf",
  "summit",
  "go",
  "meet",
  "register",
  "reg",
  "next",
  "annual",
  "cloud",
  "info",
]);

const EVENT_NAME_WORDS =
  /\b(next|conference|summit|convention|congress|expo|symposium|annual|meeting|gala|fest|festival|forum)\b/gi;

export type EmailDomainPlan = {
  /** Domains to try, company mailbox first. */
  domains: string[];
  /** Event host we will not search, when it is not the company domain. */
  skippedEventHost: string | null;
  eventUrl: string | null;
};

function pathnameOf(raw: string): string {
  try {
    const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    return new URL(withProtocol).pathname || "/";
  } catch {
    return "/";
  }
}

function brandToken(organizationName: string): string | null {
  const cleaned = organizationName
    .replace(/\b(19|20)\d{2}\b/g, " ")
    .replace(/\b\d{1,2}\b/g, " ")
    .replace(EVENT_NAME_WORDS, " ")
    .replace(/[^a-z0-9\s]/gi, " ")
    .trim()
    .toLowerCase();
  const word = cleaned.split(/\s+/).find((part) => part.length >= 3 && !/^(the|and|for|of)$/.test(part));
  return word ?? null;
}

export function isEventMicrosite(urlOrDomain: string | null | undefined): boolean {
  if (!urlOrDomain?.trim()) return false;
  const host = extractDomain(urlOrDomain);
  if (!host) return false;
  const labels = host.split(".");
  if (labels.length < 3) return false;
  const hasPath = pathnameOf(urlOrDomain) !== "/";
  return hasPath || EVENT_HOST_LABELS.has(labels[0] ?? "");
}

export function emailDomainsForOrganization(input: {
  websiteUrl?: string | null;
  domain?: string | null;
  organizationName?: string | null;
}): EmailDomainPlan {
  const raw = (input.websiteUrl ?? input.domain ?? "").trim();
  const host = extractDomain(raw);
  if (!host) return { domains: [], skippedEventHost: null, eventUrl: null };
  if (!isEventMicrosite(raw)) return { domains: [host], skippedEventHost: null, eventUrl: null };

  const labels = host.split(".");
  const parent = labels.length >= 3 ? labels.slice(1).join(".") : null;
  const brand = brandToken(input.organizationName ?? "");
  const domains: string[] = [];
  if (brand && host.includes(brand)) {
    const branded = [`${brand}.com`, `${brand}.org`, `${brand}.net`];
    if (parent && branded.includes(parent)) domains.push(parent);
    else domains.push(`${brand}.com`);
  }
  if (parent && !domains.includes(parent)) domains.push(parent);

  const skippedEventHost = domains[0] && domains[0] !== host ? host : null;
  if (domains.length === 0) domains.push(host);
  return {
    domains,
    skippedEventHost,
    eventUrl: skippedEventHost ? raw : null,
  };
}

export function describeEmailDomainChoice(plan: EmailDomainPlan, searchedDomain: string): string {
  if (!plan.skippedEventHost) return searchedDomain;
  const page = plan.eventUrl || plan.skippedEventHost;
  return `${searchedDomain} (skipped the event page ${page} — that address is not an email domain)`;
}
