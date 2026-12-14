import type { HunterDepartment, HunterSeniority } from "./find-query";
import { readSalesInitiative, type SalesInitiativeKey } from "@/lib/sales/initiatives";

/**
 * Role playbooks: who Joel actually wants to reach for each kind of deal. Hunter has no "events"
 * or "sponsorship" department, so each playbook carries job-title terms to send to Hunter plus
 * weighted keywords to rank what comes back.
 */
export const PLAYBOOK_KEYS = [
  "partnerships",
  "events",
  "conferences",
  "sports_fan",
  "fundraising",
  "marketing",
  "talent_booking",
  "leadership",
] as const;

export type PlaybookKey = (typeof PLAYBOOK_KEYS)[number];

export type PlaybookKeyword = { pattern: string; weight: number };

export type RolePlaybook = {
  key: PlaybookKey;
  label: string;
  blurb: string;
  /** Sent to Hunter `job_titles` (whole-word, common word forms match). */
  jobTitles: string[];
  departments: HunterDepartment[];
  seniority: HunterSeniority[];
  /** Regex source (case-insensitive) with a weight, used to rank returned people. */
  keywords: PlaybookKeyword[];
  /** Words a person might type that mean this playbook. */
  aliases: string[];
};

export const ROLE_PLAYBOOKS: Record<PlaybookKey, RolePlaybook> = {
  partnerships: {
    key: "partnerships",
    label: "Partnerships & sponsorship",
    blurb: "Sponsorship, brand partnerships, business development, alliances",
    jobTitles: [
      "partnerships",
      "partnership",
      "sponsorship",
      "sponsorships",
      "business development",
      "brand partnerships",
      "corporate partnerships",
      "strategic partnerships",
      "alliances",
      "commercial",
    ],
    departments: ["sales", "marketing"],
    seniority: ["senior", "executive"],
    keywords: [
      { pattern: "partnerships?", weight: 10 },
      { pattern: "sponsor(?:ship|ships|s)?", weight: 10 },
      { pattern: "business development", weight: 8 },
      { pattern: "alliances?", weight: 6 },
      { pattern: "commercial", weight: 4 },
      { pattern: "revenue", weight: 3 },
      { pattern: "brand", weight: 2 },
    ],
    aliases: [
      "partner",
      "partners",
      "partnership",
      "partnerships",
      "sponsor",
      "sponsors",
      "sponsorship",
      "sponsorships",
      "bizdev",
      "bd",
      "alliances",
      "collaboration",
      "collab",
    ],
  },
  events: {
    key: "events",
    label: "Events & programming",
    blurb: "Events, experiential, activations, live programming, production",
    jobTitles: [
      "events",
      "event",
      "special events",
      "experiential",
      "activation",
      "activations",
      "live experience",
      "guest experience",
      "fan experience",
      "hospitality",
      "festival",
    ],
    departments: ["operations", "marketing", "communication"],
    seniority: ["senior", "executive"],
    keywords: [
      { pattern: "events?", weight: 10 },
      { pattern: "experiential", weight: 9 },
      { pattern: "activations?", weight: 8 },
      { pattern: "programm(?:ing|er)", weight: 7 },
      { pattern: "(?:guest|fan|live|attendee|audience) experience", weight: 8 },
      { pattern: "festivals?", weight: 6 },
      { pattern: "production", weight: 5 },
      { pattern: "hospitality", weight: 4 },
      { pattern: "experience", weight: 4 },
      { pattern: "live", weight: 3 },
    ],
    aliases: [
      "event",
      "events",
      "experience",
      "experiences",
      "experiential",
      "activation",
      "activations",
      "activate",
      "programming",
      "production",
      "festival",
      "festivals",
      "live",
      "hospitality",
    ],
  },
  conferences: {
    key: "conferences",
    label: "Conferences & meetings",
    blurb: "Conference, meetings, summit and content programming leads",
    jobTitles: [
      "conference",
      "conferences",
      "meetings",
      "meeting",
      "convention",
      "congress",
      "summit",
      "speaker",
    ],
    departments: ["education", "operations", "marketing"],
    seniority: ["senior", "executive"],
    keywords: [
      { pattern: "conferences?", weight: 10 },
      { pattern: "meetings?", weight: 9 },
      { pattern: "conventions?", weight: 8 },
      { pattern: "congress", weight: 8 },
      { pattern: "summits?", weight: 8 },
      { pattern: "programm(?:ing|es?)", weight: 6 },
      { pattern: "speakers?", weight: 6 },
      { pattern: "content", weight: 4 },
      { pattern: "education", weight: 3 },
    ],
    aliases: [
      "conference",
      "conferences",
      "meeting",
      "meetings",
      "convention",
      "congress",
      "summit",
      "summits",
      "keynote",
      "speaker",
      "speakers",
      "association",
    ],
  },
  sports_fan: {
    key: "sports_fan",
    label: "Sports & fan engagement",
    blurb: "Game entertainment, fan experience, in-arena presentation, community",
    jobTitles: [
      "fan engagement",
      "fan experience",
      "fan development",
      "game entertainment",
      "game presentation",
      "game day",
      "gameday",
      "entertainment",
      "presentation",
      "community",
      "partnership marketing",
    ],
    departments: ["marketing", "operations", "communication"],
    seniority: ["senior", "executive"],
    keywords: [
      { pattern: "fan (?:engagement|experience|development)", weight: 10 },
      { pattern: "game (?:entertainment|presentation|day|operations)", weight: 10 },
      { pattern: "gameday", weight: 9 },
      { pattern: "in-?(?:game|arena|stadium)", weight: 8 },
      { pattern: "entertainment", weight: 6 },
      { pattern: "presentation", weight: 5 },
      { pattern: "community", weight: 4 },
      { pattern: "fans?", weight: 4 },
      { pattern: "marketing", weight: 3 },
    ],
    aliases: [
      "sports",
      "sport",
      "fan",
      "fans",
      "game",
      "games",
      "gameday",
      "arena",
      "stadium",
      "team",
      "entertainment",
      "presentation",
    ],
  },
  fundraising: {
    key: "fundraising",
    label: "Fundraising & galas",
    blurb: "Development, advancement, gala and donor-event leads",
    jobTitles: [
      "development",
      "fundraising",
      "advancement",
      "gala",
      "philanthropy",
      "donor",
      "major gifts",
      "annual giving",
      "campaign",
      "special events",
    ],
    departments: ["executive", "management", "marketing"],
    seniority: ["senior", "executive"],
    keywords: [
      { pattern: "fundrais(?:ing|er)", weight: 10 },
      { pattern: "gala", weight: 9 },
      { pattern: "philanthrop(?:y|ic)", weight: 8 },
      { pattern: "advancement", weight: 8 },
      { pattern: "major gifts?", weight: 8 },
      { pattern: "donors?", weight: 7 },
      { pattern: "annual giving", weight: 7 },
      { pattern: "(?<!business |software |product |application |web |game |real estate )development", weight: 7 },
      { pattern: "special events?", weight: 6 },
      { pattern: "campaign", weight: 3 },
    ],
    aliases: [
      "fundraising",
      "fundraiser",
      "fundraisers",
      "development",
      "advancement",
      "gala",
      "galas",
      "donor",
      "donors",
      "philanthropy",
      "benefit",
      "nonprofit",
    ],
  },
  marketing: {
    key: "marketing",
    label: "Marketing & brand",
    blurb: "Marketing, brand, communications, content and creative leads",
    jobTitles: ["marketing", "brand", "communications", "content", "creative", "social", "public relations", "cmo"],
    departments: ["marketing", "communication", "design"],
    seniority: ["senior", "executive"],
    keywords: [
      { pattern: "marketing", weight: 9 },
      { pattern: "brand", weight: 8 },
      { pattern: "communications?", weight: 7 },
      { pattern: "content", weight: 5 },
      { pattern: "creative", weight: 5 },
      { pattern: "social", weight: 4 },
      { pattern: "(?:public relations|pr)", weight: 5 },
      { pattern: "cmo", weight: 8 },
    ],
    aliases: ["marketing", "brand", "branding", "comms", "communications", "pr", "creative", "content", "social"],
  },
  talent_booking: {
    key: "talent_booking",
    label: "Talent & booking",
    blurb: "Talent buyers, booking, artist relations, entertainment programming",
    jobTitles: [
      "talent",
      "booking",
      "artist relations",
      "talent buyer",
      "entertainment",
      "music",
      "producer",
      "artist partnerships",
      "agent",
    ],
    departments: ["operations", "marketing", "sales"],
    seniority: ["senior", "executive"],
    keywords: [
      { pattern: "talent", weight: 9 },
      { pattern: "booking|booker", weight: 10 },
      { pattern: "artist (?:relations|partnerships|development|services)", weight: 9 },
      { pattern: "music", weight: 6 },
      { pattern: "entertainment", weight: 6 },
      { pattern: "producer|production", weight: 5 },
      { pattern: "agent", weight: 5 },
      { pattern: "programm(?:ing|er)", weight: 5 },
    ],
    aliases: ["talent", "booking", "booker", "artist", "artists", "agent", "agents", "music", "bookings"],
  },
  leadership: {
    key: "leadership",
    label: "Leadership",
    blurb: "Founders, presidents, CEOs, managing directors, owners",
    jobTitles: [
      "ceo",
      "founder",
      "president",
      "chief",
      "managing director",
      "general manager",
      "owner",
      "executive director",
      "partner",
    ],
    departments: ["executive", "management"],
    seniority: ["executive"],
    keywords: [
      { pattern: "(?:ceo|chief executive)", weight: 9 },
      { pattern: "founder|co-?founder", weight: 9 },
      { pattern: "owner", weight: 8 },
      { pattern: "president", weight: 8 },
      { pattern: "managing (?:director|partner)", weight: 8 },
      { pattern: "executive director", weight: 8 },
      { pattern: "general manager", weight: 7 },
      { pattern: "chief", weight: 6 },
      { pattern: "partner", weight: 4 },
    ],
    aliases: [
      "leadership",
      "leader",
      "leaders",
      "executive",
      "executives",
      "ceo",
      "founder",
      "founders",
      "owner",
      "president",
      "decision",
      "boss",
    ],
  },
};

export function isPlaybookKey(value: unknown): value is PlaybookKey {
  return typeof value === "string" && (PLAYBOOK_KEYS as readonly string[]).includes(value);
}

const INITIATIVE_DEFAULTS: Record<SalesInitiativeKey, PlaybookKey[]> = {
  sports_fan_culture: ["sports_fan", "partnerships", "events"],
  conferences_associations: ["conferences", "events", "leadership"],
  fundraising_galas: ["fundraising", "events", "leadership"],
  arts_culture: ["events", "fundraising", "marketing"],
  festivals: ["events", "partnerships", "talent_booking"],
  entertainment_media: ["talent_booking", "events", "partnerships"],
  tech_conferences: ["conferences", "partnerships", "marketing"],
  booking_agents: ["talent_booking", "partnerships", "leadership"],
  wfea_network: ["events", "partnerships", "leadership"],
  sponsor_partners: ["partnerships", "marketing", "events"],
};

const FALLBACK_DEFAULTS: PlaybookKey[] = ["partnerships", "events", "leadership"];

/**
 * Playbooks to use when Joel just clicks Find. Driven by the org's sales initiative, with a
 * partnership/sponsorship deal (from the queue card text) moved to the front.
 */
export function defaultPlaybooksFor(input: {
  importMetadata?: unknown;
  /** Free text from the queue item / opportunity (title, description, deal type). */
  hints?: string | null;
}): PlaybookKey[] {
  const initiative = readSalesInitiative(input.importMetadata);
  const base = initiative ? [...INITIATIVE_DEFAULTS[initiative]] : [...FALLBACK_DEFAULTS];
  const hints = `${input.hints ?? ""} ${
    input.importMetadata && typeof input.importMetadata === "object"
      ? `${(input.importMetadata as Record<string, unknown>).dealType ?? ""} ${(input.importMetadata as Record<string, unknown>).revenueEngine ?? ""}`
      : ""
  }`;
  if (/\b(partner(?:ship)?s?|sponsor(?:ship)?s?)\b/i.test(hints) && base[0] !== "partnerships") {
    const reordered: PlaybookKey[] = ["partnerships", ...base.filter((k) => k !== "partnerships")];
    return reordered.slice(0, 3);
  }
  return base;
}
