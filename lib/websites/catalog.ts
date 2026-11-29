/**
 * OCTO Websites workspace — public marketing surfaces stewarded from admin.
 *
 * Each listing is one site with one or more public URLs (apex, www, aliases).
 * Previews live under /sites/<id> until a listed host points at production;
 * middleware rewrites matching hosts to that preview path.
 */

export type WebsiteStatus = "draft" | "preview" | "live";

export type WebsiteCategory = "company" | "owned_entertainment" | "capability" | "other";

export type WebsiteListing = {
  id: string;
  name: string;
  /** Canonical public hostname (no protocol, no path). */
  domain: string;
  /**
   * Every hostname this site should answer on, including the canonical domain.
   * Use bare hosts only: `ravechoir.com`, `www.ravechoir.com`.
   */
  urls: readonly string[];
  previewPath: string;
  status: WebsiteStatus;
  category: WebsiteCategory;
  primaryAudience: string;
  blurb: string;
  /** Short operator note about the current draft focus. */
  focus: string;
};

function hostKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, "")
    .replace(/\.$/, "");
}

export const WEBSITES: readonly WebsiteListing[] = [
  {
    id: "crowdsourcechoir",
    name: "Crowdsource Choir",
    domain: "crowdsourcechoir.com",
    urls: ["crowdsourcechoir.com", "www.crowdsourcechoir.com"],
    previewPath: "/sites/crowdsourcechoir",
    status: "preview",
    category: "company",
    primaryAudience: "Large-scale Anthem buyers",
    blurb: "Company site redesign. Anthem is the lead offer for institutional and premium event buyers.",
    focus:
      "Conferences, sports, fundraisers, and brand activations that need a signature participatory anthem at scale.",
  },
  {
    id: "ravechoir",
    name: "Rave Choir",
    domain: "ravechoir.com",
    urls: ["ravechoir.com", "www.ravechoir.com"],
    previewPath: "/sites/ravechoir",
    status: "draft",
    category: "owned_entertainment",
    primaryAudience: "Fans, presenters, sponsors, and venue partners",
    blurb: "Flagship owned entertainment property — dance-and-sing experiences and themed editions.",
    focus: "Placeholder ready for a Seattle-first flagship / series site once creative direction locks.",
  },
  {
    id: "songgarden",
    name: "Song Garden",
    domain: "songgarden.art",
    urls: ["songgarden.art", "www.songgarden.art"],
    previewPath: "/sites/songgarden",
    status: "draft",
    category: "capability",
    primaryAudience: "Commissioning clients — schools, districts, destinations, institutions",
    blurb: "Public face of Song Garden as a commissioned creative activation capability.",
    focus: "Placeholder for civic and institutional Song Garden storytelling; keep SoBECA pitch separate.",
  },
];

export function getWebsite(id: string): WebsiteListing | undefined {
  return WEBSITES.find((site) => site.id === id);
}

export function getWebsiteByHost(host: string | null | undefined): WebsiteListing | undefined {
  if (!host) return undefined;
  const key = hostKey(host);
  if (!key) return undefined;
  return WEBSITES.find((site) => site.urls.some((url) => hostKey(url) === key));
}

export function websiteUrls(site: WebsiteListing): readonly string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const raw of [site.domain, ...site.urls]) {
    const key = hostKey(raw);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    list.push(key);
  }
  return list;
}

export function websiteStatusLabel(status: WebsiteStatus): string {
  if (status === "live") return "Live";
  if (status === "preview") return "Preview";
  return "Draft";
}

export function websiteCategoryLabel(category: WebsiteCategory): string {
  if (category === "company") return "Company";
  if (category === "owned_entertainment") return "Owned entertainment";
  if (category === "capability") return "Capability";
  return "Other";
}

/** Pathnames that should not be rewritten when a marketing host hits the app. */
export function isWebsiteHostPassthrough(pathname: string): boolean {
  return (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/sites/") ||
    pathname === "/favicon.ico"
  );
}
