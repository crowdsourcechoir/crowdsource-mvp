/** CrowdSync Technology — LED crowd partnership, same lane as PixMob. */

export const CROWDSYNC_NAME = "CrowdSync Technology";
export const CROWDSYNC_WEBSITE = "https://www.crowdsynctechnology.com";
export const CROWDSYNC_PRODUCT = "LED wristbands";
export const CROWDSYNC_PRODUCT_URL = "https://www.crowdsynctechnology.com/product";
export const CROWDSYNC_OFFICE_PHONE = "+1 929 207-3904";
export const CROWDSYNC_QUEUE_TITLE = "CrowdSync Technology partnership";
export const CROWDSYNC_QUEUE_DESCRIPTION =
  "CrowdSync Technology lights a live crowd with controllable LED wristbands, wearables, and venue lights. New York, 247 Centre St FL 4, New York, NY 10013. Office +1 929 207-3904. Team inboxes info@ and operations@ are on the contact page and are not queue contacts. Lead with Zach Earle, Head of Sales. Christopher Foote is Co-Founder and Partner. Lawrence Helfant is Co-Founder and Partner; no CrowdSync email was published for him. Hunter could not search or verify: the account returned restricted. Zach's address is the one he published on LinkedIn. Christopher's address is the one published on the Premium Experience Association listing. Neither address was checked with the Hunter verifier. Product page: https://www.crowdsynctechnology.com/product";

export type CrowdsyncContact = {
  fullName: string;
  roleTitle: string;
  roleCategory: string;
  email: string | null;
  emailVerificationStatus: "unverified";
  hunterVerification: "user_supplied" | "not_found";
  primary: boolean;
  phone?: string;
  linkedinUrl?: string;
  roleDescription: string;
};

/**
 * Three named contacts. Hunter domain search, Email Finder, and Verifier all returned
 * restricted_account, so no Hunter credit was spent and no address was verified.
 * Zach Earle and Christopher Foote published the addresses below. Lawrence Helfant has no published CrowdSync email.
 */
export const CROWDSYNC_CONTACTS: readonly CrowdsyncContact[] = [
  {
    fullName: "Zach Earle",
    roleTitle: "Head of Sales",
    roleCategory: "sales",
    email: "zach.earle@crowdsynctechnology.com",
    emailVerificationStatus: "unverified",
    hunterVerification: "user_supplied",
    primary: true,
    linkedinUrl: "https://www.linkedin.com/in/zach-earle-424ba8113",
    roleDescription:
      "Head of Sales at CrowdSync Technology, listed on the CrowdPass team page. He published zach.earle@crowdsynctechnology.com on his LinkedIn profile and in a 2023 hiring post. Hunter could not verify it because the account is restricted.",
  },
  {
    fullName: "Christopher Foote",
    roleTitle: "Co-Founder and Partner",
    roleCategory: "executive",
    email: "christopher.foote@crowdsynctechnology.com",
    emailVerificationStatus: "unverified",
    hunterVerification: "user_supplied",
    primary: false,
    phone: "603-548-8055",
    linkedinUrl: "https://www.linkedin.com/in/christopherfoote",
    roleDescription:
      "Co-Founder and Partner, listed on the CrowdPass team page. LinkedIn lists him as Managing Partner of CrowdSync. The Premium Experience Association listing publishes christopher.foote@crowdsynctechnology.com and 603-548-8055. Hunter could not verify the address because the account is restricted.",
  },
  {
    fullName: "Lawrence Helfant",
    roleTitle: "Co-Founder and Partner",
    roleCategory: "executive",
    email: null,
    emailVerificationStatus: "unverified",
    hunterVerification: "not_found",
    primary: false,
    roleDescription:
      "Co-Founder and Partner, listed on the CrowdPass team page. No CrowdSync email was published for him. Hunter could not search because the account is restricted, so no address was guessed.",
  },
];

export function crowdsyncDraft(contactFullName: string): { subject: string; body: string } {
  const firstName = contactFullName.trim().split(/\s+/)[0] || "there";
  return {
    subject: "Crowdsource Choir and CrowdSync",
    body: [
      `Hi ${firstName},`,
      "",
      "I'm Joel DeJong, founder of Crowdsource Choir. We turn a live audience into the choir: people contribute, then the room performs the piece together.",
      "",
      "CrowdSync already puts the crowd inside the show with LED wristbands. I'd like to explore a partnership where that lit crowd and a crowdsourced choir are one moment — the audience is the show.",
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
