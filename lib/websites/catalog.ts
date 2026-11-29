/**
 * OCTO Websites workspace — public marketing surfaces stewarded from admin.
 * Previews live under /sites/<id> until a domain points at production.
 */

export type WebsiteStatus = "draft" | "preview" | "live";

export type WebsiteListing = {
  id: string;
  name: string;
  domain: string;
  previewPath: string;
  status: WebsiteStatus;
  primaryAudience: string;
  blurb: string;
  /** Short operator note about the current draft focus. */
  focus: string;
};

export const WEBSITES: readonly WebsiteListing[] = [
  {
    id: "crowdsourcechoir",
    name: "Crowdsource Choir",
    domain: "crowdsourcechoir.com",
    previewPath: "/sites/crowdsourcechoir",
    status: "preview",
    primaryAudience: "Large-scale Anthem buyers",
    blurb: "Company site redesign. Anthem is the lead offer for institutional and premium event buyers.",
    focus:
      "Conferences, sports, fundraisers, and brand activations that need a signature participatory anthem at scale.",
  },
];

export function getWebsite(id: string): WebsiteListing | undefined {
  return WEBSITES.find((site) => site.id === id);
}

export function websiteStatusLabel(status: WebsiteStatus): string {
  if (status === "live") return "Live";
  if (status === "preview") return "Preview";
  return "Draft";
}
