export type PaceStamp = {
  at: number;
  submissionId: string;
  hits: number[];
};

export const HEART_GAP_MS = 700;
export const FORWARD_GAP_MS = 4_000;
export const SUBMIT_GAP_MS = 15_000;
export const SUBMIT_HOUR_CAP = 30;
export const IP_HOUR_CAP = 60;

export function requestIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  if (first) return first.slice(0, 80);
  return (request.headers.get("x-real-ip") || "unknown").slice(0, 80);
}

function recent(hits: number[], now: number): number[] {
  return hits.filter((hit) => now - hit < 60 * 60 * 1000).slice(-80);
}

export function allowHeart(stamp: PaceStamp | null, now: number): boolean {
  return now - (stamp?.at ?? 0) >= HEART_GAP_MS;
}

export function allowForward(stamp: PaceStamp | null, now: number): boolean {
  return now - (stamp?.at ?? 0) >= FORWARD_GAP_MS;
}

/** A retry of the same send is allowed. A new chant has to wait. */
export function allowSubmit(stamp: PaceStamp | null, submissionId: string, now: number, cap: number): boolean {
  if (stamp?.submissionId && stamp.submissionId === submissionId) return true;
  const hits = recent(stamp?.hits ?? [], now);
  if (hits.length >= cap) return false;
  return now - (stamp?.at ?? 0) >= SUBMIT_GAP_MS;
}

export function nextStamp(stamp: PaceStamp | null, submissionId: string, now: number): PaceStamp {
  return {
    at: now,
    submissionId: submissionId || stamp?.submissionId || "",
    hits: recent([...(stamp?.hits ?? []), now], now),
  };
}
