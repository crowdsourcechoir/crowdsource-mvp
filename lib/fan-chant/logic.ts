export type FanChant = {
  id: string;
  createdAt: string;
  deviceId: string;
  /** Short name a fan can give the video. */
  label: string;
  mimeType: string;
  /** Device ids that hearted this video. One heart per phone. */
  hearts: string[];
  consentText: string;
  consentAt: string;
};

export type PublicChant = {
  id: string;
  createdAt: string;
  label: string;
  hearts: number;
  mine: boolean;
  leading: boolean;
};

export const CONSENT_TEXT =
  "This video may be watched in the Chant Garden and may play on the arena screen. The team chooses what the building sees.";

/** Under the 4.5MB request limit on the live host. A six-second face video fits. */
export const MAX_VIDEO_BYTES = 4 * 1024 * 1024;
export const RECORD_MS = 6000;

export function toggleHeart(chant: FanChant, deviceId: string): FanChant {
  const mine = chant.hearts.includes(deviceId);
  return {
    ...chant,
    hearts: mine ? chant.hearts.filter((id) => id !== deviceId) : [...chant.hearts, deviceId],
  };
}

/** Loved videos first. A tie keeps the newer video ahead. Hearts do not crown a winner. */
export function orderedChants(chants: FanChant[]): FanChant[] {
  return [...chants].sort((a, b) => {
    const hearts = b.hearts.length - a.hearts.length;
    if (hearts !== 0) return hearts;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function toPublicChant(chant: FanChant, deviceId: string, topHearts: number): PublicChant {
  const hearts = chant.hearts.length;
  return {
    id: chant.id,
    createdAt: chant.createdAt,
    label: chant.label,
    hearts,
    mine: Boolean(deviceId) && chant.hearts.includes(deviceId),
    leading: hearts > 0 && hearts === topHearts,
  };
}

export function publicChants(chants: FanChant[], deviceId: string): PublicChant[] {
  const ordered = orderedChants(chants);
  const top = ordered[0]?.hearts.length ?? 0;
  return ordered.map((chant) => toPublicChant(chant, deviceId, top));
}

export function safeLabel(raw: unknown): string {
  const text = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  return (text || "A chant").slice(0, 48);
}

export function videoExtension(mimeType: string): string {
  if (mimeType.includes("mp4")) return "mp4";
  if (mimeType.includes("quicktime")) return "mov";
  return "webm";
}
