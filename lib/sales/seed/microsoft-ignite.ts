import type { SeedOrgWithContactsInput } from "@/lib/sales/seed/seed-org-with-contacts";

/**
 * Microsoft Ignite 2027, San Francisco, November 16–19, 2027 (Moscone Center per the SF Travel
 * convention calendar). The home page lists featured speakers such as Satya Nadella and Scott
 * Guthrie. They are on stage, not buying, so they are deliberately not contacts here.
 *
 * The three people run the event: the Microsoft Global Events team. Titles come from LinkedIn
 * and the Ignite 2026 production posts. Addresses came from Hunter Email Finder on
 * microsoft.com and were checked with Hunter Verifier (valid / deliverable on 2026-12-14).
 * Microsoft aliases are first name plus last initial, so the pattern is not guessable for everyone.
 */
export const MICROSOFT_IGNITE_SEED: SeedOrgWithContactsInput = {
  name: "Microsoft Ignite",
  websiteUrl: "https://ignite.microsoft.com/en-US/home",
  locationCity: "San Francisco",
  locationRegion: "CA",
  locationCountry: "US",
  organizationTypeKey: "conference",
  salesInitiative: "tech_conferences",
  opportunityTypeKey: "annual_conference",
  forceManualQueue: true,
  runPipeline: false,
  manualEventName: "Microsoft Ignite 2027",
  manualQueueTitle: "Microsoft Ignite 2027 — San Francisco (Nov 16–19) participatory anthem",
  manualQueueDescription:
    "Microsoft's flagship technology conference returns to San Francisco November 16–19, 2027 (Moscone Center). Ignite 2026 drew 20,000+ in person and 200,000+ online across 5 venues, with community activations, a keynote design, and hub experiences. Microsoft Global Events runs it: Vivian Eickhoff (GM, Event Production & Studios), Olga Lymberis (GM, Global Event Strategy, Content and Creative), and Angie Hopkins (Director, In-Person Experiences). Libby Opsahl (Director, Global Events) leads Ignite experience strategy and has no address on file yet. The featured speakers on the Ignite site, including Satya Nadella, are on stage and are not contacts. Event site: https://ignite.microsoft.com/en-US/home",
  eventDateEstimate: "2027-11-16",
  eventDateConfidence: "confirmed",
  contacts: [
    {
      fullName: "Vivian Eickhoff",
      email: "viviane@microsoft.com",
      roleTitle: "General Manager, Event Production & Studios, Global Events",
      roleCategory: "events",
      emailVerificationStatus: "verified_deliverable",
      roleDescription:
        "Leads the Event Production & Studios team that produced Microsoft Ignite (20,000+ in person, 200,000 online, 5 venues). Also GM of the Audience Strategy team. At Microsoft since 1997 and with Ignite since it launched. Owns keynote design, production, and on-site delivery, so she is the person who could place a live crowd moment inside the show.",
    },
    {
      fullName: "Olga Lymberis",
      email: "olgal@microsoft.com",
      roleTitle: "General Manager, Global Event Strategy, Content and Creative",
      roleCategory: "events",
      emailVerificationStatus: "verified_deliverable",
      roleDescription:
        "Leads global strategy, content, and creative for Microsoft's Commercial Cloud events portfolio, including Ignite. Shapes how product narratives, customer stories, and immersive experiences come together. Vivian Eickhoff's co-lead (\"two in a box\"), so the natural second voice on any new Ignite experience idea.",
    },
    {
      fullName: "Angie Hopkins",
      email: "ahopkins@microsoft.com",
      roleTitle: "Director, In-Person Experiences (IPX), Global Events",
      roleCategory: "events",
      emailVerificationStatus: "verified_deliverable",
      roleDescription:
        "Runs the physical build for Microsoft Build and Ignite: suppliers, logistics, signage, lighting, labor, and on-site execution. Cares about reusable, buildable designs. A practical door for how a participatory anthem moment would fit the floor, and a route to the experience and creative leads.",
    },
  ],
};
