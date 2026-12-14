import { extractDomain } from "@/lib/sales/dedupe";

/**
 * Event pages are not mailbox domains. Hunter Domain Search has to use the
 * company that actually receives mail: the parent of an event subdomain
 * (meetings.aaas.org → aaas.org), a brand embedded in the host
 * (cloud.withgoogle.com/next → google.com), or the domain already on this
 * prospect's contacts (scopesummit.com → healthtech.com).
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

const EVENT_LABEL =
  /^(meetings?|conventions?|congress(?:es)?|expos?|expositions?|symposium|symposia|galas?|festivals?|agendas?|sessions?|programmes?|programs?|registration|annualmeetings?)$/;

const EVENT_NAME_WORDS =
  /\b(next|conference|summit|convention|congress|expo|symposium|annual|meeting|meetings|gala|fest|festival|forum)\b/gi;

const EVENT_PATH =
  /\/(?:next|conferences?|summits?|conventions?|congress(?:es)?|expos?|meetings?|galas?|festivals?|symposia|symposium|annual|events?)(?:\/|$|-)|\-(?:conference|summit|convention|congress|expo|meeting|gala|festival)(?:\/|$)|\/(?:19|20)\d{2}(?:\/|$)/i;

const EVENT_SITE_SUFFIX =
  /(?:summit|expo|festival|fest|conference|congress|convention|meeting|gala|symposium|connect)$/i;

const FREE_MAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "icloud.com",
  "me.com",
  "aol.com",
  "live.com",
  "msn.com",
]);

const STOP_WORDS = new Set(["the", "and", "for", "of"]);

export type EmailDomainPlan = {
  /** Domains to try, company mailbox first. */
  domains: string[];
  /** Event host we will not search first, when it is not the company domain. */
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

function nameTokens(organizationName: string): string[] {
  const cleaned = organizationName
    .replace(/\b(19|20)\d{2}\b/g, " ")
    .replace(/\b\d{1,2}\b/g, " ")
    .replace(EVENT_NAME_WORDS, " ")
    .replace(/[^a-z0-9\s]/gi, " ")
    .trim()
    .toLowerCase();
  const tokens: string[] = [];
  for (const part of cleaned.split(/\s+/)) {
    if (part.length < 3 || STOP_WORDS.has(part) || tokens.includes(part)) continue;
    tokens.push(part);
  }
  return tokens;
}

function isEventLabel(label: string): boolean {
  const normalized = label.toLowerCase();
  return EVENT_HOST_LABELS.has(normalized) || EVENT_LABEL.test(normalized);
}

function pathLooksLikeEvent(path: string): boolean {
  return path !== "/" && EVENT_PATH.test(path);
}

export function isEventMicrosite(urlOrDomain: string | null | undefined): boolean {
  if (!urlOrDomain?.trim()) return false;
  const host = extractDomain(urlOrDomain);
  if (!host) return false;
  const labels = host.split(".");
  if (labels.length < 3) return false;
  return isEventLabel(labels[0] ?? "") || pathLooksLikeEvent(pathnameOf(urlOrDomain));
}

function siteNameLooksLikeEvent(host: string): boolean {
  const label = host.split(".")[0] ?? "";
  return EVENT_SITE_SUFFIX.test(label);
}

function brandDomains(token: string): string[] {
  return [`${token}.com`, `${token}.org`, `${token}.net`, `${token}.edu`];
}

function domainsFromSite(raw: string, host: string, organizationName: string | null | undefined): string[] {
  if (!isEventMicrosite(raw)) return [host];

  const labels = host.split(".");
  const parent = labels.length >= 3 ? labels.slice(1).join(".") : null;
  const tokens = nameTokens(organizationName ?? "");
  const domains: string[] = [];

  if (parent && tokens.some((token) => brandDomains(token).includes(parent))) {
    domains.push(parent);
  } else {
    const embedded = tokens.find(
      (token) => token.length >= 4 && token !== labels[0] && host.includes(token)
    );
    if (embedded) {
      const branded = brandDomains(embedded);
      if (parent && branded.includes(parent)) domains.push(parent);
      else domains.push(`${embedded}.com`);
    }
    if (parent && !domains.includes(parent)) domains.push(parent);
  }

  if (domains.length === 0) domains.push(host);
  return domains;
}

function contactMailbox(
  emails: Array<string | null | undefined> | null | undefined,
  host: string
): string | null {
  const counts = new Map<string, number>();
  for (const email of emails ?? []) {
    const domain = extractDomain(email);
    if (!domain || FREE_MAIL_DOMAINS.has(domain) || domain === host) continue;
    counts.set(domain, (counts.get(domain) ?? 0) + 1);
  }
  let best: string | null = null;
  let bestCount = 0;
  for (const [domain, count] of Array.from(counts.entries())) {
    if (count > bestCount) {
      best = domain;
      bestCount = count;
    }
  }
  if (!best) return null;
  const total = Array.from(counts.values()).reduce((sum, count) => sum + count, 0);
  if (counts.size > 1 && bestCount * 2 <= total) return null;
  return best;
}

export function emailDomainsForOrganization(input: {
  websiteUrl?: string | null;
  domain?: string | null;
  organizationName?: string | null;
  /** Emails already on this prospect. When the website is an event site, their mailbox wins. */
  contactEmails?: Array<string | null | undefined> | null;
}): EmailDomainPlan {
  const raw = (input.websiteUrl ?? input.domain ?? "").trim();
  const host = extractDomain(raw);
  if (!host) return { domains: [], skippedEventHost: null, eventUrl: null };

  const fromSite = domainsFromSite(raw, host, input.organizationName);
  const eventSite = isEventMicrosite(raw) || siteNameLooksLikeEvent(host);
  const mailbox = eventSite ? contactMailbox(input.contactEmails, host) : null;
  const domains: string[] = [];
  if (mailbox) domains.push(mailbox);
  for (const domain of fromSite) {
    if (!domains.includes(domain)) domains.push(domain);
  }
  if (domains.length === 0) domains.push(host);

  const skippedEventHost = domains[0] !== host ? host : null;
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
