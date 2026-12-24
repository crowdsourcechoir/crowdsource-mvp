import { buildConferenceDefaultEmail } from "@/lib/sales/outreach/conference-voice";

export const LEADA_WEEK52_FLAG = "leadaWeek52Seeded";
export const LEADA_WEEK52_SOURCE = "leada-leads-all.csv";

export type LeadaLane = "conference" | "partnership";

export type LeadaContactSpec = {
  fullName: string;
  roleTitle: string;
  email: string | null;
  emailVerificationStatus: "valid_format" | "unverified";
  linkedinUrl?: string | null;
  roleDescription: string;
};

export type LeadaLeadSpec = {
  leadaId: string;
  name: string;
  alternateNames: readonly string[];
  websiteUrl: string;
  locationCity: string | null;
  locationRegion: string | null;
  organizationTypeKey: string;
  salesInitiative: "conferences_associations" | "tech_conferences" | "entertainment_media" | "festivals";
  opportunityTypeKey: string;
  lane: LeadaLane;
  priority: "High" | "Medium";
  dailyOrder: number;
  eventName: string;
  eventDateEstimate: string | null;
  eventDateConfidence: "confirmed" | "estimated" | "unknown";
  title: string;
  description: string;
  suggestedAnthemFee: number;
  contact: LeadaContactSpec | null;
  openingReason: string;
  fitReason: string;
};

export const LEADA_WEEK52_LEADS: readonly LeadaLeadSpec[] = [
  {
    leadaId: "LDA-CRO-2026W52-003",
    name: "FASHION by Informa",
    alternateNames: ["Fashion by Informa"],
    websiteUrl: "https://www.fashionbyinforma.com",
    locationCity: "New York",
    locationRegion: "NY",
    organizationTypeKey: "conference",
    salesInitiative: "conferences_associations",
    opportunityTypeKey: "annual_conference",
    lane: "conference",
    priority: "High",
    dailyOrder: 1,
    eventName: "Fashion Innovation Summit",
    eventDateEstimate: "2027-02-06",
    eventDateConfidence: "confirmed",
    title: "Fashion Innovation Summit 2027 — New York (Feb 6) participatory anthem",
    description:
      "Inaugural Fashion Innovation Summit, Saturday, February 6, 2027, at Convene 30 Hudson Yards, New York, co-hosted with Fashionology. FASHION by Informa also runs 2027 marketplace weeks in New York, Las Vegas, and Nashville. Emilie Lewis is Vice President of Events. Source: https://www.globenewswire.com/news-release/2026/12/09/3418749/0/en/fashion-by-informa-unveils-2027-calendar-including-two-brand-new-summits-built-to-power-the-industry-s-next-chapter.html",
    suggestedAnthemFee: 25_000,
    contact: {
      fullName: "Emilie Lewis",
      roleTitle: "Vice President of Events, Las Vegas and Nashville marketplaces",
      email: "emilie.lewis@informa.com",
      emailVerificationStatus: "valid_format",
      roleDescription:
        "Vice President of Events at FASHION by Informa. The December 10, 2026 announcement expanded her role across New York, Las Vegas, and Nashville. Email came from the Leada import. Hunter could not verify it because the account is restricted.",
    },
    openingReason:
      "The Fashion Innovation Summit is built around innovation, education, and community, which is the same ground a shared live moment sits on.",
    fitReason:
      "Imagine inviting attendees to share ideas about where fashion is headed through an online Song Garden before the summit. We'd turn those contributions into an original anthem that everyone sings together in a signature live experience.",
  },
  {
    leadaId: "LDA-CRO-2026W52-001",
    name: "Capital Group",
    alternateNames: [],
    websiteUrl: "https://www.capitalgroup.com",
    locationCity: "Los Angeles",
    locationRegion: "CA",
    organizationTypeKey: "corporation",
    salesInitiative: "entertainment_media",
    opportunityTypeKey: "other",
    lane: "partnership",
    priority: "High",
    dailyOrder: 2,
    eventName: "Capital Group client events",
    eventDateEstimate: null,
    eventDateConfidence: "unknown",
    title: "Capital Group — experiential client events participatory anthem",
    description:
      "Ajith Krishnankutty was elevated to Director of Experiential Marketing at Capital Group. Announced December 21, 2026. He leads client experience across event strategy. Source: https://www.exchange4media.com/people-movement-news/ajith-krishnankutty-takes-on-role-of-director-experiential-marketing-at-capital-group-161519.html",
    suggestedAnthemFee: 25_000,
    contact: {
      fullName: "Ajith Krishnankutty",
      roleTitle: "Director of Experiential Marketing",
      email: null,
      emailVerificationStatus: "unverified",
      linkedinUrl: "https://www.linkedin.com/in/ajith-krishnankutty-212ab510",
      roleDescription:
        "Director of Experiential Marketing at Capital Group, elevated from Head of Experiential Marketing. No email was published in the announcement. Hunter could not search because the account is restricted, so no address was guessed.",
    },
    openingReason:
      "Capital Group's client events are rooms that already gather people around a shared experience.",
    fitReason:
      "Imagine inviting guests to contribute a line or a voice ahead of the gathering, then performing that original piece together in the room.",
  },
  {
    leadaId: "LDA-CRO-2026W52-002",
    name: "The University of Texas at San Antonio",
    alternateNames: ["UT San Antonio", "UTSA"],
    websiteUrl: "https://www.utsa.edu",
    locationCity: "San Antonio",
    locationRegion: "TX",
    organizationTypeKey: "university",
    salesInitiative: "conferences_associations",
    opportunityTypeKey: "other",
    lane: "conference",
    priority: "High",
    dailyOrder: 3,
    eventName: "UT San Antonio presidential events",
    eventDateEstimate: "2027-01-11",
    eventDateConfidence: "confirmed",
    title: "UT San Antonio — presidential special events participatory anthem",
    description:
      "Jennifer Almquist becomes vice president for presidential initiatives and chief of staff on January 11, 2027. The office includes special events and protocol. This is a university leadership lead. Source: https://news.utsa.edu/2026/12/ut-san-antonio-names-new-vice-president-for-presidential-initiatives-and-chief-of-staff/",
    suggestedAnthemFee: 15_000,
    contact: {
      fullName: "Jennifer Almquist",
      roleTitle: "Vice President for Presidential Initiatives and Chief of Staff",
      email: null,
      emailVerificationStatus: "unverified",
      linkedinUrl: "https://www.linkedin.com/in/jenniferalmquist",
      roleDescription:
        "Incoming vice president for presidential initiatives and chief of staff at UT San Antonio, starting January 11, 2027. The announcement does not publish her email. Hunter could not search because the account is restricted, so no address was guessed.",
    },
    openingReason:
      "Presidential events and campus gatherings are rooms where a shared live moment can belong.",
    fitReason:
      "Imagine inviting the campus community to contribute voices and ideas ahead of a gathering, then performing an original anthem together.",
  },
  {
    leadaId: "LDA-CRO-2026W52-004",
    name: "Phenom",
    alternateNames: ["IAMPHENOM", "Phenom People"],
    websiteUrl: "https://www.phenom.com",
    locationCity: "Philadelphia",
    locationRegion: "PA",
    organizationTypeKey: "conference",
    salesInitiative: "tech_conferences",
    opportunityTypeKey: "annual_conference",
    lane: "conference",
    priority: "Medium",
    dailyOrder: 4,
    eventName: "IAMPHENOM 2027",
    eventDateEstimate: "2027-04-20",
    eventDateConfidence: "confirmed",
    title: "IAMPHENOM 2027 — Philadelphia (Apr 20–22) participatory anthem",
    description:
      "IAMPHENOM 2027, April 20–22, 2027, at the Pennsylvania Convention Center, Philadelphia. 3,000+ attendees, 100+ speakers, 75+ sessions. Source: https://www.iamphenom.com/",
    suggestedAnthemFee: 25_000,
    contact: null,
    openingReason:
      "IAMPHENOM brings HR leaders together around applied AI and the future of work, and a room that size can do more than listen.",
    fitReason:
      "Imagine inviting attendees to share what they are learning about hiring, development, and retention through an online Song Garden before the conference. We'd turn those contributions into an original anthem that everyone sings together in a signature live experience.",
  },
  {
    leadaId: "LDA-CRO-2026W52-005",
    name: "Ai4",
    alternateNames: ["Ai4 2027"],
    websiteUrl: "https://ai4.com",
    locationCity: "Las Vegas",
    locationRegion: "NV",
    organizationTypeKey: "conference",
    salesInitiative: "tech_conferences",
    opportunityTypeKey: "annual_conference",
    lane: "conference",
    priority: "Medium",
    dailyOrder: 5,
    eventName: "Ai4 2027",
    eventDateEstimate: "2027-08-02",
    eventDateConfidence: "confirmed",
    title: "Ai4 2027 — Las Vegas (Aug 2–5) participatory anthem",
    description:
      "Ai4 2027, August 2–5, 2027, at The Venetian, Las Vegas. Source: https://ai4.com/",
    suggestedAnthemFee: 30_000,
    contact: null,
    openingReason:
      "Ai4 gathers people working on applied AI, and the main stage is a natural place for a shared moment.",
    fitReason:
      "Imagine inviting attendees to share predictions and ideas through an online Song Garden before the conference. We'd turn those contributions into an original anthem that everyone sings together in a signature live experience.",
  },
  {
    leadaId: "LDA-CRO-2026W52-006",
    name: "Clinisys",
    alternateNames: ["Clinisys Customer Summit"],
    websiteUrl: "https://www.clinisys.com",
    locationCity: "Houston",
    locationRegion: "TX",
    organizationTypeKey: "conference",
    salesInitiative: "conferences_associations",
    opportunityTypeKey: "annual_conference",
    lane: "conference",
    priority: "Medium",
    dailyOrder: 6,
    eventName: "Clinisys Customer Summit 2027",
    eventDateEstimate: "2027-04-12",
    eventDateConfidence: "confirmed",
    title: "Clinisys Customer Summit 2027 — Houston (Apr 12–14) participatory anthem",
    description:
      "Clinisys Customer Summit 2027, April 12–14, 2027, at The Westin Galleria Houston. Source: https://www.clinisys.com/us/en/events/clinisys-customer-summit-ccs-2027/",
    suggestedAnthemFee: 20_000,
    contact: null,
    openingReason:
      "The Clinisys Customer Summit brings laboratory leaders and customers together, and a customer community is a natural fit for a shared live moment.",
    fitReason:
      "Imagine inviting attendees to share ideas from their labs through an online Song Garden before the summit. We'd turn those contributions into an original anthem that everyone sings together in a signature live experience.",
  },
  {
    leadaId: "LDA-CRO-2026W52-011",
    name: "Gaylord Rockies Resort & Convention Center",
    alternateNames: ["Gaylord Rockies"],
    websiteUrl: "https://www.gaylordrockies.com",
    locationCity: "Aurora",
    locationRegion: "CO",
    organizationTypeKey: "venue",
    salesInitiative: "entertainment_media",
    opportunityTypeKey: "other",
    lane: "partnership",
    priority: "Medium",
    dailyOrder: 7,
    eventName: "Gaylord Rockies conventions and special events",
    eventDateEstimate: null,
    eventDateConfidence: "unknown",
    title: "Gaylord Rockies — convention and special-event participatory anthem",
    description:
      "Gaylord Rockies Resort & Convention Center in Aurora, Colorado. Special events and entertainment programming for conventions and resort gatherings. Leada trigger: expansion announced December 1, 2026.",
    suggestedAnthemFee: 20_000,
    contact: null,
    openingReason:
      "Gaylord Rockies hosts conventions and special events where the room can become part of the show.",
    fitReason:
      "Imagine a convention or special event where guests contribute ahead of time, then perform an original piece together.",
  },
  {
    leadaId: "LDA-CRO-2026W52-012",
    name: "Electric Forest",
    alternateNames: ["Electric Forest Festival"],
    websiteUrl: "https://www.electricforestfestival.com",
    locationCity: "Rothbury",
    locationRegion: "MI",
    organizationTypeKey: "festival",
    salesInitiative: "festivals",
    opportunityTypeKey: "other",
    lane: "partnership",
    priority: "Medium",
    dailyOrder: 8,
    eventName: "Electric Forest 2027",
    eventDateEstimate: null,
    eventDateConfidence: "unknown",
    title: "Electric Forest 2027 — participatory anthem",
    description:
      "Electric Forest 2027 lineup announced for Rothbury, Michigan. A festival built around a communal crowd. Source: https://oceanacountypress.com/2026/12/08/electric-forest-announces-2027-lineup/",
    suggestedAnthemFee: 20_000,
    contact: null,
    openingReason:
      "Electric Forest is built around a crowd that already participates.",
    fitReason:
      "Imagine inviting the Forest family to contribute voices and ideas ahead of the weekend, then performing an original piece together on the grounds.",
  },
  {
    leadaId: "LDA-CRO-2026W52-007",
    name: "Pilgrimage Music & Cultural Festival",
    alternateNames: ["Pilgrimage Festival"],
    websiteUrl: "https://www.pilgrimagefestival.com",
    locationCity: "Franklin",
    locationRegion: "TN",
    organizationTypeKey: "festival",
    salesInitiative: "festivals",
    opportunityTypeKey: "other",
    lane: "partnership",
    priority: "Medium",
    dailyOrder: 9,
    eventName: "Pilgrimage 2027",
    eventDateEstimate: "2027-04-10",
    eventDateConfidence: "confirmed",
    title: "Pilgrimage 2027 — Franklin (Apr 10–11) participatory anthem",
    description:
      "Pilgrimage Music & Cultural Festival 2027, April 10–11, at The Park at Harlinsdale Farm in Franklin, Tennessee. Source: https://www.williamsonherald.com/news/local_news/pilgrimage-music-cultural-festival-announces-2027-lineup-led-by-post-malone-megan-moroney/article_f1a37fda-fe09-46de-8ac2-7917f5fffacf.html",
    suggestedAnthemFee: 20_000,
    contact: null,
    openingReason:
      "Pilgrimage is a festival weekend built around music, food, and a shared crowd.",
    fitReason:
      "Imagine inviting festivalgoers to contribute a line or a voice ahead of the weekend, then performing an original piece together between the sets.",
  },
  {
    leadaId: "LDA-CRO-2026W52-008",
    name: "Ladders",
    alternateNames: ["The Ladders"],
    websiteUrl: "https://www.theladders.com",
    locationCity: null,
    locationRegion: null,
    organizationTypeKey: "corporation",
    salesInitiative: "entertainment_media",
    opportunityTypeKey: "other",
    lane: "partnership",
    priority: "Medium",
    dailyOrder: 10,
    eventName: "Ladders events",
    eventDateEstimate: null,
    eventDateConfidence: "unknown",
    title: "Ladders — events participatory anthem",
    description:
      "Ladders is hiring a Vice President of Events. No named events leader was in the Leada file. Source: https://eventmarketingpartners.com/vice-president-of-events-ladders/",
    suggestedAnthemFee: 15_000,
    contact: null,
    openingReason:
      "A new events leader is choosing formats for the rooms Ladders gathers.",
    fitReason:
      "Imagine inviting guests to contribute ahead of an event, then performing an original piece together in the room.",
  },
  {
    leadaId: "LDA-CRO-2026W52-010",
    name: "Factory",
    alternateNames: ["Factory AI", "factory.ai"],
    websiteUrl: "https://factory.ai",
    locationCity: "New York",
    locationRegion: "NY",
    organizationTypeKey: "corporation",
    salesInitiative: "tech_conferences",
    opportunityTypeKey: "other",
    lane: "partnership",
    priority: "Medium",
    dailyOrder: 11,
    eventName: "Factory sales kickoff and company gatherings",
    eventDateEstimate: null,
    eventDateConfidence: "unknown",
    title: "Factory — company gatherings participatory anthem",
    description:
      "Factory is hiring a Global Head of Events for sales kickoff, President's Club, and company gatherings. No named events leader was in the Leada file.",
    suggestedAnthemFee: 15_000,
    contact: null,
    openingReason:
      "Sales kickoff and company gatherings are rooms that can do more than sit through another speaker.",
    fitReason:
      "Imagine inviting the team to contribute ahead of the gathering, then performing an original piece together.",
  },
  {
    leadaId: "LDA-CRO-2026W52-009",
    name: "Cognition",
    alternateNames: ["Cognition AI"],
    websiteUrl: "https://cognition.ai",
    locationCity: null,
    locationRegion: null,
    organizationTypeKey: "corporation",
    salesInitiative: "tech_conferences",
    opportunityTypeKey: "other",
    lane: "partnership",
    priority: "Medium",
    dailyOrder: 12,
    eventName: "Cognition offsites and all-hands",
    eventDateEstimate: null,
    eventDateConfidence: "unknown",
    title: "Cognition — offsites and all-hands participatory anthem",
    description:
      "Cognition is hiring a first Head of Global Events for offsites and all-hands. No named events leader was in the Leada file.",
    suggestedAnthemFee: 15_000,
    contact: null,
    openingReason:
      "Offsites and all-hands are rooms where a shared moment can land.",
    fitReason:
      "Imagine inviting the team to contribute ahead of the gathering, then performing an original piece together.",
  },
];

export function buildLeadaDraft(lead: LeadaLeadSpec, contactFullName: string): { subject: string; body: string } {
  const firstName = contactFullName.trim().split(/\s+/)[0] || "there";
  if (lead.lane === "conference" && lead.opportunityTypeKey === "annual_conference") {
    return buildConferenceDefaultEmail({
      firstName,
      event: lead.eventName,
      organizationName: lead.name,
      openingReason: lead.openingReason,
      fitReason: lead.fitReason,
    });
  }
  return {
    subject: `Crowdsource Choir + ${lead.eventName}`,
    body: [
      `Hi ${firstName},`,
      "",
      "I'm Joel DeJong, founder of Crowdsource Choir. We turn a live audience into the choir: people contribute their voices, then the room performs an original piece together.",
      "",
      lead.openingReason,
      "",
      lead.fitReason,
      "",
      "www.crowdsourcechoir.com",
      "",
      "Are you the right person to connect with about this?",
      "",
      "Best,",
      "Joel",
    ].join("\n"),
  };
}

export function leadMatchesExistingName(lead: LeadaLeadSpec, organizationName: string): boolean {
  const needle = organizationName.trim().toLowerCase();
  if (!needle) return false;
  if (lead.name.trim().toLowerCase() === needle) return true;
  return lead.alternateNames.some((name) => name.trim().toLowerCase() === needle);
}
