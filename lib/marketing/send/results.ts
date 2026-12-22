import { marketingDb } from "../db/client";
import { raiseDb } from "../db/errors";
import { getCampaignBundle } from "../db/campaigns";
import { rate } from "./engagement";
import { refreshSendStats } from "./stats";
import { syncResendEngagement } from "./sync-resend";

export type CampaignResultRecipient = {
  id: string;
  email: string;
  status: string;
  opened: boolean;
  clicked: boolean;
  unsubscribed: boolean;
  lastError: string | null;
};

export type CampaignResults = {
  campaignId: string;
  name: string;
  subject: string;
  status: string;
  sent: number;
  delivered: number;
  bounced: number;
  failed: number;
  remaining: number;
  complained: number;
  opened: number;
  clicked: number;
  unsubscribed: number;
  deliveryRate: string;
  bounceRate: string;
  openRate: string;
  clickRate: string;
  unsubscribeRate: string;
  resendListed: number;
  resendMatched: number;
  recipients: CampaignResultRecipient[];
};

async function loadUnsubscribedDeliveryIds(sendId: string): Promise<Set<string>> {
  const db = marketingDb();
  const ids = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("email_events")
      .select("delivery_id")
      .eq("campaign_send_id", sendId)
      .eq("event_type", "unsubscribed")
      .range(from, from + 999);
    raiseDb(error);
    const page = (data ?? []) as { delivery_id: string | null }[];
    for (const row of page) {
      if (row.delivery_id) ids.add(row.delivery_id);
    }
    if (page.length < 1000) break;
  }
  return ids;
}

async function loadRecipients(sendId: string): Promise<CampaignResultRecipient[]> {
  const db = marketingDb();
  const rows: {
    id: string;
    to_email: string;
    status: string;
    recorded_open_count: number;
    click_count: number;
    last_error: string | null;
  }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("email_deliveries")
      .select("id, to_email, status, recorded_open_count, click_count, last_error")
      .eq("campaign_send_id", sendId)
      .order("to_email", { ascending: true })
      .range(from, from + 999);
    raiseDb(error);
    const page = (data ?? []) as typeof rows;
    rows.push(...page);
    if (page.length < 1000) break;
  }
  const unsubscribed = await loadUnsubscribedDeliveryIds(sendId);
  return rows.map((row) => ({
    id: row.id,
    email: row.to_email,
    status: row.status,
    opened: (row.recorded_open_count ?? 0) > 0,
    clicked: (row.click_count ?? 0) > 0,
    unsubscribed: unsubscribed.has(row.id),
    lastError: row.last_error,
  }));
}

export async function loadCampaignResults(campaignId: string): Promise<CampaignResults | null> {
  const bundle = await getCampaignBundle(campaignId);
  const email = bundle?.emails[0];
  if (!bundle || !email) return null;
  const sync = await syncResendEngagement([email.id]);
  await refreshSendStats(email.id);
  const refreshed = await getCampaignBundle(campaignId);
  const current = refreshed?.emails[0] ?? email;
  const stats = current.stats;
  const sent = stats.sent;
  const deliveredBase = stats.delivered || sent;
  return {
    campaignId,
    name: bundle.campaign.name,
    subject: current.subject,
    status: current.status,
    sent,
    delivered: stats.delivered,
    bounced: stats.bounced,
    failed: stats.failed,
    remaining: stats.remaining ?? 0,
    complained: stats.complained,
    opened: stats.opened,
    clicked: stats.clicked,
    unsubscribed: stats.unsubscribed,
    deliveryRate: rate(stats.delivered, sent),
    bounceRate: rate(stats.bounced, sent),
    openRate: rate(stats.opened, deliveredBase),
    clickRate: rate(stats.clicked, deliveredBase),
    unsubscribeRate: rate(stats.unsubscribed, deliveredBase),
    resendListed: sync.listed,
    resendMatched: sync.matched,
    recipients: await loadRecipients(current.id),
  };
}
