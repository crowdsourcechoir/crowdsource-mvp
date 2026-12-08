export type PitchLogoTone = "light" | "dark";

export type PitchLogo = {
  id: string;
  label: string;
  brand: string;
  src: string;
  alt: string;
  /** Light marks read directly on dark chrome; dark-ink PNGs get a light preview swatch in admin. */
  tone: PitchLogoTone;
  /**
   * Product brands ("by Crowdsource Choir") appear large in the upper-left while
   * Crowdsource Choir moves to the upper-right beside the Play control.
   */
  coBrandCrowdsourceChoir: boolean;
  custom?: boolean;
};

export type CustomPitchLogo = {
  id: string;
  label: string;
  src: string;
  tone: PitchLogoTone;
  createdAt: string;
};

export const DEFAULT_PITCH_LOGO_ID = "crowdsource-choir";
export const FAN_CHANT_RETRO_WHITE_ID = "fan-chant-retro-white";
export const FENWAY_PITCH_ID = "pitch_fenway01";
export const FENWAY_PITCH_SLUG = "boston-red-sox";

export const CROWDSOURCE_CHOIR_LOGO: PitchLogo = {
  id: DEFAULT_PITCH_LOGO_ID,
  label: "Crowdsource Choir",
  brand: "Crowdsource Choir",
  src: "/brand/crowdsource-choir-logo.png",
  alt: "Crowdsource Choir",
  tone: "light",
  coBrandCrowdsourceChoir: false,
};

/**
 * Shared master logo library available across every pitch deck.
 * Selecting a product mark sets it large in the upper-left corner and aligns
 * Crowdsource Choir on the right beneath Play.
 */
export const LOGO_LIBRARY: readonly PitchLogo[] = [
  CROWDSOURCE_CHOIR_LOGO,
  {
    id: FAN_CHANT_RETRO_WHITE_ID,
    label: "Fan Chant · Retro White",
    brand: "Fan Chant",
    src: "/brand/fan-chant/retro-white.png",
    alt: "Fan Chant",
    tone: "light",
    coBrandCrowdsourceChoir: true,
  },
  {
    id: "fan-chant-retro-black",
    label: "Fan Chant · Retro Black",
    brand: "Fan Chant",
    src: "/brand/fan-chant/retro-black.png",
    alt: "Fan Chant",
    tone: "dark",
    coBrandCrowdsourceChoir: true,
  },
  {
    id: "fan-chant-block-white",
    label: "Fan Chant · Block White",
    brand: "Fan Chant",
    src: "/brand/fan-chant/block-white.png",
    alt: "Fan Chant",
    tone: "light",
    coBrandCrowdsourceChoir: true,
  },
  {
    id: "fan-chant-block-black",
    label: "Fan Chant · Block Black",
    brand: "Fan Chant",
    src: "/brand/fan-chant/block-black.png",
    alt: "Fan Chant",
    tone: "dark",
    coBrandCrowdsourceChoir: true,
  },
  {
    id: "fan-chant-block-lime",
    label: "Fan Chant · Block Lime",
    brand: "Fan Chant",
    src: "/brand/fan-chant/block-lime.png",
    alt: "Fan Chant",
    tone: "dark",
    coBrandCrowdsourceChoir: true,
  },
  {
    id: "fan-chant-block-red",
    label: "Fan Chant · Block Red",
    brand: "Fan Chant",
    src: "/brand/fan-chant/block-red.png",
    alt: "Fan Chant",
    tone: "dark",
    coBrandCrowdsourceChoir: true,
  },
  {
    id: "fan-chant-mark-black",
    label: "Fan Chant · Mark Black",
    brand: "Fan Chant",
    src: "/brand/fan-chant/mark-black.png",
    alt: "Fan Chant",
    tone: "dark",
    coBrandCrowdsourceChoir: true,
  },
] as const;

const MAX_CUSTOM_LOGOS = 60;
const CUSTOM_LOGO_ID = /^logo_[a-z0-9]{4,24}$/;

function safeLogoSrc(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const url = value.trim();
  if (!url) return null;
  if (url.startsWith("/") && !url.startsWith("//") && !url.includes("..")) return url;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:") return url;
  } catch {
    return null;
  }
  return null;
}

export function logoLabelFromFilename(name: string): string {
  const base = name.replace(/^.*[/\\]/, "").replace(/\.[a-z0-9]{1,5}$/i, "");
  const cleaned = base.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  return cleaned || "Uploaded logo";
}

export function sanitizeCustomPitchLogos(raw: unknown): CustomPitchLogo[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>(LOGO_LIBRARY.map((logo) => logo.id));
  const out: CustomPitchLogo[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Partial<CustomPitchLogo>;
    const id = typeof candidate.id === "string" ? candidate.id.trim() : "";
    const src = safeLogoSrc(candidate.src);
    if (!CUSTOM_LOGO_ID.test(id) || !src || seen.has(id)) continue;
    seen.add(id);
    const label =
      typeof candidate.label === "string" && candidate.label.trim()
        ? candidate.label.trim().slice(0, 80)
        : "Uploaded logo";
    const tone: PitchLogoTone = candidate.tone === "dark" ? "dark" : "light";
    const createdAt =
      typeof candidate.createdAt === "string" && Number.isFinite(Date.parse(candidate.createdAt))
        ? new Date(Date.parse(candidate.createdAt)).toISOString()
        : new Date(0).toISOString();
    out.push({ id, label, src, tone, createdAt });
    if (out.length >= MAX_CUSTOM_LOGOS) break;
  }
  return out;
}

export function allPitchLogos(custom?: readonly CustomPitchLogo[]): PitchLogo[] {
  const uploaded: PitchLogo[] = (custom ?? []).map((item) => ({
    id: item.id,
    label: item.label,
    brand: item.label,
    src: item.src,
    alt: item.label,
    tone: item.tone,
    coBrandCrowdsourceChoir: true,
    custom: true,
  }));
  return [...LOGO_LIBRARY, ...uploaded];
}

export function sanitizePitchLogoId(
  value: unknown,
  custom?: readonly CustomPitchLogo[]
): string | null {
  if (typeof value !== "string") return null;
  const id = value.trim().toLowerCase();
  if (!id) return null;
  if (LOGO_LIBRARY.some((logo) => logo.id === id)) return id;
  if ((custom ?? []).some((logo) => logo.id === id)) return id;
  return null;
}

/**
 * Default logo when a pitch has not explicitly chosen one yet.
 * The Boston Red Sox Fenway pitch defaults to the white Fan Chant retro script mark.
 */
export function defaultPitchLogoId(pitch: {
  id?: string | null;
  slug?: string | null;
  name?: string | null;
}): string {
  const id = pitch.id?.trim().toLowerCase() ?? "";
  const slug = pitch.slug?.trim().toLowerCase() ?? "";
  if (id === FENWAY_PITCH_ID || slug === FENWAY_PITCH_SLUG || id === "fan-chant" || slug === "fan-chant") {
    return FAN_CHANT_RETRO_WHITE_ID;
  }
  const combined = `${slug} ${(pitch.name ?? "").trim().toLowerCase()}`;
  if (
    combined.includes("fenway") ||
    combined.includes("red-sox") ||
    combined.includes("red sox")
  ) {
    return FAN_CHANT_RETRO_WHITE_ID;
  }
  return DEFAULT_PITCH_LOGO_ID;
}

export function resolvePitchLogo(
  logoId: string | null | undefined,
  custom?: readonly CustomPitchLogo[]
): PitchLogo {
  if (logoId) {
    const found = allPitchLogos(custom).find((logo) => logo.id === logoId);
    if (found) return found;
  }
  return CROWDSOURCE_CHOIR_LOGO;
}
