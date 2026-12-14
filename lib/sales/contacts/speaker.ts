/**
 * Tells event speakers apart from contacts worth selling to.
 *
 * Conference pages list speakers, panelists, and keynotes next to the real organizers. Scraped
 * or discovered, they land in the sales queue as if they ran the event. A speaker is only worth
 * a pitch when they also hold a buying or running role at the organization the row belongs to.
 *
 * The signals, strongest first:
 * - the title or category names a speaking role ("Keynote Speaker", "Panelist")
 * - the description says so ("Panelist at …")
 * - the contact was found on a /speakers, /presenters, or /faculty page
 * - the email domain belongs to a different company than the organization row
 *
 * Pure functions, no I/O. Operator-added contacts are never auto-flagged past `speaker_review`.
 */

export type SpeakerVerdict = "speaker_only" | "speaker_review" | "speaker_and_staff" | "not_speaker";

export type SpeakerSignal = "title" | "category" | "description" | "source_page";

export type SpeakerContactInput = {
  roleTitle?: string | null;
  roleCategory?: string | null;
  email?: string | null;
  source?: string | null;
  importMetadata?: Record<string, unknown> | null;
  /** Page the person was found on, when it is not already in importMetadata. */
  sourceUrl?: string | null;
};

export type SpeakerAssessment = {
  verdict: SpeakerVerdict;
  signals: SpeakerSignal[];
  /** Whether the email domain matches the organization. */
  emailDomain: "match" | "mismatch" | "unknown";
  reason: string;
};

export const CONTACT_CLASS_SPEAKER = "speaker";

const SPEAKER_WORD =
  /\b(keynotes?|guest speakers?|featured speakers?|speakers?|panell?ists?|moderators?|presenters?|emcee|master of ceremonies|fireside|session leader|workshop (?:leader|facilitator)|lightning talk)\b/i;

/** "Speaker Liaison" and "Director, Speakers & Program" run the speakers; they are not speakers. */
const SPEAKER_STAFF_TITLE =
  /\bspeakers?\s+(?:liaison|relations|coordinator|manager|program|services|bureau|management|booking|chair|committee|logistics)\b|\b(?:director|manager|head|vp|vice president|coordinator|associate)\b[^|;]{0,20}\bspeakers?\b|\bspeakers?\s+(?:agent|agency)\b|\bbooking\b/i;

const BUYING_OR_RUNNING_ROLE =
  /\b(events?|programm?ing|program|partnerships?|sponsorships?|exhibit(?:or|ors|ions?)?|conference|congress|summit|meetings?|production|producer|operations|marketing|brand|fan engagement|community|entertainment|experience|talent|development|fundrais\w*|communications|creative|ceo|chief|president|founder|co-?founder|executive director|managing director|general manager|owner|principal|partner|vp|svp|evp|vice president|head of|director)\b/i;

const SPEAKER_PAGE_PATH = /\/(?:speakers?|presenters?|faculty|panelists?|lineup|keynotes?)(?:[/?#.\-_]|$)/i;

const SPEAKER_DESCRIPTION =
  /\b(?:panell?ist|keynote|speaker|presenter|moderator)\s+(?:at|for|of)\b|\b(?:is|was|will be)\s+(?:an?\s+)?(?:featured\s+|keynote\s+|guest\s+)?(?:speaker|panell?ist|presenter)\b/i;

const FREE_MAIL = new Set([
  "gmail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "icloud.com",
  "aol.com",
  "comcast.net",
  "me.com",
  "live.com",
  "protonmail.com",
]);

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function isOperatorKept(importMetadata: Record<string, unknown> | null | undefined): boolean {
  return importMetadata?.speakerOverride === "keep";
}

/** True once a scan (or discovery) stamped this contact as a speaker and the operator has not kept it. */
export function isSpeakerFlagged(importMetadata: Record<string, unknown> | null | undefined): boolean {
  return importMetadata?.contactClass === CONTACT_CLASS_SPEAKER && !isOperatorKept(importMetadata);
}

function emailDomainOf(email: string | null | undefined): string | null {
  const at = text(email).toLowerCase().lastIndexOf("@");
  if (at < 0) return null;
  const domain = text(email).toLowerCase().slice(at + 1);
  return domain || null;
}

function domainsRelated(a: string, b: string): boolean {
  return a === b || a.endsWith(`.${b}`) || b.endsWith(`.${a}`);
}

function compareEmailDomain(email: string | null | undefined, orgDomains: readonly string[]): "match" | "mismatch" | "unknown" {
  const domain = emailDomainOf(email);
  if (!domain || FREE_MAIL.has(domain)) return "unknown";
  const orgs = orgDomains.map((d) => d.trim().toLowerCase().replace(/^www\./, "")).filter(Boolean);
  if (orgs.length === 0) return "unknown";
  return orgs.some((d) => domainsRelated(domain, d)) ? "match" : "mismatch";
}

export function assessSpeaker(input: SpeakerContactInput, orgDomains: readonly string[]): SpeakerAssessment {
  const title = text(input.roleTitle);
  const meta = input.importMetadata ?? {};
  const emailDomain = compareEmailDomain(input.email, orgDomains);

  if (title && SPEAKER_STAFF_TITLE.test(title)) {
    return { verdict: "not_speaker", signals: [], emailDomain, reason: "Runs speakers or bookings for the organization." };
  }

  const signals: SpeakerSignal[] = [];
  if (title && SPEAKER_WORD.test(title)) signals.push("title");
  if (SPEAKER_WORD.test(text(input.roleCategory))) signals.push("category");
  const description = [text(meta.roleDescription), text(meta.note), text(meta.notes)].filter(Boolean).join(" ");
  if (description && SPEAKER_DESCRIPTION.test(description)) signals.push("description");
  const pages = [text(input.sourceUrl), text(meta.discoveredFromUrl), text(meta.sourceUrl)].filter(Boolean);
  if (pages.some((url) => SPEAKER_PAGE_PATH.test(url))) signals.push("source_page");

  if (signals.length === 0) {
    return { verdict: "not_speaker", signals, emailDomain, reason: "No speaking signals." };
  }

  const weakOnly = signals.every((signal) => signal === "source_page");
  if (weakOnly && emailDomain === "match") {
    return {
      verdict: "not_speaker",
      signals,
      emailDomain,
      reason: "Listed on a speaker page but emails from the organization's own domain.",
    };
  }

  const titleWithoutSpeakerWords = title.replace(new RegExp(SPEAKER_WORD.source, "gi"), " ");
  const buyerTitle = BUYING_OR_RUNNING_ROLE.test(titleWithoutSpeakerWords);

  let verdict: SpeakerVerdict;
  let reason: string;
  if (buyerTitle) {
    if (emailDomain === "match") {
      verdict = "speaker_and_staff";
      reason = "Speaks, and also holds a buying or running role at this organization.";
    } else if (emailDomain === "mismatch") {
      verdict = "speaker_only";
      reason = "Speaking role, and the email belongs to a different company than this organization.";
    } else {
      verdict = "speaker_review";
      reason = "Speaking role with a leadership title, but the employer could not be confirmed.";
    }
  } else if (emailDomain === "match") {
    verdict = "speaker_review";
    reason = "Speaking role on the organization's own domain with no buying title.";
  } else {
    verdict = "speaker_only";
    reason = "Speaking role with no buying or running title at this organization.";
  }

  const operatorAdded = input.source === "manual" || input.source === "hubspot_import";
  if (operatorAdded && verdict === "speaker_only") {
    verdict = "speaker_review";
    reason = `${reason} Added by the operator, so it is only flagged for review.`;
  }

  return { verdict, signals, emailDomain, reason };
}

/** Discovery drops anything that is not clearly staff, because a wrong org attribution wastes a pitch. */
export function shouldSkipDiscoveredSpeaker(
  person: { roleTitle?: string | null; email?: string | null; sourceUrl?: string | null },
  orgDomains: readonly string[]
): SpeakerAssessment | null {
  const assessment = assessSpeaker({ ...person, source: "ai_discovered" }, orgDomains);
  return assessment.verdict === "speaker_only" || assessment.verdict === "speaker_review" ? assessment : null;
}

/** Hunter Domain Search titles: a speaking-only title is not a decision-maker. */
export function isSpeakerOnlyTitle(position: string | null | undefined): boolean {
  const title = text(position);
  if (!title || SPEAKER_STAFF_TITLE.test(title) || !SPEAKER_WORD.test(title)) return false;
  return !BUYING_OR_RUNNING_ROLE.test(title.replace(new RegExp(SPEAKER_WORD.source, "gi"), " "));
}
