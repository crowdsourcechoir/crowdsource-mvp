import type { SeedOrgWithContactsInput } from "@/lib/sales/seed/seed-org-with-contacts";

/**
 * Fanatics Events and Fanatics Fest 2027 (June 24–27, Javits Center, New York).
 * Names and titles come from the Fanatics Events leadership page and each person's LinkedIn profile.
 * Addresses were found with Hunter Email Finder on fanaticsinc.com and checked with Hunter Verifier
 * (all three returned valid / deliverable on 2026-12-13).
 */
export const FANATICS_FEST_SEED: SeedOrgWithContactsInput = {
  name: "Fanatics Fest",
  websiteUrl: "https://fanaticsfest.com",
  locationCity: "New York",
  locationRegion: "NY",
  locationCountry: "US",
  organizationTypeKey: "festival",
  salesInitiative: "sports_fan_culture",
  opportunityTypeKey: "fan_engagement_initiative",
  forceManualQueue: true,
  runPipeline: false,
  manualEventName: "Fanatics Fest 2027",
  manualQueueTitle: "Fanatics Fest 2027 — New York (June 24–27) Fan Chant",
  manualQueueDescription:
    "Fanatics Fest, billed as the world's #1 sports fan festival, returns June 24–27, 2027 at the Javits Center in New York. Four days of athletes, collectors, league and brand activations, and a livestream and content engine that reached more than 250 billion earned impressions in 2026. A strong place to introduce Fan Chant: a chant the festival crowd writes and performs together. Fanatics Events is led by CEO Lance Fensterman. EJ Laratta (VP Partnerships) owns sponsorship strategy and brand integrations. Cody DeBacker (VP Content & Talent) owns programming and stage content. Partnership inquiries also go through the form at fanaticsfest.com/faq.",
  eventDateEstimate: "2027-06-24",
  eventDateConfidence: "confirmed",
  contacts: [
    {
      fullName: "Lance Fensterman",
      email: "lfensterman@fanaticsinc.com",
      roleTitle: "Chief Executive Officer, Fanatics Events",
      roleCategory: "executive",
      emailVerificationStatus: "verified_deliverable",
      roleDescription:
        "Founded and leads Fanatics Events and Fanatics Fest. Former President of ReedPop (New York Comic Con). Talks publicly about helping brands engage passionate fan communities in authentic ways. The final decision-maker on anything that changes the festival experience.",
    },
    {
      fullName: "EJ Laratta",
      email: "ejlaratta@fanaticsinc.com",
      roleTitle: "Vice President, Partnerships & Business Development, Fanatics Events",
      roleCategory: "partnerships",
      emailVerificationStatus: "verified_deliverable",
      roleDescription:
        "Leads sponsorship strategy, monetization, and fulfillment for Fanatics Events. Shapes how brands and leagues integrate into Fanatics Fest. Best first door for a sponsor-funded Fan Chant activation. Previously Red Bull Media House and Religion of Sports.",
    },
    {
      fullName: "Cody DeBacker",
      email: "cdebacker@fanaticsinc.com",
      roleTitle: "Vice President, Content & Talent, Fanatics Events",
      roleCategory: "events",
      emailVerificationStatus: "verified_deliverable",
      roleDescription:
        "Shapes the talent, programming, and content strategy behind Fanatics Fest, including stage moments and media partners. Right person for where a crowd-written chant lives on the show floor and in festival content.",
    },
  ],
};
