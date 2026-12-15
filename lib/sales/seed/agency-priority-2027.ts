import type { SeedOrgWithContactsInput } from "@/lib/sales/seed/seed-org-with-contacts";

/**
 * Joel's ranked list of experiential / events / sports-marketing agencies to pursue.
 * First ten (2026-12-14): five already queued (Sparks, INVNT, Opus, Jack Morton, GPJ) only get
 * priority + "lead with" stamped; five new agencies seeded with contacts. Added 11–13
 * (2026-12-15): 160over90, GMR Marketing, Momentum Worldwide for Fan Chant / Rave Choir.
 *
 * Contacts found with Hunter Domain Search on each agency's own domain (smart find:
 * partnerships / sports / events / leadership). "valid" → verified_deliverable; "accept_all"
 * → risky and still sendable. Lookalike domains (itaglobal.com, broadstreetcorp.com) rejected;
 * cramerinc.com not used. Roughly 30 Hunter credits across the whole list.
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
  {
    priority: 11,
    name: "160over90",
    websiteUrl: "https://www.160over90.com",
    why: "Sports and entertainment brand activations. Strong fit for a sponsor-backed Fan Chant and for Rave Choir as owned entertainment.",
    leadWith: "Fan Chant, then Rave Choir",
    alreadySeeded: false,
  },
  {
    priority: 12,
    name: "GMR Marketing",
    websiteUrl: "https://www.gmrmarketing.com",
    why: "Sports sponsorship and experiential marketing. Portfolio includes NFL, NBA All-Star, NCAA Final Four, and Olympic experiences. Lead with Fan Chant for sports sponsors.",
    leadWith: "Fan Chant",
    alreadySeeded: false,
  },
  {
    priority: 13,
    name: "Momentum Worldwide",
    websiteUrl: "https://www.momentumww.com",
    why: "Sports, music, and venue partnerships. Place Fan Chant and Rave Choir inside sponsor and venue programs.",
    leadWith: "Fan Chant and Rave Choir",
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
    manualQueueDescription: `Priority ${e.priority} of ${AGENCY_PRIORITY_LIST.length} agencies. ${e.why} Lead with ${e.leadWith}. Pitch Crowdsource Choir as a participatory moment agencies can place inside conferences, kickoffs, and brand activations: the audience writes and performs the piece together. Contacts found with Hunter Domain Search on the agency's own domain.`,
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
  {
    ...base(entry("160over90")),
    locationCity: null,
    locationRegion: null,
    manualEventName: "Agency partnership: Fan Chant sports activation / Rave Choir",
    manualQueueDescription: `Priority 11 of ${AGENCY_PRIORITY_LIST.length} agencies. Sports and entertainment brand activations. Lead with Fan Chant as a sponsor-backed sports activation, then Rave Choir for entertainment experiences. The crowd writes and performs the piece together. Contacts found with Hunter Domain Search on 160over90.com.`,
    contacts: [
      {
        fullName: "Loni Schallehn",
        email: "lschallehn@160over90.com",
        roleTitle: "Vice President, Global Partnerships",
        roleCategory: "partnerships",
        emailVerificationStatus: "risky",
        linkedinUrl: "https://www.linkedin.com/in/loni-schallehn-55a39630",
        roleDescription:
          "VP of Global Partnerships at 160over90, the first door for a sponsor-backed Fan Chant. Hunter accept_all domain.",
      },
      {
        fullName: "Jeffrey Barash",
        email: "jbarash@160over90.com",
        roleTitle: "Senior Director of Partnerships",
        roleCategory: "partnerships",
        emailVerificationStatus: "risky",
        linkedinUrl: "https://www.linkedin.com/in/jeffrey-barash-92442324",
        roleDescription: "Senior Director of Partnerships at 160over90. Hunter accept_all domain.",
      },
      {
        fullName: "Danielle DeVera",
        email: "ddevera@160over90.com",
        roleTitle: "Vice President, Business Development",
        roleCategory: "sales",
        emailVerificationStatus: "risky",
        roleDescription: "VP of Business Development at 160over90. Hunter accept_all domain.",
      },
    ],
  },
  {
    ...base(entry("GMR Marketing")),
    locationCity: null,
    locationRegion: null,
    manualEventName: "Agency partnership: Fan Chant for sports sponsors",
    manualQueueDescription: `Priority 12 of ${AGENCY_PRIORITY_LIST.length} agencies. Sports sponsorship and experiential marketing (NFL, NBA All-Star, NCAA Final Four, Olympics). Lead with Fan Chant for sports sponsors: a chant the crowd writes and performs. Contacts found with Hunter Domain Search on gmrmarketing.com.`,
    contacts: [
      {
        fullName: "Jessica Giordano",
        email: "jgiordano@gmrmarketing.com",
        roleTitle: "Chief Partnerships Officer",
        roleCategory: "partnerships",
        emailVerificationStatus: "verified_deliverable",
        linkedinUrl: "https://www.linkedin.com/in/jessica-giordano-65466415",
        roleDescription:
          "Chief Partnerships Officer at GMR Marketing, owns how sponsors plug into sports experiences. Hunter verified.",
      },
      {
        fullName: "Stacey Gamble",
        email: "sgamble@gmrmarketing.com",
        roleTitle: "Vice President, Partnerships",
        roleCategory: "partnerships",
        emailVerificationStatus: "verified_deliverable",
        linkedinUrl: "https://www.linkedin.com/in/staceygamble",
        roleDescription: "VP of Partnerships at GMR Marketing. Hunter verified.",
      },
      {
        fullName: "Gerard Littlejohn",
        email: "glittlejohn@gmrmarketing.com",
        roleTitle: "Vice President of Partnerships",
        roleCategory: "partnerships",
        emailVerificationStatus: "verified_deliverable",
        linkedinUrl: "https://www.linkedin.com/in/gerardlittlejohn",
        roleDescription: "VP of Partnerships at GMR Marketing. Hunter verified.",
      },
    ],
  },
  {
    ...base(entry("Momentum Worldwide")),
    locationCity: null,
    locationRegion: null,
    manualEventName: "Agency partnership: Fan Chant and Rave Choir in sports, music, venues",
    manualQueueDescription: `Priority 13 of ${AGENCY_PRIORITY_LIST.length} agencies. Sports, music, and venue partnerships. Lead with Fan Chant and Rave Choir as participatory moments inside sponsor and venue programs. Contacts found with Hunter Domain Search on momentumww.com.`,
    contacts: [
      {
        fullName: "Brian Robinson",
        email: "brian.robinson@momentumww.com",
        roleTitle: "Director, Sports Partnerships",
        roleCategory: "partnerships",
        emailVerificationStatus: "valid_format",
        roleDescription:
          "Director of Sports Partnerships at Momentum Worldwide, the natural door for Fan Chant in sports. Hunter verification unknown.",
      },
      {
        fullName: "Jared Wall",
        email: "jared.wall@momentumww.com",
        roleTitle: "Vice President of Sponsorship",
        roleCategory: "partnerships",
        emailVerificationStatus: "risky",
        linkedinUrl: "https://www.linkedin.com/in/jared-wall-03374814",
        roleDescription: "VP of Sponsorship at Momentum Worldwide. Hunter accept_all domain.",
      },
      {
        fullName: "Meghann Hickson",
        email: "meghann.hickson@momentumww.com",
        roleTitle: "Director of Experiential Production",
        roleCategory: "events",
        emailVerificationStatus: "risky",
        roleDescription:
          "Director of Experiential Production at Momentum Worldwide, close to how live moments get built. Hunter accept_all domain.",
      },
    ],
  },
];
