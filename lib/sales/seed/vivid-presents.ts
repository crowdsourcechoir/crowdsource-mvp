import type { SeedOrgWithContactsInput } from "@/lib/sales/seed/seed-org-with-contacts";

/**
 * ViViD Presents — Seattle dance music producer (Seattle, Phoenix, San Diego, Portland).
 * Names and titles come from vividpresents.com, onthehiyu.com/the-crew, Dance Music NW (2021, 2023),
 * and each person's LinkedIn profile. Jody Ramsammy lists jody@vividpresents.com on his own LinkedIn.
 * Addresses were found with Hunter Email Finder on vividpresents.com (2026-12-14, 3 finds plus 1 domain
 * search = 4 credits, 1378.5 → 1382.5). The domain is catch-all, so every result is accept_all / risky.
 */
export const VIVID_PRESENTS_SEED: SeedOrgWithContactsInput = {
  name: "ViViD Presents",
  websiteUrl: "https://vividpresents.com",
  locationCity: "Seattle",
  locationRegion: "WA",
  locationCountry: "US",
  organizationTypeKey: "event_agency",
  salesInitiative: "sponsor_partners",
  opportunityTypeKey: "other",
  forceManualQueue: true,
  runPipeline: false,
  manualEventName: "ViViD Presents partnership",
  manualQueueTitle: "ViViD Presents — dance music partnership (Seattle, Phoenix, San Diego, Portland)",
  manualQueueDescription:
    "ViViD Presents (@vividpresents, 13.3K followers) produces dance music experiences on boats, rooftops, warehouses, and festivals in Seattle, Phoenix, San Diego, and Portland, including EXP (summer series), EXIT206 at The Shop, and On The Hiyu. The crowd is already the show, which makes them a natural partner for a Crowdsource Choir moment inside a ViViD event, or a co-produced Rave Choir edition. CEO Jody Ramsammy (ex-Meta partnership program head, ex-Google) leads partnerships and finance. Marc Pospisil is managing partner and operations. Aleksey Weyman led marketing (confirm current role). Hunter Email Finder found all three on vividpresents.com, a catch-all domain, so each address is accept_all.",
  eventDateEstimate: null,
  eventDateConfidence: "unknown",
  contacts: [
    {
      fullName: "Jody Ramsammy",
      email: "jody@vividpresents.com",
      roleTitle: "Founder and Chief Executive Officer",
      roleCategory: "executive",
      emailVerificationStatus: "risky",
      roleDescription:
        "Founded ViViD Presents in 2019 and owns On The Hiyu. Leads the big picture, finance, and partnerships. Previously Global Head of the Partnership Program at Meta and Partner Strategy lead at Google Workspace. Lists jody@vividpresents.com on his LinkedIn; Hunter Finder score 80, accept_all.",
    },
    {
      fullName: "Marc Pospisil",
      email: "marc@vividpresents.com",
      roleTitle: "Managing Partner",
      roleCategory: "operations",
      emailVerificationStatus: "risky",
      roleDescription:
        "Co-founder and managing partner of ViViD Presents. Heads operations and is long-time general manager of The Underground and Box House in Seattle. Hunter Finder score 80, accept_all.",
    },
    {
      fullName: "Aleksey Weyman",
      email: "aleksey@vividpresents.com",
      roleTitle: "Head of Marketing",
      roleCategory: "marketing",
      emailVerificationStatus: "risky",
      roleDescription:
        "Co-founder and Head of Marketing at ViViD Presents as of Dance Music NW (2021, 2023); also an Insomniac Events project manager. Confirm he is still active at ViViD before sending. Hunter Finder score 84, accept_all.",
    },
  ],
};
