import type { SeedOrgWithContactsInput } from "@/lib/sales/seed/seed-org-with-contacts";

/**
 * Destination management companies and association management companies.
 * Experiential agencies already sit in the booking-agents queue.
 * These two channels were empty.
 *
 * Hunter credits for this batch: 1473.5 → 1489 (domain searches, Email Finder, Verifier).
 * eventexperience.com is catch-all. PRA, Smithbucklin, and Kellen named addresses verified deliverable.
 */

export type PartnerChannel = "dmc" | "amc";

export type PartnerChannelContact = {
  fullName: string;
  email: string;
  roleTitle: string;
  roleCategory: string;
  roleDescription: string;
  emailVerificationStatus: "verified_deliverable" | "risky";
  linkedinUrl?: string;
  primary?: boolean;
};

export type PartnerChannelSeed = SeedOrgWithContactsInput & {
  channel: PartnerChannel;
  primaryEmail: string;
  contacts: PartnerChannelContact[];
};

export const PARTNER_CHANNEL_SEEDS: readonly PartnerChannelSeed[] = [
  {
    channel: "dmc",
    name: "Event Experience",
    websiteUrl: "https://www.eventexperience.com",
    locationCity: "Seattle",
    locationRegion: "WA",
    locationCountry: "US",
    organizationTypeKey: "event_agency",
    salesInitiative: "booking_agents",
    opportunityTypeKey: "other",
    forceManualQueue: true,
    runPipeline: false,
    primaryEmail: "michelle@eventexperience.com",
    manualEventName: "Client events — Crowdsource Choir",
    manualQueueTitle: "Event Experience — DMC partnership",
    manualQueueDescription:
      "Seattle destination management company and event production agency, founded in 2001. Plans corporate events, incentive trips, galas, and destination experiences across Seattle, Portland, Spokane, and the Pacific Northwest, including entertainment. Clients include Amazon and Fred Hutch. They can recommend and book Crowdsource Choir as part of a client's event. Team page: https://www.eventexperience.com/about/. Office 206-878-2322. hello@eventexperience.com. eventexperience.com is catch-all.",
    contacts: [
      {
        fullName: "Michelle Couch",
        email: "michelle@eventexperience.com",
        roleTitle: "President, DMCP",
        roleCategory: "executive",
        emailVerificationStatus: "risky",
        linkedinUrl: "https://www.linkedin.com/in/michelle-couch-dmcp-59903114",
        primary: true,
        roleDescription:
          "Founded Event Experience in 2001. President and certified Destination Management Professional. The about page lists this title; Hunter's older title was Event Coordinator. Email Finder on the domain search, then Verifier accept_all, score 78.",
      },
      {
        fullName: "Josh Couch",
        email: "josh@eventexperience.com",
        roleTitle: "Vice President",
        roleCategory: "executive",
        emailVerificationStatus: "risky",
        linkedinUrl: "https://www.linkedin.com/in/josh-couch-34a23315",
        roleDescription:
          "Vice President. The about page lists this title; Hunter's older title was Business Development Manager. Verifier accept_all, score 81.",
      },
      {
        fullName: "Jimmie Galaites",
        email: "jimmie@eventexperience.com",
        roleTitle: "Creative Director",
        roleCategory: "creative",
        emailVerificationStatus: "risky",
        roleDescription:
          "Creative Director. Designs event entertainment concepts. Hunter Email Finder found jimmie@eventexperience.com; Verifier accept_all, score 73.",
      },
    ],
  },
  {
    channel: "dmc",
    name: "PRA",
    websiteUrl: "https://pra.com",
    locationCity: "Chicago",
    locationRegion: "IL",
    locationCountry: "US",
    organizationTypeKey: "event_agency",
    salesInitiative: "booking_agents",
    opportunityTypeKey: "other",
    forceManualQueue: true,
    runPipeline: false,
    primaryEmail: "ariane.coldiron@pra.com",
    manualEventName: "Client events — Crowdsource Choir",
    manualQueueTitle: "PRA — DMC partnership",
    manualQueueDescription:
      "National destination management company (formerly AlliedPRA) for business events, incentives, and destination experiences. Several executives work from the Chicago office. They can recommend and book Crowdsource Choir inside a client's program. Leadership page, with these addresses printed: https://pra.com/about-us/leadership",
    contacts: [
      {
        fullName: "Ariane Coldiron",
        email: "ariane.coldiron@pra.com",
        roleTitle: "Chief Executive Officer",
        roleCategory: "executive",
        emailVerificationStatus: "verified_deliverable",
        primary: true,
        roleDescription:
          "CEO of PRA. Background includes corporate events at Production Resource Group and brand experience at Freeman. Address printed on the leadership page. Verifier valid, score 100.",
      },
      {
        fullName: "Laurie Knapp",
        email: "laurie.knapp@pra.com",
        roleTitle: "Chief Growth Officer",
        roleCategory: "partnerships",
        emailVerificationStatus: "verified_deliverable",
        roleDescription:
          "Chief Growth Officer. Joined as EVP of Global Sales and Marketing. Address printed on the leadership page. Verifier valid, score 100.",
      },
      {
        fullName: "Danielle Cirami-Gillis",
        email: "danielle.gillis@pra.com",
        roleTitle: "Senior Vice President, Strategic Partnerships",
        roleCategory: "partnerships",
        emailVerificationStatus: "verified_deliverable",
        roleDescription:
          "SVP of Strategic Partnerships. Activates partnerships across PRA's event platforms and sells as a growth lead. Address printed on the leadership page as danielle.gillis@pra.com. Verifier valid, score 100.",
      },
    ],
  },
  {
    channel: "amc",
    name: "Smithbucklin",
    websiteUrl: "https://smithbucklin.com",
    locationCity: "Chicago",
    locationRegion: "IL",
    locationCountry: "US",
    organizationTypeKey: "event_agency",
    salesInitiative: "booking_agents",
    opportunityTypeKey: "other",
    forceManualQueue: true,
    runPipeline: false,
    primaryEmail: "jcalore@smithbucklin.com",
    manualEventName: "Association conferences — Anthem Experience",
    manualQueueTitle: "Smithbucklin — association management partnership",
    manualQueueDescription:
      "Association management company in Chicago, with a meetings practice and 360 Live Media for association events. They manage many associations and can introduce an Anthem Experience across those conferences and member communities. Event services lead is Jeff Calore. Association management is led by co-presidents Stephanie Yanecek and Jeremy Van Ek.",
    contacts: [
      {
        fullName: "Jeff Calore",
        email: "jcalore@smithbucklin.com",
        roleTitle: "Senior Vice President, Event Services",
        roleCategory: "partnerships",
        emailVerificationStatus: "verified_deliverable",
        primary: true,
        roleDescription:
          "Senior Vice President, Event Services, on the Smithbucklin leadership page. Owns meetings and events across client associations. Hunter Email Finder, then Verifier valid, score 100.",
      },
      {
        fullName: "Stephanie Yanecek",
        email: "syanecek@smithbucklin.com",
        roleTitle: "Co-President, Association Management",
        roleCategory: "executive",
        emailVerificationStatus: "verified_deliverable",
        roleDescription:
          "Co-President of Association Management, announced November 2026. Leads the core association client teams. Hunter Email Finder, then Verifier valid, score 92.",
      },
      {
        fullName: "Matt Sanderson",
        email: "msanderson@smithbucklin.com",
        roleTitle: "President and Chief Executive Officer",
        roleCategory: "executive",
        emailVerificationStatus: "verified_deliverable",
        roleDescription:
          "President and CEO. Hunter domain search, then Verifier valid, score 100.",
      },
    ],
  },
  {
    channel: "amc",
    name: "Kellen",
    websiteUrl: "https://kellencompany.com",
    locationCountry: "US",
    organizationTypeKey: "event_agency",
    salesInitiative: "booking_agents",
    opportunityTypeKey: "other",
    forceManualQueue: true,
    runPipeline: false,
    primaryEmail: "btaylor@kellencompany.com",
    manualEventName: "Association conferences — Anthem Experience",
    manualQueueTitle: "Kellen — association management partnership",
    manualQueueDescription:
      "Association management company serving trade and professional associations, including meeting planning. They can introduce an Anthem Experience across the conferences and member communities they manage. Meetings lead is Betty Taylor. President is Molly Alton Mullins. Revenue and partnerships sit with Bryan White.",
    contacts: [
      {
        fullName: "Betty Taylor",
        email: "btaylor@kellencompany.com",
        roleTitle: "Vice President, Meetings and Expositions",
        roleCategory: "partnerships",
        emailVerificationStatus: "verified_deliverable",
        primary: true,
        roleDescription:
          "Vice President of Meetings and Expositions. Leads planning and execution of client meetings, conferences, and trade shows. Listed on kellencompany.com/our-people/. Hunter Email Finder, then Verifier valid, score 100.",
      },
      {
        fullName: "Molly Alton Mullins",
        email: "mmullins@kellencompany.com",
        roleTitle: "President",
        roleCategory: "executive",
        emailVerificationStatus: "verified_deliverable",
        roleDescription:
          "President. The people page uses this title; Hunter's older title was Executive Vice President. Verifier valid, score 100.",
      },
      {
        fullName: "Bryan White",
        email: "bwhite@kellencompany.com",
        roleTitle: "Executive Vice President, Revenue and Growth",
        roleCategory: "partnerships",
        emailVerificationStatus: "verified_deliverable",
        roleDescription:
          "EVP, Revenue and Growth. Leads business development, market expansion, and strategic partnerships, and still serves association clients. Hunter Email Finder, then Verifier valid, score 92.",
      },
    ],
  },
  {
    channel: "amc",
    name: "Association Management Center",
    websiteUrl: "https://connect2amc.com",
    locationCity: "Schaumburg",
    locationRegion: "IL",
    locationCountry: "US",
    organizationTypeKey: "event_agency",
    salesInitiative: "booking_agents",
    opportunityTypeKey: "other",
    forceManualQueue: true,
    runPipeline: false,
    primaryEmail: "cbagnasco@connect2amc.com",
    manualEventName: "Association conferences — Anthem Experience",
    manualQueueTitle: "Association Management Center — association management partnership",
    manualQueueDescription:
      "Association management company in Schaumburg, with a Chicago office. Serves national and international associations and runs their conferences through a strategic events team. They can introduce an Anthem Experience across those client meetings. Events lead is Colleen Bagnasco. CEO is Steve Smith. Business development is Mike Norbut.",
    contacts: [
      {
        fullName: "Colleen Bagnasco",
        email: "cbagnasco@connect2amc.com",
        roleTitle: "Vice President of Strategic Event Management",
        roleCategory: "partnerships",
        emailVerificationStatus: "verified_deliverable",
        primary: true,
        roleDescription:
          "Leads strategy and delivery of events for AMC's association clients, with P&L for the meetings team. Hunter Email Finder, then Verifier valid, score 100.",
      },
      {
        fullName: "Steve Smith",
        email: "ssmith@connect2amc.com",
        roleTitle: "Chief Executive Officer and Managing Partner",
        roleCategory: "executive",
        emailVerificationStatus: "verified_deliverable",
        roleDescription:
          "CEO and managing partner. Hunter Email Finder, then Verifier valid, score 100.",
      },
      {
        fullName: "Mike Norbut",
        email: "mnorbut@connect2amc.com",
        roleTitle: "Vice President of Business Development",
        roleCategory: "partnerships",
        emailVerificationStatus: "verified_deliverable",
        roleDescription:
          "Vice President of Business Development. The doorway for a new program across client associations. Hunter Email Finder, then Verifier valid, score 100.",
      },
    ],
  },
];

export function partnerChannelDraft(
  channel: PartnerChannel,
  contactFullName: string,
  orgName: string
): { subject: string; body: string } {
  const firstName = contactFullName.trim().split(/\s+/)[0] || "there";
  if (channel === "dmc") {
    return {
      subject: `Crowdsource Choir for ${orgName} clients`,
      body: [
        `Hi ${firstName},`,
        "",
        "I'm Joel DeJong, founder of Crowdsource Choir in Seattle. We turn a live audience into the choir: people contribute their voices, then the room performs the piece together.",
        "",
        `${orgName} plans events for clients. I'd like to be someone you can recommend and book when a conference, meeting, retreat, gala, or celebration needs a moment the audience creates. Anthem is the signature experience.`,
        "",
        "www.crowdsourcechoir.com",
        "",
        "If that fits the programs you produce, I'd love a short call.",
        "",
        `Thanks, ${firstName}!`,
        "",
        "Best,",
        "Joel",
      ].join("\n"),
    };
  }
  return {
    subject: "An Anthem Experience for your association conferences",
    body: [
      `Hi ${firstName},`,
      "",
      "I'm Joel DeJong, founder of Crowdsource Choir. We turn a live audience into the choir: people contribute their voices, then the room performs an original piece together.",
      "",
      `${orgName} manages associations and their gatherings. I'd like to explore an Anthem Experience across the conferences and member communities you serve, so a meeting has a moment the members create together.`,
      "",
      "www.crowdsourcechoir.com",
      "",
      "If that's a conversation worth having, I'd love a short call.",
      "",
      `Thanks, ${firstName}!`,
      "",
      "Best,",
      "Joel",
    ].join("\n"),
  };
}
