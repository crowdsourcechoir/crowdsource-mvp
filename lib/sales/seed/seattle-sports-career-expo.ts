import type { DealTypeKey } from "../business-model";
import type { SalesInitiativeKey } from "../initiatives";
import { addDaysYmd, isBusinessDayYmd, pacificClock } from "../autosend/policy";
import type { Contact } from "../types";

export const SEATTLE_SPORTS_CAREER_EXPO_TAG = "Seattle Sports & Entertainment Career Expo";
export const SEATTLE_SPORTS_CAREER_EXPO_SLUG = "seattle-sports-entertainment-career-expo";
export const SEATTLE_SPORTS_CAREER_EXPO_SEEDED_FLAG = "seattleSportsCareerExpoSeededV1";

/**
 * Domains shared across multiple distinct organizations (league umbrella hosts, shared
 * university campuses, or job boards). These match by organization name / alias first
 * rather than merging unrelated rows on domain.
 */
export const EXPO_SHARED_DOMAINS = new Set([
  "nhl.com",
  "wnba.com",
  "uw.edu",
  "education.uw.edu",
  "seattlesports.org",
  "wiseworks.org",
]);

export type CareerExpoOrgKey =
  | "uw_athletics"
  | "raj_sports"
  | "fanatics"
  | "baden_sports"
  | "teamwork_online"
  | "seattle_u"
  | "monster_energy"
  | "seattle_kraken"
  | "seattle_storm"
  | "gonzaga"
  | "seattle_seawolves"
  | "climate_pledge_arena"
  | "portland_fire"
  | "portland_thorns"
  | "learfield"
  | "allied_universal_events"
  | "uw_center_leadership_athletics"
  | "wise_seattle"
  | "seattle_sports_commission";

export type CareerExpoOrgSpec = {
  key: CareerExpoOrgKey;
  organizationName: string;
  alternateNames: readonly string[];
  websiteUrl: string;
  locationCity: string;
  locationRegion: string;
  locationCountry: "US";
  organizationTypeKey:
    | "sports_team"
    | "university"
    | "corporation"
    | "venue"
    | "event_agency"
    | "association"
    | "nonprofit"
    | "other";
  salesInitiative: SalesInitiativeKey;
  dealType: DealTypeKey;
  potentialAmount: number;
  expoNote: string;
};

export type CareerExpoContactKind =
  | "team_revenue_fan"
  | "game_presentation"
  | "people_culture"
  | "brand_sponsor"
  | "connector_academic";

export type CareerExpoContactSpec = {
  queueOrder: number;
  orgKey: CareerExpoOrgKey;
  fullName: string;
  firstName: string;
  email: string;
  linkedinUrl: string;
  roleTitle: string;
  roleCategory: string;
  sessionGroup: "panel" | "executive";
  kind: CareerExpoContactKind;
  emailVerificationStatus: Contact["emailVerificationStatus"];
  hunterVerifier: "valid" | "accept_all";
  hunterConfidence: number;
  roleDescription: string;
  fanbaseOrContextLabel: string;
};

export const SEATTLE_SPORTS_CAREER_EXPO_ORGS: readonly CareerExpoOrgSpec[] = [
  {
    key: "uw_athletics",
    organizationName: "University of Washington Athletics",
    alternateNames: [
      "University of Washington Intercollegiate Athletics",
      "UW Huskies",
      "Washington Huskies Athletics",
      "UW Athletics",
    ],
    websiteUrl: "https://gohuskies.com/",
    locationCity: "Seattle",
    locationRegion: "WA",
    locationCountry: "US",
    organizationTypeKey: "university",
    salesInitiative: "sports_fan_culture",
    dealType: "strategic_partnership",
    potentialAmount: 25_000,
    expoNote:
      "Participating organization & panelist (Scott Tester, Associate AD Ticketing & Revenue Strategy) at the Seattle Sports & Entertainment Career Expo.",
  },
  {
    key: "raj_sports",
    organizationName: "RAJ Sports",
    alternateNames: ["RAJ Sports LLC"],
    websiteUrl: "https://rajsports.com/",
    locationCity: "Portland",
    locationRegion: "OR",
    locationCountry: "US",
    organizationTypeKey: "sports_team",
    salesInitiative: "sports_fan_culture",
    dealType: "strategic_partnership",
    potentialAmount: 30_000,
    expoNote:
      "Ownership group of Portland Thorns FC (NWSL) and Portland Fire (WNBA). Panelist Clare Manthey (Director of Sales Development) at the Seattle Sports & Entertainment Career Expo.",
  },
  {
    key: "fanatics",
    organizationName: "Fanatics",
    alternateNames: ["Fanatics Collect", "Fanatics Collectibles"],
    websiteUrl: "https://www.fanatics.com/",
    locationCity: "Seattle",
    locationRegion: "WA",
    locationCountry: "US",
    organizationTypeKey: "corporation",
    salesInitiative: "sponsor_partners",
    dealType: "sponsorship",
    potentialAmount: 25_000,
    expoNote:
      "Participating organization & panelist (Worth Wollpert, Senior Director of Collectibility at Fanatics' new Seattle TCG studio) at the Seattle Sports & Entertainment Career Expo.",
  },
  {
    key: "baden_sports",
    organizationName: "Baden Sports",
    alternateNames: ["Baden"],
    websiteUrl: "https://www.badensports.com/",
    locationCity: "Renton",
    locationRegion: "WA",
    locationCountry: "US",
    organizationTypeKey: "corporation",
    salesInitiative: "sponsor_partners",
    dealType: "sponsorship",
    potentialAmount: 20_000,
    expoNote:
      "Pacific Northwest sporting-goods brand headquartered in Renton, WA. Panelist Gary Silverman (VP of Sales) at the Seattle Sports & Entertainment Career Expo.",
  },
  {
    key: "teamwork_online",
    organizationName: "TeamWork Online",
    alternateNames: ["TeamWork Consulting"],
    websiteUrl: "https://www.teamworkonline.com/",
    locationCity: "Cleveland",
    locationRegion: "OH",
    locationCountry: "US",
    organizationTypeKey: "corporation",
    salesInitiative: "sports_fan_culture",
    dealType: "strategic_partnership",
    potentialAmount: 20_000,
    expoNote:
      "Host/partner platform & panel moderator (Davis Filippell, President) at the Seattle Sports & Entertainment Career Expo.",
  },
  {
    key: "seattle_u",
    organizationName: "Seattle University Athletics",
    alternateNames: [
      "Seattle University",
      "Seattle U",
      "Seattle University MBA in Sport & Entertainment",
      "Seattle U Redhawks Athletics",
    ],
    websiteUrl: "https://goseattleu.com/",
    locationCity: "Seattle",
    locationRegion: "WA",
    locationCountry: "US",
    organizationTypeKey: "university",
    salesInitiative: "sports_fan_culture",
    dealType: "strategic_partnership",
    potentialAmount: 18_000,
    expoNote:
      "Participating organization (Seattle University MBA in Sport & Entertainment; Program Director Natalie Welch) at the Seattle Sports & Entertainment Career Expo.",
  },
  {
    key: "monster_energy",
    organizationName: "Monster Energy",
    alternateNames: ["Monster Beverage"],
    websiteUrl: "https://www.monsterenergy.com/",
    locationCity: "Seattle",
    locationRegion: "WA",
    locationCountry: "US",
    organizationTypeKey: "corporation",
    salesInitiative: "sponsor_partners",
    dealType: "sponsorship",
    potentialAmount: 25_000,
    expoNote:
      "Participating executive Caitlin Rogers (Field Execution Representative, Monster Energy & WISE Seattle) at the Seattle Sports & Entertainment Career Expo.",
  },
  {
    key: "seattle_kraken",
    organizationName: "Seattle Kraken",
    alternateNames: ["Kraken", "NHL Seattle"],
    websiteUrl: "https://www.nhl.com/kraken",
    locationCity: "Seattle",
    locationRegion: "WA",
    locationCountry: "US",
    organizationTypeKey: "sports_team",
    salesInitiative: "sports_fan_culture",
    dealType: "strategic_partnership",
    potentialAmount: 30_000,
    expoNote:
      "Participating organization & executives (Santana Grayson, People & Culture Manager; Jack Whaley, Manager of Membership Services) at the Seattle Sports & Entertainment Career Expo.",
  },
  {
    key: "seattle_storm",
    organizationName: "Seattle Storm",
    alternateNames: ["Seattle Storm (WNBA)", "Storm"],
    websiteUrl: "https://storm.wnba.com/",
    locationCity: "Seattle",
    locationRegion: "WA",
    locationCountry: "US",
    organizationTypeKey: "sports_team",
    salesInitiative: "sports_fan_culture",
    dealType: "strategic_partnership",
    potentialAmount: 25_000,
    expoNote:
      "Participating organization & executive (Micah Tranch, Manager of Ticket Sales & Programs) at the Seattle Sports & Entertainment Career Expo.",
  },
  {
    key: "gonzaga",
    organizationName: "Gonzaga University",
    alternateNames: [
      "Gonzaga University Athletics",
      "Gonzaga Bulldogs",
      "Gonzaga University Masters in Arts Sports & Administration",
    ],
    websiteUrl: "https://www.gonzaga.edu/",
    locationCity: "Spokane",
    locationRegion: "WA",
    locationCountry: "US",
    organizationTypeKey: "university",
    salesInitiative: "sports_fan_culture",
    dealType: "strategic_partnership",
    potentialAmount: 20_000,
    expoNote:
      "Participating organization & executive (Prof. Jimmy Smith, Masters of Arts in Sport & Athletic Administration) at the Seattle Sports & Entertainment Career Expo.",
  },
  {
    key: "seattle_seawolves",
    organizationName: "Seattle Seawolves",
    alternateNames: ["Seawolves", "Seattle Seawolves Rugby"],
    websiteUrl: "https://www.seattleseawolves.com/",
    locationCity: "Tukwila",
    locationRegion: "WA",
    locationCountry: "US",
    organizationTypeKey: "sports_team",
    salesInitiative: "sports_fan_culture",
    dealType: "strategic_partnership",
    potentialAmount: 16_000,
    expoNote:
      "Participating organization & executives (Zoe Gano, Director of Events Operation & Game Presentation; Noah Johnson; Donnell Durant) at the Seattle Sports & Entertainment Career Expo.",
  },
  {
    key: "climate_pledge_arena",
    organizationName: "Climate Pledge Arena",
    alternateNames: ["Oak View Group Seattle"],
    websiteUrl: "https://climatepledgearena.com/",
    locationCity: "Seattle",
    locationRegion: "WA",
    locationCountry: "US",
    organizationTypeKey: "venue",
    salesInitiative: "sports_fan_culture",
    dealType: "venue_partnership",
    potentialAmount: 30_000,
    expoNote:
      "Participating organization & executives (Samantha Santana, VP People & Culture; Abby Ranghiasci, People & Culture Coordinator) at the Seattle Sports & Entertainment Career Expo.",
  },
  // Additional Organizations in Attendance
  {
    key: "portland_fire",
    organizationName: "Portland Fire",
    alternateNames: ["Portland Fire (WNBA)", "Portland WNBA"],
    websiteUrl: "https://fire.wnba.com/",
    locationCity: "Portland",
    locationRegion: "OR",
    locationCountry: "US",
    organizationTypeKey: "sports_team",
    salesInitiative: "sports_fan_culture",
    dealType: "strategic_partnership",
    potentialAmount: 25_000,
    expoNote:
      "WNBA franchise in Portland under RAJ Sports ownership (Clare Manthey, Director of Sales Development). Organization in attendance at the Seattle Sports & Entertainment Career Expo.",
  },
  {
    key: "portland_thorns",
    organizationName: "Portland Thorns FC",
    alternateNames: ["Thorns FC", "Portland Thorns"],
    websiteUrl: "https://www.thorns.com/",
    locationCity: "Portland",
    locationRegion: "OR",
    locationCountry: "US",
    organizationTypeKey: "sports_team",
    salesInitiative: "sports_fan_culture",
    dealType: "strategic_partnership",
    potentialAmount: 25_000,
    expoNote:
      "NWSL club under RAJ Sports ownership (Clare Manthey, Director of Sales Development). Organization in attendance at the Seattle Sports & Entertainment Career Expo.",
  },
  {
    key: "learfield",
    organizationName: "Learfield",
    alternateNames: ["Learfield Amplify", "Learfield Ticketing"],
    websiteUrl: "https://www.learfield.com/",
    locationCity: "Plano",
    locationRegion: "TX",
    locationCountry: "US",
    organizationTypeKey: "corporation",
    salesInitiative: "sports_fan_culture",
    dealType: "strategic_partnership",
    potentialAmount: 25_000,
    expoNote:
      "Collegiate athletics media, sponsorship, and ticketing partner. Organization in attendance at the Seattle Sports & Entertainment Career Expo.",
  },
  {
    key: "allied_universal_events",
    organizationName: "Allied Universal Event Services",
    alternateNames: ["Allied Event Services"],
    websiteUrl: "https://www.aus.com/event-services",
    locationCity: "Seattle",
    locationRegion: "WA",
    locationCountry: "US",
    organizationTypeKey: "event_agency",
    salesInitiative: "sponsor_partners",
    dealType: "production_partnership",
    potentialAmount: 18_000,
    expoNote:
      "Arena and stadium event operations partner in attendance at the Seattle Sports & Entertainment Career Expo.",
  },
  {
    key: "uw_center_leadership_athletics",
    organizationName: "University of Washington Center for Leadership in Athletics",
    alternateNames: ["UW Center for Leadership in Athletics", "UW CLA"],
    websiteUrl: "https://education.uw.edu/ibhe/cla/",
    locationCity: "Seattle",
    locationRegion: "WA",
    locationCountry: "US",
    organizationTypeKey: "university",
    salesInitiative: "sports_fan_culture",
    dealType: "strategic_partnership",
    potentialAmount: 18_000,
    expoNote:
      "University of Washington athletic leadership & graduate program in attendance at the Seattle Sports & Entertainment Career Expo.",
  },
  {
    key: "wise_seattle",
    organizationName: "WISE Seattle",
    alternateNames: [
      "WISE – Women in Sports and Events",
      "Women in Sports and Events Seattle",
      "WISE",
    ],
    websiteUrl: "https://seattle.wiseworks.org/",
    locationCity: "Seattle",
    locationRegion: "WA",
    locationCountry: "US",
    organizationTypeKey: "nonprofit",
    salesInitiative: "sports_fan_culture",
    dealType: "strategic_partnership",
    potentialAmount: 15_000,
    expoNote:
      "Women in Sports and Events (WISE Seattle — Caitlin Rogers) in attendance at the Seattle Sports & Entertainment Career Expo.",
  },
  {
    key: "seattle_sports_commission",
    organizationName: "Seattle Sports Commission",
    alternateNames: [
      "Seattle Sports Commission – Girls Lead Coalition",
      "Seattle Sports Commission Foundation",
    ],
    websiteUrl: "https://seattlesports.org/girls-lead",
    locationCity: "Seattle",
    locationRegion: "WA",
    locationCountry: "US",
    organizationTypeKey: "nonprofit",
    salesInitiative: "sports_fan_culture",
    dealType: "strategic_partnership",
    potentialAmount: 20_000,
    expoNote:
      "Seattle Sports Commission (Girls Lead Coalition) in attendance at the Seattle Sports & Entertainment Career Expo.",
  },
];

export const SEATTLE_SPORTS_CAREER_EXPO_CONTACTS: readonly CareerExpoContactSpec[] = [
  // === PANEL SESSION ===
  {
    queueOrder: 1,
    orgKey: "uw_athletics",
    fullName: "Scott Tester",
    firstName: "Scott",
    email: "tscott@uw.edu",
    linkedinUrl: "https://www.linkedin.com/in/scott-tester/",
    roleTitle: "Associate Athletic Director, Ticketing & Revenue Strategy",
    roleCategory: "commercial",
    sessionGroup: "panel",
    kind: "team_revenue_fan",
    emailVerificationStatus: "verified_deliverable",
    hunterVerifier: "valid",
    hunterConfidence: 98,
    fanbaseOrContextLabel: "UW Husky",
    roleDescription:
      "Panelist at Seattle Sports & Entertainment Career Expo — Associate Athletic Director, Ticketing & Revenue Strategy at University of Washington Intercollegiate Athletics. Verified deliverable via Hunter (98).",
  },
  {
    queueOrder: 2,
    orgKey: "raj_sports",
    fullName: "Clare Manthey",
    firstName: "Clare",
    email: "cmanthey@rajsports.com",
    linkedinUrl: "https://www.linkedin.com/in/clare-manthey-195-0/",
    roleTitle: "Director of Sales Development (RAJ Sports, Portland Fire & Portland Thorns FC)",
    roleCategory: "commercial",
    sessionGroup: "panel",
    kind: "team_revenue_fan",
    emailVerificationStatus: "verified_deliverable",
    hunterVerifier: "valid",
    hunterConfidence: 97,
    fanbaseOrContextLabel: "Portland Fire and Portland Thorns FC",
    roleDescription:
      "Panelist at Seattle Sports & Entertainment Career Expo — Director of Sales Development across RAJ Sports, Portland Fire (WNBA), and Portland Thorns FC (NWSL). Verified deliverable via Hunter (97).",
  },
  {
    queueOrder: 3,
    orgKey: "fanatics",
    fullName: "Worth Wollpert",
    firstName: "Worth",
    email: "worth@fanaticscollect.com",
    linkedinUrl: "https://www.linkedin.com/in/worthwollpert/",
    roleTitle: "Senior Director, Collectibility (Seattle TCG Studio)",
    roleCategory: "executive",
    sessionGroup: "panel",
    kind: "brand_sponsor",
    emailVerificationStatus: "valid_format",
    hunterVerifier: "accept_all",
    hunterConfidence: 53,
    fanbaseOrContextLabel: "Fanatics' new Seattle TCG studio",
    roleDescription:
      "Panelist at Seattle Sports & Entertainment Career Expo — Senior Director of Collectibility at Fanatics' new TCG studio in Seattle. Found via Hunter on fanaticscollect.com.",
  },
  {
    queueOrder: 4,
    orgKey: "baden_sports",
    fullName: "Gary Silverman",
    firstName: "Gary",
    email: "garys@badensports.com",
    linkedinUrl: "https://www.linkedin.com/in/gary-silverman-2763576/",
    roleTitle: "Vice President of Sales",
    roleCategory: "commercial",
    sessionGroup: "panel",
    kind: "brand_sponsor",
    emailVerificationStatus: "verified_deliverable",
    hunterVerifier: "valid",
    hunterConfidence: 96,
    fanbaseOrContextLabel: "Baden Sports",
    roleDescription:
      "Panelist at Seattle Sports & Entertainment Career Expo — Vice President of Sales at Baden Sports (Renton, WA). Verified deliverable via Hunter (96).",
  },
  {
    queueOrder: 5,
    orgKey: "teamwork_online",
    fullName: "Davis Filippell",
    firstName: "Davis",
    email: "davis@teamworkonline.com",
    linkedinUrl: "https://www.linkedin.com/in/davis-filippell/",
    roleTitle: "President",
    roleCategory: "executive",
    sessionGroup: "panel",
    kind: "connector_academic",
    emailVerificationStatus: "verified_deliverable",
    hunterVerifier: "valid",
    hunterConfidence: 97,
    fanbaseOrContextLabel: "TeamWork Online",
    roleDescription:
      "Panel Moderator at Seattle Sports & Entertainment Career Expo — President of TeamWork Online. Verified deliverable via Hunter (97).",
  },

  // === OTHER PARTICIPATING EXECUTIVES ===
  {
    queueOrder: 6,
    orgKey: "seattle_seawolves",
    fullName: "Zoe Gano",
    firstName: "Zoe",
    email: "zoe@seattleseawolves.com",
    linkedinUrl: "https://www.linkedin.com/in/zoe-gano/",
    roleTitle: "Director of Events Operation & Game Presentation",
    roleCategory: "events",
    sessionGroup: "executive",
    kind: "game_presentation",
    emailVerificationStatus: "valid_format",
    hunterVerifier: "accept_all",
    hunterConfidence: 83,
    fanbaseOrContextLabel: "Seattle Seawolves",
    roleDescription:
      "Participating Executive at Seattle Sports & Entertainment Career Expo — Director of Events Operation & Game Presentation at Seattle Seawolves. Direct owner of Starfire matchday show. Found via Hunter (83).",
  },
  {
    queueOrder: 7,
    orgKey: "seattle_seawolves",
    fullName: "Donnell Durant",
    firstName: "Donnell",
    email: "donnell@seattleseawolves.com",
    linkedinUrl: "https://www.linkedin.com/in/donnell-durant-9b618195/",
    roleTitle: "Account Manager of Ticketing Service & Activations",
    roleCategory: "events",
    sessionGroup: "executive",
    kind: "team_revenue_fan",
    emailVerificationStatus: "valid_format",
    hunterVerifier: "accept_all",
    hunterConfidence: 80,
    fanbaseOrContextLabel: "Seattle Seawolves",
    roleDescription:
      "Participating Executive at Seattle Sports & Entertainment Career Expo — Account Manager of Ticketing Service & Activations at Seattle Seawolves. Found via Hunter (80).",
  },
  {
    queueOrder: 8,
    orgKey: "seattle_seawolves",
    fullName: "Noah Johnson",
    firstName: "Noah",
    email: "noah@seattleseawolves.com",
    linkedinUrl: "https://www.linkedin.com/in/noahdjohnsn/",
    roleTitle: "Senior Account Manager, Ticket Sales",
    roleCategory: "commercial",
    sessionGroup: "executive",
    kind: "team_revenue_fan",
    emailVerificationStatus: "valid_format",
    hunterVerifier: "accept_all",
    hunterConfidence: 82,
    fanbaseOrContextLabel: "Seattle Seawolves",
    roleDescription:
      "Participating Executive at Seattle Sports & Entertainment Career Expo — Senior Account Manager, Ticket Sales at Seattle Seawolves. Found via Hunter (82).",
  },
  {
    queueOrder: 9,
    orgKey: "seattle_kraken",
    fullName: "Jack Whaley",
    firstName: "Jack",
    email: "jwhaley@seattlekrakenhockey.com",
    linkedinUrl: "https://www.linkedin.com/in/jack-whaley-5353521a0/",
    roleTitle: "Manager, Membership Services",
    roleCategory: "commercial",
    sessionGroup: "executive",
    kind: "team_revenue_fan",
    emailVerificationStatus: "verified_deliverable",
    hunterVerifier: "valid",
    hunterConfidence: 98,
    fanbaseOrContextLabel: "Seattle Kraken",
    roleDescription:
      "Participating Executive at Seattle Sports & Entertainment Career Expo — Manager, Membership Services at Seattle Kraken. Verified deliverable via Hunter (98).",
  },
  {
    queueOrder: 10,
    orgKey: "seattle_kraken",
    fullName: "Santana Grayson",
    firstName: "Santana",
    email: "sgrayson@seattlekraken.com",
    linkedinUrl: "https://www.linkedin.com/in/santanagrayson/",
    roleTitle: "People & Culture Manager",
    roleCategory: "operations",
    sessionGroup: "executive",
    kind: "people_culture",
    emailVerificationStatus: "verified_deliverable",
    hunterVerifier: "valid",
    hunterConfidence: 95,
    fanbaseOrContextLabel: "Seattle Kraken",
    roleDescription:
      "Participating Executive at Seattle Sports & Entertainment Career Expo — People & Culture Manager at Seattle Kraken. Verified deliverable via Hunter on seattlekraken.com (95).",
  },
  {
    queueOrder: 11,
    orgKey: "seattle_storm",
    fullName: "Micah Tranch",
    firstName: "Micah",
    email: "mtranch@stormbasketball.com",
    linkedinUrl: "https://www.linkedin.com/in/micah-tranch-a51652123/",
    roleTitle: "Manager, Ticket Sales & Programs",
    roleCategory: "commercial",
    sessionGroup: "executive",
    kind: "team_revenue_fan",
    emailVerificationStatus: "verified_deliverable",
    hunterVerifier: "valid",
    hunterConfidence: 99,
    fanbaseOrContextLabel: "Seattle Storm",
    roleDescription:
      "Participating Executive at Seattle Sports & Entertainment Career Expo — Manager, Ticket Sales & Programs at Seattle Storm. Verified deliverable via Hunter (99).",
  },
  {
    queueOrder: 12,
    orgKey: "climate_pledge_arena",
    fullName: "Samantha Santana",
    firstName: "Samantha",
    email: "ssantana@climatepledgearena.com",
    linkedinUrl: "https://www.linkedin.com/in/samanthaesantana/",
    roleTitle: "VP, People & Culture",
    roleCategory: "executive",
    sessionGroup: "executive",
    kind: "people_culture",
    emailVerificationStatus: "verified_deliverable",
    hunterVerifier: "valid",
    hunterConfidence: 98,
    fanbaseOrContextLabel: "Climate Pledge Arena",
    roleDescription:
      "Participating Executive at Seattle Sports & Entertainment Career Expo — VP, People & Culture at Climate Pledge Arena. Verified deliverable via Hunter (98).",
  },
  {
    queueOrder: 13,
    orgKey: "climate_pledge_arena",
    fullName: "Abby Ranghiasci",
    firstName: "Abby",
    email: "aranghiasci@climatepledgearena.com",
    linkedinUrl: "https://www.linkedin.com/in/abigail-ranghiasci-0402b2195/",
    roleTitle: "People & Culture Coordinator",
    roleCategory: "operations",
    sessionGroup: "executive",
    kind: "people_culture",
    emailVerificationStatus: "verified_deliverable",
    hunterVerifier: "valid",
    hunterConfidence: 97,
    fanbaseOrContextLabel: "Climate Pledge Arena",
    roleDescription:
      "Participating Executive at Seattle Sports & Entertainment Career Expo — People & Culture Coordinator at Climate Pledge Arena. Verified deliverable via Hunter (97).",
  },
  {
    queueOrder: 14,
    orgKey: "monster_energy",
    fullName: "Caitlin Rogers",
    firstName: "Caitlin",
    email: "caitlin.rogers@monsterenergy.com",
    linkedinUrl: "https://www.linkedin.com/in/caitlin-rogers-8b7130140/",
    roleTitle: "Field Execution Representative (Monster Energy & WISE Seattle)",
    roleCategory: "events",
    sessionGroup: "executive",
    kind: "brand_sponsor",
    emailVerificationStatus: "valid_format",
    hunterVerifier: "accept_all",
    hunterConfidence: 80,
    fanbaseOrContextLabel: "Monster Energy and WISE Seattle",
    roleDescription:
      "Participating Executive at Seattle Sports & Entertainment Career Expo — Field Execution Representative at Monster Energy & WISE Seattle leader. Found via Hunter (80).",
  },
  {
    queueOrder: 15,
    orgKey: "seattle_u",
    fullName: "Natalie Welch",
    firstName: "Natalie",
    email: "nwelch@seattleu.edu",
    linkedinUrl: "https://www.linkedin.com/in/rerunnat/",
    roleTitle: "Program Director, MBA in Sport & Entertainment Management",
    roleCategory: "executive",
    sessionGroup: "executive",
    kind: "connector_academic",
    emailVerificationStatus: "valid_format",
    hunterVerifier: "accept_all",
    hunterConfidence: 82,
    fanbaseOrContextLabel: "Seattle University",
    roleDescription:
      "Participating Executive at Seattle Sports & Entertainment Career Expo — Program Director for Seattle University's MBA in Sport & Entertainment Management. Found via Hunter (82).",
  },
  {
    queueOrder: 16,
    orgKey: "gonzaga",
    fullName: "Jimmy Smith",
    firstName: "Jimmy",
    email: "smithj@gonzaga.edu",
    linkedinUrl: "https://www.linkedin.com/in/jimmy-smith-4a6141a6/",
    roleTitle: "Professor, Sport & Athletic Administration",
    roleCategory: "executive",
    sessionGroup: "executive",
    kind: "connector_academic",
    emailVerificationStatus: "verified_deliverable",
    hunterVerifier: "valid",
    hunterConfidence: 95,
    fanbaseOrContextLabel: "Gonzaga",
    roleDescription:
      "Participating Executive at Seattle Sports & Entertainment Career Expo — Professor in Gonzaga University's Master of Arts in Sport & Athletic Administration. Verified deliverable via Hunter (95).",
  },
];

/** Next sendable business day strictly after today in America/Los_Angeles (e.g. Tue Dec 8 -> Wed Dec 9). */
export function nextSendBusinessDayYmd(now: Date = new Date()): string {
  const today = pacificClock(now).ymd;
  let cursor = addDaysYmd(today, 1);
  for (let guard = 0; guard < 10; guard += 1) {
    if (isBusinessDayYmd(cursor)) return cursor;
    cursor = addDaysYmd(cursor, 1);
  }
  return addDaysYmd(today, 1);
}

export function expoOpportunityTitle(org: CareerExpoOrgSpec, contact: CareerExpoContactSpec): string {
  if (contact.kind === "brand_sponsor") {
    return `Fan Chant — ${org.organizationName} · ${contact.fullName}`;
  }
  if (contact.kind === "people_culture") {
    return `Crowdsource Choir + ${org.organizationName} · ${contact.fullName}`;
  }
  if (contact.kind === "connector_academic") {
    return `Crowdsource Choir — ${org.organizationName} · ${contact.fullName}`;
  }
  return `Fan Chant — ${org.organizationName} · ${contact.fullName}`;
}

export function buildExpoContactDraft(
  org: CareerExpoOrgSpec,
  contact: CareerExpoContactSpec
): { subject: string; body: string } {
  const first = contact.firstName;

  if (contact.kind === "game_presentation") {
    return {
      subject: `Fan Chant + ${contact.fanbaseOrContextLabel} matchday`,
      body: `Hi ${first},\n\nI saw you on the Seattle Sports & Entertainment Career Expo lineup and wanted to reach out directly.\n\nI’m Joel DeJong, founder of Crowdsource Choir here in Seattle. We build participatory music experiences that turn crowds into the show — and we’re developing Fan Chant specifically for live sports.\n\nBetween matches, supporters contribute voices, chant ideas, and hype lines through our digital Chant Garden. On matchday, we shape the strongest hooks into original ${contact.fanbaseOrContextLabel} chants and call-and-response moments that your game-presentation team can run in-stadium — or that we can lead live with the crowd.\n\nGiven your role leading events and game presentation with the Seawolves, I’d love to connect for 15 minutes and explore what a pilot could look like at Starfire.\n\nYou can see a quick glimpse of our work here: www.crowdsourcechoir.com\n\nBest,\nJoel`,
    };
  }

  if (contact.kind === "team_revenue_fan") {
    if (org.key === "raj_sports") {
      return {
        subject: `Fan Chant + Portland Fire & Thorns FC`,
        body: `Hi ${first},\n\nI saw you on the panel for the Seattle Sports & Entertainment Career Expo and wanted to reach out.\n\nI’m Joel DeJong, founder of Crowdsource Choir here in the Pacific Northwest. We create participatory entertainment where the crowd becomes the show, and we’re building Fan Chant for pro clubs launching and deepening matchday traditions.\n\nWith Portland Thorns FC’s supporter culture and Portland Fire’s WNBA launch ahead, there’s a natural fit: fans co-create chants and voices digitally between games, and those moments come to life in-arena as sponsorable theme-night rituals, season-member hooks, and live crowd anthems.\n\nI’d love to connect briefly — or if there’s someone on your game-presentation or fan-experience side I should also loop in, I’d appreciate you pointing me their way.\n\nMore on what we build: www.crowdsourcechoir.com\n\nBest,\nJoel`,
      };
    }

    return {
      subject: `Fan Chant + ${contact.fanbaseOrContextLabel} fan experience`,
      body: `Hi ${first},\n\nI saw you on the lineup for the Seattle Sports & Entertainment Career Expo and wanted to say hello from right here in Seattle.\n\nI’m Joel DeJong, founder of Crowdsource Choir. We create participatory music experiences that turn crowds into the show — including Fan Chant, a season-long loop where fans and season-ticket members contribute voices and chant ideas between games and bring them to life as live in-venue moments.\n\nBecause your work sits right where fan energy, membership, and revenue meet, I’d love to connect and share how teams are using participatory moments to deepen belonging (and create fresh inventory for partners). If there’s also someone on your game-presentation or marketing team I should meet, I’d be grateful for the pointer.\n\nA quick look at our work: www.crowdsourcechoir.com\n\nBest,\nJoel`,
    };
  }

  if (contact.kind === "people_culture") {
    return {
      subject: `Crowdsource Choir + ${contact.fanbaseOrContextLabel}`,
      body: `Hi ${first},\n\nI saw you’re participating in the Seattle Sports & Entertainment Career Expo and wanted to reach out from here in Seattle.\n\nI’m Joel DeJong, founder of Crowdsource Choir. We design participatory music experiences that turn a room full of people into a single choir — creating instant energy, belonging, and shared culture.\n\nWith ${contact.fanbaseOrContextLabel}, I see two connected possibilities:\n\n1. Internal culture: a high-energy participatory session at an all-staff gathering or kickoff where your own team creates and performs something together in minutes.\n2. In-bowl fan culture: our Fan Chant format for live game presentation and arena crowd moments.\n\nGiven your leadership in People & Culture, I’d love to connect on the staff-experience side — and if you’re open to pointing me toward the right colleague on the arena / game-presentation side as well, I’d really appreciate it.\n\nMore here: www.crowdsourcechoir.com\n\nBest,\nJoel`,
    };
  }

  if (contact.kind === "brand_sponsor") {
    if (org.key === "fanatics") {
      return {
        subject: `Crowdsource Choir + Fanatics Seattle studio`,
        body: `Hi ${first},\n\nI saw you on the panel for the Seattle Sports & Entertainment Career Expo — welcome to the Seattle sports community with Fanatics’ new TCG studio.\n\nI’m Joel DeJong, founder of Crowdsource Choir here in Seattle. We create live participatory entertainment that turns fans and collectors from spectators into the show — from original Fan Chant stadium moments to high-energy launch and community gatherings.\n\nAs you build out Fanatics’ TCG and collectibility presence here in Seattle, I’d love to connect and swap notes on live fan community moments — whether around studio launches, collector events, or Pacific Northwest team activations.\n\nA glimpse of what we do: www.crowdsourcechoir.com\n\nBest,\nJoel`,
      };
    }

    return {
      subject: `Fan Chant + ${contact.fanbaseOrContextLabel} in Seattle`,
      body: `Hi ${first},\n\nI saw you on the lineup for the Seattle Sports & Entertainment Career Expo and wanted to connect locally.\n\nI’m Joel DeJong, founder of Crowdsource Choir here in Seattle. We turn crowds into the show through custom anthems and Fan Chant — a participatory sports format where fans co-create original chants digitally and unleash them live in the arena or at field activations.\n\nFor brands active in Pacific Northwest sports, Fan Chant turns a logo placement into a crowd ritual people actually participate in and remember. I’d love to grab 15 minutes to share what we’re building across Seattle sports and explore whether there’s a fit with ${contact.fanbaseOrContextLabel}.\n\nMore here: www.crowdsourcechoir.com\n\nBest,\nJoel`,
    };
  }

  // connector_academic (TeamWork Online, Seattle U Sport & Entertainment MBA, Gonzaga Sport & Admin)
  return {
    subject: `Connecting around Seattle sports — Crowdsource Choir`,
    body: `Hi ${first},\n\nI saw you on the lineup for the Seattle Sports & Entertainment Career Expo and wanted to reach out.\n\nI’m Joel DeJong, founder of Crowdsource Choir here in Seattle. We’re a participatory entertainment company turning audiences into choirs and sports crowds into the show through our Fan Chant program with teams and venues.\n\nGiven how plugged in you are across sports leadership and emerging talent in the region through ${contact.fanbaseOrContextLabel}, I’d love to connect, share what we’re building in live fan participation, and explore ways to collaborate — whether with your community directly or across teams in your network.\n\nYou can see our work here: www.crowdsourcechoir.com\n\nBest,\nJoel`,
  };
}

function dedupeStrings(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

export function mergeExpoOrganizationMetadata(
  existing: Record<string, unknown> | null | undefined,
  spec: CareerExpoOrgSpec,
  nowIso: string
): Record<string, unknown> {
  const prev = existing ?? {};
  const prevTags = Array.isArray(prev.tags) ? prev.tags.filter((t): t is string => typeof t === "string") : [];
  const prevSearchTags = Array.isArray(prev.searchTags)
    ? prev.searchTags.filter((t): t is string => typeof t === "string")
    : [];
  const prevHaystack = typeof prev.searchHaystack === "string" ? prev.searchHaystack : "";
  const prevNotes = typeof prev.operatorNotes === "string" ? prev.operatorNotes.trim() : "";

  const tags = dedupeStrings([...prevTags, SEATTLE_SPORTS_CAREER_EXPO_TAG]);
  const searchTags = dedupeStrings([
    ...prevSearchTags,
    SEATTLE_SPORTS_CAREER_EXPO_TAG,
    SEATTLE_SPORTS_CAREER_EXPO_SLUG,
    "career_expo",
  ]);
  const haystackParts = dedupeStrings([
    prevHaystack,
    SEATTLE_SPORTS_CAREER_EXPO_TAG,
    "seattle sports entertainment career expo",
    spec.organizationName,
    ...spec.alternateNames,
  ]);

  const operatorNotes = prevNotes.includes(SEATTLE_SPORTS_CAREER_EXPO_TAG)
    ? prevNotes
    : prevNotes
      ? `${prevNotes}\n\n[${SEATTLE_SPORTS_CAREER_EXPO_TAG}] ${spec.expoNote}`
      : `[${SEATTLE_SPORTS_CAREER_EXPO_TAG}] ${spec.expoNote}`;

  return {
    ...prev,
    salesInitiative:
      typeof prev.salesInitiative === "string" && prev.salesInitiative.trim()
        ? prev.salesInitiative
        : spec.salesInitiative,
    tags,
    searchTags,
    searchHaystack: haystackParts.join(" "),
    operatorNotes,
    [SEATTLE_SPORTS_CAREER_EXPO_SEEDED_FLAG]: true,
    seattleSportsCareerExpoSeededAt: nowIso,
  };
}

export function mergeExpoContactMetadata(
  existing: Record<string, unknown> | null | undefined,
  contact: CareerExpoContactSpec,
  nowIso: string
): Record<string, unknown> {
  const prev = existing ?? {};
  const prevTags = Array.isArray(prev.tags) ? prev.tags.filter((t): t is string => typeof t === "string") : [];
  const prevSearchTags = Array.isArray(prev.searchTags)
    ? prev.searchTags.filter((t): t is string => typeof t === "string")
    : [];
  const prevHaystack = typeof prev.searchHaystack === "string" ? prev.searchHaystack : "";

  return {
    ...prev,
    linkedinUrl: contact.linkedinUrl,
    hunterEmailFinder: true,
    hunterVerifier: contact.hunterVerifier,
    hunterConfidence: contact.hunterConfidence,
    roleDescription: contact.roleDescription,
    expoSessionGroup: contact.sessionGroup,
    tags: dedupeStrings([...prevTags, SEATTLE_SPORTS_CAREER_EXPO_TAG]),
    searchTags: dedupeStrings([
      ...prevSearchTags,
      SEATTLE_SPORTS_CAREER_EXPO_TAG,
      SEATTLE_SPORTS_CAREER_EXPO_SLUG,
    ]),
    searchHaystack: dedupeStrings([
      prevHaystack,
      SEATTLE_SPORTS_CAREER_EXPO_TAG,
      "seattle sports entertainment career expo",
      contact.fullName,
      contact.roleTitle,
    ]).join(" "),
    [SEATTLE_SPORTS_CAREER_EXPO_SEEDED_FLAG]: true,
    seattleSportsCareerExpoSeededAt: nowIso,
  };
}
