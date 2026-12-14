import type { SeedOrgWithContactsInput } from "@/lib/sales/seed/seed-org-with-contacts";

/**
 * Joel's ranked list of ten experiential / events agencies to pursue (2026-12-14).
 * Five were already in the queue (Sparks, INVNT, Opus, Jack Morton, GPJ), so they only get the
 * priority and "lead with" stamped on. The other five are seeded below.
 *
 * Contacts for the new five were found with Hunter Domain Search on each agency's own domain
 * (smart find: partnerships / events / creative / leadership roles). Hunter's verification is
 * kept: "valid" is verified, "accept_all" is stored as risky and stays sendable.
 * Same-company guard rejected lookalike domains (itaglobal.com, broadstreetcorp.com) and
 * cramerinc.com was not used. Roughly 26 Hunter credits for the whole list.
 */

export type AgencyPriorityEntry = {
  priority: number;
  name: string;
  websiteUrl: string;
  /** Why pursue, from the list. */
  why: string;
  /** What to lead the pitch with. */
  leadWith: string;
  /** Already seeded elsewhere: only stamp priority metadata. */
  alreadySeeded: boolean;
};

export const AGENCY_PRIORITY_LIST: readonly AgencyPriorityEntry[] = [
  {
    priority: 1,
    name: "Sparks",
    websiteUrl: "https://www.wearesparks.com",
    why: "Corporate conferences, brand activations, and sports experiences. Their site features Google Cloud Next work and DICK'S at Fanatics Fest.",
    leadWith: "Anthem, then Fan Chant",
    alreadySeeded: true,
  },
  {
    priority: 2,
    name: "Jack Morton Worldwide",
    websiteUrl: "https://jackmorton.com",
    why: "Conference production, brand experiences, and employee engagement. A broad fit for this work.",
    leadWith: "Anthem",
    alreadySeeded: true,
  },
  {
    priority: 3,
    name: "Opus Agency",
    websiteUrl: "https://www.opusagency.com",
    why: "Major corporate and technology events; names Amazon, Google, Microsoft, and Salesforce among its clients.",
    leadWith: "Anthem",
    alreadySeeded: true,
  },
  {
    priority: 4,
    name: "George P. Johnson",
    websiteUrl: "https://www.gpj.com",
    why: "Conference production and experiential marketing, plus sports sponsorship activations.",
    leadWith: "Anthem + Fan Chant",
    alreadySeeded: true,
  },
  {
    priority: 5,
    name: "INVNT",
    websiteUrl: "https://invnt.com",
    why: "Live events and brand storytelling; a good creative context for music sourced from a community.",
    leadWith: "Anthem",
    alreadySeeded: true,
  },
  {
    priority: 6,
    name: "Invision",
    websiteUrl: "https://www.iv.com",
    why: "Corporate storytelling, audience engagement, and live production.",
    leadWith: "Anthem",
    alreadySeeded: false,
  },
  {
    priority: 7,
    name: "Cramer",
    websiteUrl: "https://www.cramer.com",
    why: "B2B conferences, sales kickoffs, and employee events focused on emotional connection.",
    leadWith: "Anthem",
    alreadySeeded: false,
  },
  {
    priority: 8,
    name: "ITA Group",
    websiteUrl: "https://www.itagroup.com",
    why: "Event production, brand storytelling, keynote production, and talent management; incorporates the former Hartmann Studios (hartmannstudios.com).",
    leadWith: "Anthem",
    alreadySeeded: false,
  },
  {
    priority: 9,
    name: "Bishop-McCann",
    websiteUrl: "https://bishopmccann.com",
    why: "Corporate meetings, recognition events, and experiential production, including entertainment.",
    leadWith: "Anthem",
    alreadySeeded: false,
  },
  {
    priority: 10,
    name: "Broadstreet",
    websiteUrl: "https://www.broadstreet.com",
    why: "Combines meetings, employee engagement, communications, and creative content.",
    leadWith: "Anthem",
    alreadySeeded: false,
  },
];

function entry(name: string): AgencyPriorityEntry {
  const found = AGENCY_PRIORITY_LIST.find((e) => e.name === name);
  if (!found) throw new Error(`Unknown agency ${name}`);
  return found;
}

function base(e: AgencyPriorityEntry): Omit<SeedOrgWithContactsInput, "contacts" | "locationCity" | "locationRegion"> {
  return {
    name: e.name,
    websiteUrl: e.websiteUrl,
    locationCountry: "US",
    organizationTypeKey: "event_agency",
    salesInitiative: "booking_agents",
    opportunityTypeKey: "other",
    forceManualQueue: true,
    runPipeline: false,
    manualEventName: "Agency partnership: corporate and brand experiences",
    manualQueueTitle: `${e.name}: priority ${e.priority} experiential-agency partnership (lead with ${e.leadWith})`,
    manualQueueDescription: `Priority ${e.priority} of 10 agencies. ${e.why} Lead with ${e.leadWith}. Pitch Crowdsource Choir as a participatory moment agencies can place inside conferences, kickoffs, and brand activations: the audience writes and performs the piece together. Contacts found with Hunter Domain Search on the agency's own domain.`,
    eventDateEstimate: null,
    eventDateConfidence: "unknown",
  };
}

export const AGENCY_PRIORITY_NEW_SEEDS: SeedOrgWithContactsInput[] = [
  {
    ...base(entry("Invision")),
    locationCity: null,
    locationRegion: null,
    contacts: [
      {
        fullName: "Jill Tanner",
        email: "jill.tanner@iv.com",
        roleTitle: "Chief Experience Officer",
        roleCategory: "events",
        emailVerificationStatus: "risky",
        linkedinUrl: "https://www.linkedin.com/in/jill-tanner-1272467",
        roleDescription:
          "Owns the audience experience at Invision, so the natural first door for a participatory moment. Hunter confidence 75, accept_all domain.",
      },
      {
        fullName: "Amy Jesernig",
        email: "amy.jesernig@iv.com",
        roleTitle: "Business Development Director",
        roleCategory: "sales",
        emailVerificationStatus: "risky",
        linkedinUrl: "https://www.linkedin.com/in/amyjesernig",
        roleDescription:
          "Business development lead at Invision, the doorway for new partnerships. Hunter confidence 67, accept_all domain.",
      },
      {
        fullName: "Angie Smith",
        email: "angie.smith@iv.com",
        roleTitle: "Chief Executive Officer",
        roleCategory: "executive",
        emailVerificationStatus: "risky",
        linkedinUrl: "https://www.linkedin.com/in/angeldov",
        roleDescription: "CEO of Invision. Hunter confidence 84, accept_all domain.",
      },
    ],
  },
  {
    ...base(entry("Cramer")),
    locationCity: "Norwood",
    locationRegion: "MA",
    contacts: [
      {
        fullName: "Mark Wilson",
        email: "mwilson@cramer.com",
        roleTitle: "Executive Creative Director",
        roleCategory: "marketing",
        emailVerificationStatus: "verified_deliverable",
        roleDescription:
          "Executive creative director at Cramer: decides what creative moments go into conferences and sales kickoffs. Hunter confidence 98, verified.",
      },
      {
        fullName: "Steve Johnson",
        email: "sjohnson@cramer.com",
        roleTitle: "Senior Vice President, Creative Services",
        roleCategory: "marketing",
        emailVerificationStatus: "verified_deliverable",
        linkedinUrl: "https://www.linkedin.com/in/steve-johnson-83181a10",
        roleDescription: "SVP of creative services at Cramer. Hunter confidence 96, verified.",
      },
      {
        fullName: "Scott Connolly",
        email: "sconnolly@cramer.com",
        roleTitle: "Executive Vice President",
        roleCategory: "executive",
        emailVerificationStatus: "verified_deliverable",
        linkedinUrl: "https://www.linkedin.com/in/scconnolly",
        roleDescription: "Executive vice president at Cramer. Hunter confidence 99, verified.",
      },
    ],
  },
  {
    ...base(entry("ITA Group")),
    locationCity: "West Des Moines",
    locationRegion: "IA",
    contacts: [
      {
        fullName: "Kate Bowers",
        email: "kbowers@itagroup.com",
        roleTitle: "Director of Events",
        roleCategory: "events",
        emailVerificationStatus: "verified_deliverable",
        linkedinUrl: "https://www.linkedin.com/in/kate-bowers-hmcc-16206241",
        roleDescription:
          "Director of events at ITA Group: runs the live programs where an Anthem moment would sit. Hunter confidence 95, verified.",
      },
      {
        fullName: "Rob Danna",
        email: "rdanna@itagroup.com",
        roleTitle: "Senior Vice President of Sales",
        roleCategory: "sales",
        emailVerificationStatus: "verified_deliverable",
        linkedinUrl: "https://www.linkedin.com/in/robdanna",
        roleDescription: "SVP of sales at ITA Group, who brings new offerings to clients. Hunter confidence 99, verified.",
      },
      {
        fullName: "Sarah Haines",
        email: "shaines@itagroup.com",
        roleTitle: "President",
        roleCategory: "executive",
        emailVerificationStatus: "verified_deliverable",
        linkedinUrl: "https://www.linkedin.com/in/sarah-haines-5607387",
        roleDescription: "President of ITA Group. Hunter confidence 98, verified.",
      },
    ],
  },
  {
    ...base(entry("Bishop-McCann")),
    locationCity: null,
    locationRegion: null,
    contacts: [
      {
        fullName: "Justin Myers",
        email: "jmyers@bishopmccann.com",
        roleTitle: "Vice President, Marketing, Industry & Partner Relations",
        roleCategory: "partnerships",
        emailVerificationStatus: "risky",
        linkedinUrl: "https://www.linkedin.com/in/justin-myers",
        roleDescription:
          "Owns industry and partner relations at Bishop-McCann, the natural door for a new partner. Hunter confidence 81, accept_all domain.",
      },
      {
        fullName: "Dan Nilsen",
        email: "dnilsen@bishopmccann.com",
        roleTitle: "CEO",
        roleCategory: "executive",
        emailVerificationStatus: "risky",
        roleDescription: "CEO of Bishop-McCann. Hunter confidence 80, accept_all domain.",
      },
      {
        fullName: "Rob Adams",
        email: "radams@bishopmccann.com",
        roleTitle: "President",
        roleCategory: "executive",
        emailVerificationStatus: "risky",
        linkedinUrl: "https://www.linkedin.com/in/rob-adams-9834264",
        roleDescription: "President of Bishop-McCann. Hunter confidence 82, accept_all domain.",
      },
    ],
  },
  {
    ...base(entry("Broadstreet")),
    locationCity: null,
    locationRegion: null,
    contacts: [
      {
        fullName: "Mark Baltazar",
        email: "mbaltazar@broadstreet.com",
        roleTitle: "CEO",
        roleCategory: "executive",
        emailVerificationStatus: "verified_deliverable",
        linkedinUrl: "https://www.linkedin.com/in/markbaltazar",
        roleDescription: "CEO of Broadstreet, a small team (Hunter lists five people). Hunter confidence 95, verified.",
      },
      {
        fullName: "Mandy Fernandez",
        email: "mfernandez@broadstreet.com",
        roleTitle: "Producer",
        roleCategory: "events",
        emailVerificationStatus: "valid_format",
        linkedinUrl: "https://www.linkedin.com/in/mandy-fernandez",
        roleDescription:
          "Producer at Broadstreet, close to how meetings and creative content get built. Hunter confidence 95, verification unknown.",
      },
    ],
  },
];
