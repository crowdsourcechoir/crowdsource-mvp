export type DeliveryEngagementRow = {
  status: string;
  recordedOpenCount: number;
  clickCount: number;
};

export type EngagementStats = {
  delivered: number;
  bounced: number;
  complained: number;
  opened: number;
  clicked: number;
  unsubscribed: number;
};

export function rate(part: number, whole: number): string {
  if (!whole) return "—";
  return `${Math.round((part / whole) * 1000) / 10}%`;
}

/** Map a Resend last_event onto the delivery status Octo stores. Opens and clicks count as delivered. */
export function statusFromResendEvent(lastEvent: string | null | undefined): string | null {
  if (lastEvent === "delivered" || lastEvent === "opened" || lastEvent === "clicked") return "delivered";
  if (lastEvent === "bounced") return "bounced";
  if (lastEvent === "complained") return "complained";
  if (lastEvent === "failed") return "failed";
  if (lastEvent === "delivery_delayed") return "delayed";
  if (lastEvent === "sent" || lastEvent === "queued" || lastEvent === "scheduled") return "sent";
  if (lastEvent === "suppressed") return "suppressed";
  if (lastEvent === "canceled") return "failed";
  return null;
}

/** Unique recipients. Opens are recorded opens, not a promise the inbox showed the message. */
export function engagementStats(rows: DeliveryEngagementRow[], unsubscribedEvents: number): EngagementStats {
  let delivered = 0;
  let bounced = 0;
  let complained = 0;
  let opened = 0;
  let clicked = 0;
  for (const row of rows) {
    const recordedOpen = row.recordedOpenCount > 0;
    const recordedClick = row.clickCount > 0;
    if (row.status === "bounced") bounced += 1;
    if (row.status === "complained") complained += 1;
    if (row.status === "delivered" || row.status === "complained" || recordedOpen || recordedClick) delivered += 1;
    if (recordedOpen) opened += 1;
    if (recordedClick) clicked += 1;
  }
  return {
    delivered,
    bounced,
    complained,
    opened,
    clicked,
    unsubscribed: unsubscribedEvents + complained,
  };
}
