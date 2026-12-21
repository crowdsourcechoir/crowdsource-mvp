import { readWorkspaceSettings } from "@/lib/settings/store";
import { marketingDb } from "../db/client";
import { raiseDb } from "../db/errors";
import { getMarketingSettings } from "../db/settings";
import { resendConfigured } from "../providers/resend";
import { auditSendableHtml, checkListSend } from "./checks";
import { prepareSendVersion } from "./prepare";
import { runSendWorker } from "./worker";

export const RESEND_HOUR_CHOICES = [24, 48, 72] as const;

export function resendHoursOf(value: unknown): number | null {
  return value === 24 || value === 48 || value === 72 ? value : null;
}

export function sendIsDue(completedAt: string | null, hours: number, now = Date.now()): boolean {
  if (!completedAt) return false;
  const at = Date.parse(completedAt);
  return Number.isFinite(at) && now - at >= hours * 60 * 60 * 1000;
}

type SendRow = {
  id: string;
  campaign_id: string;
  status: string;
  subject: string;
  preview_text: string;
  from_name: string | null;
  from_email: string | null;
  reply_to: string | null;
  segment_id: string | null;
  completed_at: string | null;
  stats: Record<string, unknown> | null;
};

type DeliveryRow = {
  person_id: string;
  to_email: string;
  status: string;
  recorded_open_count: number;
};

type PersonRow = {
  id: string;
  normalized_email: string;
  communication_subscriptions: { status: string; channel: string; topic: string }[] | { status: string; channel: string; topic: string } | null;
  suppressions: { active: boolean; scope: string }[] | { active: boolean; scope: string } | null;
};

function asArray<T>(value: T[] | T | null | undefined): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function alreadyHandled(stats: Record<string, unknown> | null): boolean {
  if (!stats) return false;
  return typeof stats.resendOf === "string" || typeof stats.nonOpenerResend === "string";
}

async function sendableIds(personIds: string[]): Promise<Map<string, string>> {
  const db = marketingDb();
  const allowed = new Map<string, string>();
  for (let index = 0; index < personIds.length; index += 100) {
    const slice = personIds.slice(index, index + 100);
    const { data, error } = await db
      .from("people")
      .select("id, normalized_email, communication_subscriptions (status, channel, topic), suppressions (active, scope)")
      .in("id", slice);
    raiseDb(error);
    for (const row of (data ?? []) as PersonRow[]) {
      const subscription = asArray(row.communication_subscriptions).find(
        (item) => item.channel === "email" && item.topic === "marketing" && item.status === "subscribed"
      );
      const suppressed = asArray(row.suppressions).some(
        (item) => item.active && (item.scope === "marketing" || item.scope === "all_email")
      );
      if (subscription && !suppressed) allowed.set(row.id, row.normalized_email);
    }
  }
  return allowed;
}

async function markOriginal(sendId: string, stats: Record<string, unknown> | null, value: string): Promise<void> {
  const db = marketingDb();
  const { error } = await db
    .from("campaign_sends")
    .update({ stats: { ...(stats ?? {}), nonOpenerResend: value }, updated_at: new Date().toISOString() })
    .eq("id", sendId);
  raiseDb(error);
}

async function queueResend(original: SendRow, people: { personId: string; email: string }[]): Promise<string | null> {
  const settings = await getMarketingSettings();
  const db = marketingDb();
  const { data, error } = await db
    .from("campaign_sends")
    .insert({
      campaign_id: original.campaign_id,
      status: "draft",
      subject: original.subject,
      preview_text: original.preview_text,
      from_name: original.from_name,
      from_email: original.from_email,
      reply_to: original.reply_to,
      segment_id: original.segment_id,
      stats: { resendOf: original.id, queued: people.length, sent: 0, failed: 0, remaining: people.length, skipped: 0 },
    })
    .select("id")
    .single();
  raiseDb(error);
  const sendId = String((data as { id: string }).id);
  const prepared = await prepareSendVersion(sendId);
  const ready = checkListSend({
    confirmPhrase: "SEND",
    sendsEnabled: settings.sendsEnabled,
    fromEmail: prepared.fromEmail,
    physicalAddress: prepared.physicalAddress,
    companyName: prepared.companyName,
    segmentId: prepared.segmentId || original.segment_id || "resend",
    resendConfigured: resendConfigured(),
    unsubscribeSecret: process.env.MARKETING_UNSUBSCRIBE_SECRET?.trim() ?? "",
  });
  if (!ready.ok) {
    await db.from("campaign_sends").update({ status: "failed", updated_at: new Date().toISOString() }).eq("id", sendId);
    return null;
  }
  const htmlProblem = auditSendableHtml(prepared.html);
  if (htmlProblem) {
    await db.from("campaign_sends").update({ status: "failed", updated_at: new Date().toISOString() }).eq("id", sendId);
    return null;
  }
  const now = new Date().toISOString();
  const { error: updateError } = await db
    .from("campaign_sends")
    .update({
      status: "sending",
      from_name: prepared.fromName,
      from_email: prepared.fromEmail,
      reply_to: prepared.replyTo,
      document_version_id: prepared.versionId,
      started_at: now,
      stats: { resendOf: original.id, queued: people.length, sent: 0, failed: 0, remaining: people.length, skipped: 0 },
      updated_at: now,
    })
    .eq("id", sendId);
  raiseDb(updateError);
  for (let index = 0; index < people.length; index += 200) {
    const group = people.slice(index, index + 200);
    const { error: deliveryError } = await db.from("email_deliveries").upsert(
      group.map((person) => ({
        campaign_send_id: sendId,
        person_id: person.personId,
        to_email: person.email,
        status: "queued",
        provider: "resend",
      })),
      { onConflict: "campaign_send_id,person_id", ignoreDuplicates: true }
    );
    raiseDb(deliveryError);
  }
  await runSendWorker(sendId, { budgetMs: 20_000, chain: true });
  return sendId;
}

/** Mail the same campaign again to people with no recorded open, after the delay in Settings. */
export async function resendToNonOpeners(now = Date.now()): Promise<{ hours: number | null; started: string[]; skipped: number }> {
  const hours = resendHoursOf((await readWorkspaceSettings()).settings.marketingResendHours);
  if (!hours) return { hours: null, started: [], skipped: 0 };
  const settings = await getMarketingSettings();
  if (!settings.sendsEnabled) return { hours, started: [], skipped: 0 };

  const db = marketingDb();
  const { data, error } = await db
    .from("campaign_sends")
    .select("id, campaign_id, status, subject, preview_text, from_name, from_email, reply_to, segment_id, completed_at, stats")
    .in("status", ["sent", "partially_failed"])
    .order("completed_at", { ascending: true })
    .limit(40);
  raiseDb(error);
  const sends = (data ?? []) as SendRow[];
  const started: string[] = [];
  let skipped = 0;
  for (const send of sends) {
    if (alreadyHandled(send.stats) || !sendIsDue(send.completed_at, hours, now)) {
      skipped += 1;
      continue;
    }
    const { data: deliveries, error: deliveryError } = await db
      .from("email_deliveries")
      .select("person_id, to_email, status, recorded_open_count")
      .eq("campaign_send_id", send.id)
      .in("status", ["sent", "delivered", "delayed"])
      .eq("recorded_open_count", 0);
    raiseDb(deliveryError);
    const rows = (deliveries ?? []) as DeliveryRow[];
    const allowed = await sendableIds(rows.map((row) => row.person_id));
    const people = rows
      .filter((row) => allowed.has(row.person_id))
      .map((row) => ({ personId: row.person_id, email: allowed.get(row.person_id) || row.to_email }));
    if (people.length === 0) {
      await markOriginal(send.id, send.stats, "none");
      skipped += 1;
      continue;
    }
    const resendId = await queueResend(send, people);
    if (!resendId) {
      skipped += 1;
      continue;
    }
    await markOriginal(send.id, send.stats, resendId);
    started.push(resendId);
  }
  return { hours, started, skipped };
}
