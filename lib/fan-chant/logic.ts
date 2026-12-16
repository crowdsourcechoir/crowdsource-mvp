export type ChantVisibility = "pending" | "public" | "rejected" | "removed";

export type CreativeStatus =
  | "submitted"
  | "under_review"
  | "approved"
  | "shortlisted"
  | "in_production"
  | "game_ready"
  | "performed"
  | "archived";

export const CREATIVE_STATUSES: CreativeStatus[] = [
  "submitted",
  "under_review",
  "approved",
  "shortlisted",
  "in_production",
  "game_ready",
  "performed",
  "archived",
];

export type FanChant = {
  id: string;
  createdAt: string;
  deviceId: string;
  /** Optional title the fan gave the chant. */
  label: string;
  /** Name shown on the public chant. */
  fanName: string;
  /** Private. Never returned on the public feed. */
  email: string;
  mimeType: string;
  /** Device ids that hearted this video. One heart per phone. */
  hearts: string[];
  /** Times this exact video was forwarded. */
  forwards: number;
  consentText: string;
  consentAt: string;
  marketingConsent: boolean;
  visibility: ChantVisibility;
  creativeStatus: CreativeStatus;
  featured: boolean;
  moderationReason: string;
  /** Same id on a retry, so a second send does not create a second chant. */
  submissionId: string;
  /** Storage object, or empty when the file still uses the older video path. */
  storagePath: string;
  /** False until the file has actually arrived. */
  ready: boolean;
  /** Garden this chant belongs to. Older chants are the generic demo. */
  teamId: string;
  /** Campaign, or empty when the chant is for the whole garden. */
  campaignId: string;
};

export type PublicChant = {
  id: string;
  createdAt: string;
  label: string;
  fanName: string;
  hearts: number;
  /** How many times this video has been forwarded. */
  forwards: number;
  mine: boolean;
  /** True only for a featured chant sitting at the front of the feed. */
  leading: boolean;
  featured: boolean;
};

export const GARDEN_CONSENT =
  "Crowdsource Choir can review this chant and, if it is approved, play it in the Chant Garden and develop it for a live event.";

export const MARKETING_CONSENT = "Email me about Fan Chant and upcoming games.";

/** Kept so older saved chants still have a sentence on record. */
export const CONSENT_TEXT = GARDEN_CONSENT;

/** Originals can be a phone camera-roll file. The form fallback stays under the host body limit. */
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
export const MAX_FORM_VIDEO_BYTES = 4 * 1024 * 1024;

export type FanChantTiming = {
  countdownSeconds: number;
  recordSeconds: number;
};

export const DEFAULT_FAN_CHANT_TIMING: FanChantTiming = {
  countdownSeconds: 3,
  recordSeconds: 30,
};

/** The sentence sent with a forwarded chant. Editable per game in Settings. */
export const DEFAULT_FAN_CHANT_SHARE = "Watch this chant";

/** The generic demo is a team, so a Mariners garden can sit beside it. */
export const FAN_CHANT_TEAM_ID = "fan-chant";

export function teamSlug(raw: unknown): string {
  const text = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  return text
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export function hexColor(raw: unknown): string {
  const text = typeof raw === "string" ? raw.trim() : "";
  return /^#[0-9a-fA-F]{6}$/.test(text) ? text.toLowerCase() : "";
}

/** A same-site path or an https image. Anything else keeps the demo art. */
export function safeAsset(raw: unknown, fallback: string): string {
  const text = typeof raw === "string" ? raw.trim() : "";
  if (!text) return fallback;
  if (text.startsWith("/") && !text.startsWith("//") && !text.includes("..") && text.length < 300) return text;
  if (/^https:\/\/[^\s]+$/.test(text) && text.length < 300) return text;
  return fallback;
}

export type FanChantTeam = {
  id: string;
  name: string;
  headline: string;
  prompt: string;
  /** Large text on the card before Play. Blank uses the starter sentence. */
  permissionText: string;
  /** Smaller text beside the checkbox. Blank uses the starter sentence. */
  consentText: string;
  primaryColor: string;
  secondaryColor: string;
  stadiumImage: string;
  jumbotronImage: string;
  crowdImage: string;
  logoImage: string;
  recordLabel: string;
  sponsorName: string;
  sponsorMark: string;
  confirmation: string;
  shareText: string;
  passwordHash: string | null;
  /** Set once a garden has been opened. A password saved after that stays. */
  keepsPassword?: boolean;
  /** When this garden file was last saved. A newer save wins over a stale read. */
  updatedAt?: string;
  timing: FanChantTiming;
};

export type FanChantCampaign = {
  id: string;
  teamId: string;
  slug: string;
  name: string;
  prompt: string;
  challenge: string;
  recordSeconds: number | null;
  startsAt: string;
  endsAt: string;
  active: boolean;
};

/** Short invitation above the record button. The card already explained the chance to lead. */
export const DEFAULT_FAN_CHANT_ACTION = "Let's hear your chant. Chant it, sing it, or say it.";

export const DEFAULT_FAN_CHANT_PERMISSION =
  "What chant does the crowd need to sing against the xxx? Submit your chant ideas for a chance to lead the stadium in singing it.";

export const DEFAULT_FAN_CHANT_CONSENT =
  "Contributions may be incorporated into the live experience, recordings, and future Crowdsource Choir creations.";

export const DEFAULT_TEAM_LOOK = {
  name: "Fan Chant",
  headline: "",
  prompt: "",
  permissionText: "",
  consentText: "",
  primaryColor: "",
  secondaryColor: "",
  stadiumImage: "/fan-chant/stands.jpg",
  jumbotronImage: "/fan-chant/jumbotron.jpg",
  crowdImage: "/fan-chant/hands.png",
  logoImage: "/brand/fan-chant/retro-white.png",
  recordLabel: "Record your chant",
  sponsorName: "",
  sponsorMark: "",
  confirmation: "You're in!\nYour chant is being reviewed. We'll let you know when it's live.",
};

export function campaignIsOpen(
  campaign: { active: boolean; startsAt: string; endsAt: string },
  now = Date.now()
): boolean {
  if (!campaign.active) return false;
  const start = campaign.startsAt ? Date.parse(campaign.startsAt) : Number.NaN;
  const end = campaign.endsAt ? Date.parse(campaign.endsAt) : Number.NaN;
  if (Number.isFinite(start) && start > now) return false;
  if (Number.isFinite(end) && end < now) return false;
  return true;
}

export type PublicGarden = {
  teamId: string;
  name: string;
  prompt: string;
  permissionText: string;
  consentText: string;
  recordLabel: string;
  confirmationTitle: string;
  confirmationBody: string;
  stadiumImage: string;
  jumbotronImage: string;
  crowdImage: string;
  logoImage: string;
  primaryColor: string;
  secondaryColor: string;
  sponsorName: string;
  campaignId: string;
  campaignName: string;
  closed: boolean;
};

export function publicGarden(team: FanChantTeam, campaign: FanChantCampaign | null, now = Date.now()): PublicGarden {
  const lines = team.confirmation
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const prompt = (campaign?.prompt || campaign?.challenge || team.prompt).trim() || DEFAULT_FAN_CHANT_ACTION;
  return {
    teamId: team.id,
    name: team.name,
    prompt,
    permissionText: team.permissionText.trim() || DEFAULT_FAN_CHANT_PERMISSION,
    consentText: team.consentText.trim() || DEFAULT_FAN_CHANT_CONSENT,
    recordLabel: team.recordLabel || DEFAULT_TEAM_LOOK.recordLabel,
    confirmationTitle: lines[0] || "You're in!",
    confirmationBody: lines.slice(1).join(" ") || "Your chant is being reviewed. We'll let you know when it's live.",
    stadiumImage: team.stadiumImage,
    jumbotronImage: team.jumbotronImage,
    crowdImage: team.crowdImage,
    logoImage: team.logoImage,
    primaryColor: team.primaryColor,
    secondaryColor: team.secondaryColor,
    sponsorName: team.sponsorName,
    campaignId: campaign?.id ?? "",
    campaignName: campaign?.name ?? "",
    closed: campaign ? !campaignIsOpen(campaign, now) : false,
  };
}

/** A short line for the share sheet. Blank falls back to the starter sentence. */
export function fanChantShareFrom(raw: unknown): string {
  const text = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  if (!text) return DEFAULT_FAN_CHANT_SHARE;
  return text.slice(0, 140);
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

/**
 * A steady picture and 128kbps sound.
 * The file goes straight to storage, so a longer take does not have to shrink to fit a form post.
 */
export function fanChantCaptureRates(_recordSeconds: number): { videoBitsPerSecond: number; audioBitsPerSecond: number } {
  return { videoBitsPerSecond: 2_500_000, audioBitsPerSecond: 128_000 };
}

/** Countdown is the get-ready beat. Record length is the take. Both are set in Settings. */
export function fanChantTimingFrom(raw: unknown): FanChantTiming {
  const source = (raw ?? {}) as { countdownSeconds?: unknown; recordSeconds?: unknown };
  return {
    countdownSeconds: clampInt(source.countdownSeconds, 1, 8, DEFAULT_FAN_CHANT_TIMING.countdownSeconds),
    recordSeconds: clampInt(source.recordSeconds, 3, 30, DEFAULT_FAN_CHANT_TIMING.recordSeconds),
  };
}

/** A count under a rail icon, with a comma once it passes a thousand. */
export function formatChantCount(value: number): string {
  const number = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  return number.toLocaleString("en-US");
}

export function noteForward(chant: FanChant): FanChant {
  return { ...chant, forwards: chant.forwards + 1 };
}

export function toggleHeart(chant: FanChant, deviceId: string): FanChant {
  const mine = chant.hearts.includes(deviceId);
  return {
    ...chant,
    hearts: mine ? chant.hearts.filter((id) => id !== deviceId) : [...chant.hearts, deviceId],
  };
}

/** A phone holds a short page, centered on the chant it is watching. */
export const FAN_CHANT_PAGE = 12;

export function pageChants(chants: FanChant[], focusId = "", limit = FAN_CHANT_PAGE): FanChant[] {
  const ordered = orderedChants(chants);
  if (ordered.length <= limit) return ordered;
  const found = ordered.findIndex((chant) => chant.id === focusId);
  const index = found < 0 ? 0 : found;
  const start = Math.min(Math.max(0, index - Math.floor(limit / 2)), ordered.length - limit);
  const page = ordered.slice(start, start + limit);
  const lead = ordered[0];
  if (lead?.featured && !page.some((chant) => chant.id === lead.id)) return [lead, ...page.slice(0, limit - 1)];
  return page;
}

/** Featured chants first, then the newest. Hearts are a signal, not the order. */
export function orderedChants(chants: FanChant[]): FanChant[] {
  return [...chants].sort((a, b) => {
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function isGardenChant(chant: FanChant): boolean {
  return chant.visibility === "public" && chant.ready !== false;
}

export function toPublicChant(chant: FanChant, deviceId: string, leading: boolean): PublicChant {
  return {
    id: chant.id,
    createdAt: chant.createdAt,
    label: chant.label,
    fanName: chant.fanName,
    hearts: chant.hearts.length,
    forwards: chant.forwards,
    mine: Boolean(deviceId) && chant.hearts.includes(deviceId),
    leading,
    featured: chant.featured,
  };
}

export function publicChants(chants: FanChant[], deviceId: string): PublicChant[] {
  const ordered = orderedChants(chants.filter(isGardenChant));
  return ordered.map((chant, index) => toPublicChant(chant, deviceId, index === 0 && chant.featured));
}

export function safeLabel(raw: unknown): string {
  const text = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  return text.slice(0, 48);
}

export function safeFanName(raw: unknown): string {
  const text = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  return text.slice(0, 40);
}

export function safeEmail(raw: unknown): string {
  const text = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return "";
  return text.slice(0, 120);
}

export function creativeStatusFrom(raw: unknown): CreativeStatus {
  const text = typeof raw === "string" ? raw : "";
  return CREATIVE_STATUSES.includes(text as CreativeStatus) ? (text as CreativeStatus) : "submitted";
}

export function visibilityFrom(raw: unknown, legacyPublic: boolean): ChantVisibility {
  if (raw === "pending" || raw === "public" || raw === "rejected" || raw === "removed") return raw;
  return legacyPublic ? "public" : "pending";
}

/** Accept a phone video. Photos and other files are refused. */
export function chantMime(type: string, name = ""): string | null {
  const value = type.toLowerCase().split(";")[0].trim();
  const file = name.toLowerCase();
  if (value === "video/mp4" || value === "video/x-m4v" || file.endsWith(".mp4") || file.endsWith(".m4v")) return "video/mp4";
  if (value === "video/quicktime" || value === "video/mov" || file.endsWith(".mov")) return "video/quicktime";
  if (value === "video/webm" || file.endsWith(".webm")) return "video/webm";
  if (value === "video/hevc" || value === "video/h265" || value === "video/heic") return value;
  if (value.startsWith("video/")) return value;
  return null;
}

export type ChantSubmission = {
  deviceId: string;
  label: string;
  fanName: string;
  email: string;
  mimeType: string;
  consent: boolean;
  marketingConsent: boolean;
  submissionId: string;
  teamId: string;
  campaignId: string;
};

/** The fields a fan sends with a take. The consent sentence is the one stored on the server. */
export function submissionFrom(raw: {
  deviceId?: unknown;
  label?: unknown;
  fanName?: unknown;
  email?: unknown;
  mimeType?: unknown;
  name?: unknown;
  consent?: unknown;
  marketingConsent?: unknown;
  submissionId?: unknown;
  teamId?: unknown;
  campaignId?: unknown;
}): { ok: true; value: ChantSubmission } | { ok: false; error: string } {
  const deviceId = typeof raw.deviceId === "string" ? raw.deviceId.trim() : "";
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(deviceId)) return { ok: false, error: "This phone needs an id." };
  const mimeType = chantMime(typeof raw.mimeType === "string" ? raw.mimeType : "", typeof raw.name === "string" ? raw.name : "");
  if (!mimeType) return { ok: false, error: "Use a video from your camera roll." };
  const fanName = safeFanName(raw.fanName);
  if (!fanName) return { ok: false, error: "Add your name so the garden can show it." };
  const email = safeEmail(raw.email);
  if (!email) return { ok: false, error: "Add an email so we can tell you when it is live." };
  if (raw.consent !== true && raw.consent !== "yes") return { ok: false, error: "Agree before this chant can be sent." };
  const submissionId = typeof raw.submissionId === "string" ? raw.submissionId.trim() : "";
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(submissionId)) return { ok: false, error: "That send could not be matched. Try again." };
  return {
    ok: true,
    value: {
      deviceId,
      label: safeLabel(raw.label),
      fanName,
      email,
      mimeType,
      consent: true,
      marketingConsent: raw.marketingConsent === true || raw.marketingConsent === "yes",
      submissionId,
      teamId: teamSlug(raw.teamId) || FAN_CHANT_TEAM_ID,
      campaignId: typeof raw.campaignId === "string" ? raw.campaignId.trim().slice(0, 80) : "",
    },
  };
}

export function videoExtension(mimeType: string): string {
  if (mimeType.includes("mp4") || mimeType.includes("m4v") || mimeType.includes("hevc") || mimeType.includes("h265")) return "mp4";
  if (mimeType.includes("quicktime") || mimeType.includes("mov")) return "mov";
  return "webm";
}
