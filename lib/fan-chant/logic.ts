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

/** Under the 4.5MB request limit on the live host. A twenty-second face video fits. */
export const MAX_VIDEO_BYTES = 4 * 1024 * 1024;

export type FanChantTiming = {
  countdownSeconds: number;
  recordSeconds: number;
};

export const DEFAULT_FAN_CHANT_TIMING: FanChantTiming = {
  countdownSeconds: 3,
  recordSeconds: 10,
};

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

/** Countdown is the get-ready beat. Record length is the take. Both are set in Settings. */
export function fanChantTimingFrom(raw: unknown): FanChantTiming {
  const source = (raw ?? {}) as { countdownSeconds?: unknown; recordSeconds?: unknown };
  return {
    countdownSeconds: clampInt(source.countdownSeconds, 1, 8, DEFAULT_FAN_CHANT_TIMING.countdownSeconds),
    recordSeconds: clampInt(source.recordSeconds, 3, 20, DEFAULT_FAN_CHANT_TIMING.recordSeconds),
  };
}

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
