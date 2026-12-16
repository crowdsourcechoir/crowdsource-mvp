/** L-Acoustics — creative partnership around Ambiance. */

export const LACOUSTICS_NAME = "L-Acoustics";
export const LACOUSTICS_WEBSITE = "https://www.l-acoustics.com";
export const LACOUSTICS_PRODUCT = "Ambiance";
export const LACOUSTICS_PRODUCT_URL = "https://www.l-acoustics.com/products/ambiance/";
export const LACOUSTICS_OFFICE_PHONE = "+1 805 604 0577";
export const LACOUSTICS_QUEUE_TITLE = "L-Acoustics Ambiance creative partnership";
export const LACOUSTICS_QUEUE_DESCRIPTION =
  "Lead with Tim Boot. L-Acoustics appointed him Business Development Director, Acoustics Solutions, to develop the Ambiance business and partner relationships (2022 announcement; confirm his present title). Olivier Maynard is Executive Director of Strategic Market Development (announced February 2026). Creative partnership: use Ambiance so the audience's collective voice is a central part of the experience, and showcase the technology in participating venues. Los Angeles-area office +1 805 604 0577. Team inbox info@l-acoustics.com. Product page: https://www.l-acoustics.com/products/ambiance/";

export type LacousticsContact = {
  fullName: string;
  roleTitle: string;
  roleCategory: string;
  email: string;
  emailVerificationStatus: "verified_deliverable" | "valid_format";
  hunterVerification: "valid" | "user_supplied";
  primary: boolean;
  phone?: string;
  roleDescription: string;
};

/**
 * Tim Boot and Olivier Maynard: Hunter Email Finder on l-acoustics.com, then Verifier.
 * Credits 1470.5 → 1473.5 (two finds, two verifications). Both status valid, score 88, not catch-all.
 * info@l-acoustics.com is the team inbox Joel named. It was not run through the verifier.
 */
export const LACOUSTICS_CONTACTS: readonly LacousticsContact[] = [
  {
    fullName: "Tim Boot",
    roleTitle: "Business Development Director, Acoustics Solutions",
    roleCategory: "partnerships",
    email: "tim.boot@l-acoustics.com",
    emailVerificationStatus: "verified_deliverable",
    hunterVerification: "valid",
    primary: true,
    roleDescription:
      "Strongest lead for Ambiance. L-Acoustics identified him as Business Development Director, Acoustics Solutions, in its 2022 announcement, to develop the Ambiance business and partner relationships. His background includes Meyer Sound. Current title was not re-verified beyond that announcement. Hunter Email Finder found tim.boot@l-acoustics.com; Verifier valid, score 88, not catch-all.",
  },
  {
    fullName: "Olivier Maynard",
    roleTitle: "Executive Director of Strategic Market Development",
    roleCategory: "partnerships",
    email: "olivier.maynard@l-acoustics.com",
    emailVerificationStatus: "verified_deliverable",
    hunterVerification: "valid",
    primary: false,
    roleDescription:
      "Leads a division that includes business development and creative engagement. L-Acoustics announced his appointment as Executive Director of Strategic Market Development in February 2026. A second door for a broader partnership conversation. Hunter Email Finder found olivier.maynard@l-acoustics.com; Verifier valid, score 88, not catch-all.",
  },
  {
    fullName: "L-Acoustics team",
    roleTitle: "Ambiance partnerships desk",
    roleCategory: "partnerships",
    email: "info@l-acoustics.com",
    emailVerificationStatus: "valid_format",
    hunterVerification: "user_supplied",
    primary: false,
    phone: LACOUSTICS_OFFICE_PHONE,
    roleDescription:
      "Published team inbox. Ask to be connected with Tim Boot or the person leading Ambiance partnerships in the Americas. Los Angeles-area office +1 805 604 0577. Address supplied by Joel; not checked with the Hunter verifier.",
  },
];

export function lacousticsDraft(contactFullName: string): { subject: string; body: string } {
  const team = /team/i.test(contactFullName);
  const firstName = team ? "there" : contactFullName.trim().split(/\s+/)[0] || "there";
  const thanks = team ? "Thanks!" : `Thanks, ${firstName}!`;
  return {
    subject: "Crowdsource Choir and L-Acoustics Ambiance",
    body: [
      `Hi ${firstName},`,
      "",
      "I'm Joel DeJong, founder of Crowdsource Choir. We turn a live audience into the choir: people contribute their voices, then the room performs the piece together.",
      "",
      "I'd like to explore a creative partnership around Ambiance. The idea is to make the audience's collective voice a central part of the experience, and to showcase that technology in participating venues.",
      "",
      "www.crowdsourcechoir.com",
      "",
      "If that's a conversation worth having, I'd love a short call.",
      "",
      thanks,
      "",
      "Best,",
      "Joel",
    ].join("\n"),
  };
}
