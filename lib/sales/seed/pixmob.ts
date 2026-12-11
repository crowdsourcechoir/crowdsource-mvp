/** PixMob — partnership and sponsorship, product interest PixMob GO. */

export const PIXMOB_NAME = "PixMob";
export const PIXMOB_WEBSITE = "https://pixmob.com";
export const PIXMOB_PRODUCT = "PixMob GO";
export const PIXMOB_PRODUCT_URL = "https://pixmob.com/crowdled";
export const PIXMOB_QUEUE_TITLE = "PixMob GO partnership and sponsorship";
export const PIXMOB_QUEUE_DESCRIPTION =
  "PixMob lights a live crowd with LED wearables. Product interest is PixMob GO, the plug-and-play wristband line (formerly CrowdLED), now run as PixMob Europe in Utrecht. Explore a partnership that pairs that crowd with a Crowdsource Choir moment, and a sponsorship where PixMob GO underwrites one. Product page: https://pixmob.com/crowdled";

export type PixmobContact = {
  fullName: string;
  roleTitle: string;
  roleCategory: string;
  email: string;
  emailVerificationStatus: "risky";
  hunterVerification: "accept_all";
  primary: boolean;
  linkedinUrl?: string;
  roleDescription: string;
};

/**
 * Three commercial contacts. Hunter domain search plus Email Finder, then Verifier.
 * Credits 1362 → 1366 (domain search 1, two finds 2, two verifications 1).
 * pixmob.com is catch-all, so every address is accept_all / risky and still sendable.
 */
export const PIXMOB_CONTACTS: readonly PixmobContact[] = [
  {
    fullName: "Jean-Olivier Dalphond",
    roleTitle: "Partner and Chief Commercial Officer",
    roleCategory: "partnerships",
    email: "dalphond@pixmob.com",
    emailVerificationStatus: "risky",
    hunterVerification: "accept_all",
    primary: true,
    roleDescription:
      "Partner and CCO at PixMob. Spoke for the CrowdLED acquisition that became PixMob GO. Hunter Email Finder found dalphond@pixmob.com; Verifier accept_all.",
  },
  {
    fullName: "Paul Reuwer",
    roleTitle: "Founder, PixMob GO",
    roleCategory: "executive",
    email: "reuwer@pixmob.com",
    emailVerificationStatus: "risky",
    hunterVerification: "accept_all",
    primary: false,
    roleDescription:
      "Founded CrowdLED, now PixMob GO, and leads PixMob Europe in Utrecht. Hunter Email Finder found reuwer@pixmob.com; Verifier accept_all.",
  },
  {
    fullName: "Pauline Rosen",
    roleTitle: "Vice President of Marketing",
    roleCategory: "marketing",
    email: "pr@pixmob.com",
    emailVerificationStatus: "risky",
    hunterVerification: "accept_all",
    primary: false,
    linkedinUrl: "https://www.linkedin.com/in/paulinerosen",
    roleDescription:
      "VP of Marketing at PixMob. Hunter domain search confidence 74; verification accept_all.",
  },
];

export function pixmobDraft(contactFullName: string): { subject: string; body: string } {
  const firstName = contactFullName.trim().split(/\s+/)[0] || "there";
  return {
    subject: "Crowdsource Choir and PixMob GO",
    body: [
      `Hi ${firstName},`,
      "",
      "I'm Joel DeJong, founder of Crowdsource Choir. We turn a live audience into the choir: people contribute, then the room performs the piece together.",
      "",
      "The product I'm interested in is PixMob GO. A plug-and-play wristband crowd and a crowdsourced choir are the same idea from two sides — the audience is the show. I'd like to explore a partnership, and a sponsorship where PixMob GO underwrites a Crowdsource Choir moment.",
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
