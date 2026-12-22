/** Send rate from the moment the queue started. Null until the send has run long enough to measure. */
export function formatSendPace(
  sent: number,
  remaining: number | undefined,
  startedAt: string | null | undefined,
  now = Date.now()
): string | null {
  if (!startedAt || sent < 1) return null;
  const started = Date.parse(startedAt);
  if (!Number.isFinite(started)) return null;
  const elapsedMs = now - started;
  if (elapsedMs < 10_000) return null;
  const perMinute = Math.max(1, Math.round(sent / (elapsedMs / 60_000)));
  const rate = `${perMinute.toLocaleString("en-US")}/min`;
  if (typeof remaining !== "number" || remaining <= 0) return rate;
  const minutesLeft = remaining / perMinute;
  const left = minutesLeft < 1 ? "under a minute left" : `about ${Math.round(minutesLeft)} min left`;
  return `${rate} · ${left}`;
}
