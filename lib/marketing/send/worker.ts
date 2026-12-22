import { waitUntil } from "@vercel/functions";
import { marketingDb } from "../db/client";
import { raiseDb } from "../db/errors";
import { migrateEmailDocument } from "../document/migrate";
import type { MailSender } from "../providers/types";
import { listResendEmails, resendSender } from "../providers/resend";
import { siteUrl } from "../../site-url";
import { blocksWholeSend, listFromProblem, quotaExceeded, resendEventFailed, resendEventMailed, retryableFailure, transientSendError } from "./checks";
import { liveUnsubscribeLink, messageForRecipient } from "./deliver";
import { refreshSendStats } from "./stats";
import type { PreparedSend } from "./prepare";

const BATCH = 100;
const MAX_ATTEMPTS = 5;

type DeliveryRow = {
  id: string;
  person_id: string;
  to_email: string;
  attempt_count: number;
  provider_message_id: string | null;
  claim_token?: string | null;
};

type SendRow = {
  id: string;
  status: string;
  subject: string;
  from_name: string | null;
  from_email: string | null;
  reply_to: string | null;
  document_version_id: string | null;
  stats: Record<string, unknown> | null;
};

export type WorkerResult = {
  claimed: number;
  sent: number;
  failed: number;
  remaining: number;
};

function isRateLimit(error: string | null | undefined): boolean {
  if (!error) return false;
  return /429|rate limit|too many requests/i.test(error);
}

async function countWhere(sendId: string, statuses: string[]): Promise<number> {
  const db = marketingDb();
  const { count, error } = await db
    .from("email_deliveries")
    .select("id", { count: "exact", head: true })
    .eq("campaign_send_id", sendId)
    .in("status", statuses);
  raiseDb(error);
  return count ?? 0;
}

export async function deliverySnapshot(sendId: string): Promise<{ queued: number; sent: number; failed: number; remaining: number }> {
  const accepted = await countWhere(sendId, ["sent", "delivered", "delayed", "bounced", "complained"]);
  const failed = await countWhere(sendId, ["failed"]);
  const remaining = await countWhere(sendId, ["queued", "sending"]);
  const cancelled = await countWhere(sendId, ["cancelled", "suppressed"]);
  return { queued: accepted + failed + remaining + cancelled, sent: accepted, failed, remaining };
}

export async function resetStaleClaims(): Promise<number> {
  const db = marketingDb();
  const cutoff = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const now = new Date().toISOString();
  const { data: stale, error } = await db
    .from("email_deliveries")
    .update({ status: "queued", claim_token: null, claimed_at: null, updated_at: now })
    .eq("status", "sending")
    .is("provider_message_id", null)
    .lt("claimed_at", cutoff)
    .select("id");
  raiseDb(error);
  const { data: unclaimed, error: unclaimedError } = await db
    .from("email_deliveries")
    .update({ status: "queued", claim_token: null, claimed_at: null, updated_at: now })
    .eq("status", "sending")
    .is("provider_message_id", null)
    .is("claimed_at", null)
    .select("id");
  raiseDb(unclaimedError);
  const { error: sentError } = await db
    .from("email_deliveries")
    .update({ status: "sent", updated_at: now })
    .eq("status", "sending")
    .not("provider_message_id", "is", null);
  raiseDb(sentError);
  return (stale?.length ?? 0) + (unclaimed?.length ?? 0);
}

export async function listSendingIds(): Promise<string[]> {
  const db = marketingDb();
  const { data, error } = await db.from("campaign_sends").select("id").eq("status", "sending").limit(20);
  raiseDb(error);
  return ((data ?? []) as { id: string }[]).map((row) => row.id);
}

async function loadSend(sendId: string): Promise<SendRow | null> {
  const db = marketingDb();
  const { data, error } = await db
    .from("campaign_sends")
    .select("id, status, subject, from_name, from_email, reply_to, document_version_id, stats")
    .eq("id", sendId)
    .maybeSingle();
  raiseDb(error);
  return (data as SendRow | null) ?? null;
}

async function loadPrepared(send: SendRow): Promise<PreparedSend | null> {
  if (!send.document_version_id || !send.from_email?.trim()) return null;
  const db = marketingDb();
  const { data, error } = await db
    .from("email_document_versions")
    .select("id, document_id, document, html, text_plain")
    .eq("id", send.document_version_id)
    .maybeSingle();
  raiseDb(error);
  if (!data) return null;
  const version = data as { id: string; document_id: string; document: unknown; html: string; text_plain: string };
  const document = migrateEmailDocument(version.document);
  return {
    sendId: send.id,
    campaignId: "",
    documentId: version.document_id,
    versionId: version.id,
    document,
    html: version.html,
    text: version.text_plain,
    subject: send.subject || "Crowdsource Choir",
    previewText: "",
    fromName: send.from_name || "Crowdsource Choir",
    fromEmail: send.from_email.trim(),
    replyTo: send.reply_to,
    segmentId: null,
    companyName: "",
    physicalAddress: "",
  };
}

async function claimQueued(sendId: string): Promise<DeliveryRow[]> {
  const db = marketingDb();
  const { data, error } = await db
    .from("email_deliveries")
    .select("id, person_id, to_email, attempt_count, provider_message_id")
    .eq("campaign_send_id", sendId)
    .eq("status", "queued")
    .order("created_at", { ascending: true })
    .limit(BATCH);
  raiseDb(error);
  const rows = (data ?? []) as DeliveryRow[];
  if (!rows.length) return [];
  const now = new Date().toISOString();
  const token = crypto.randomUUID();
  const { data: saved, error: updateError } = await db
    .from("email_deliveries")
    .update({
      status: "sending",
      claim_token: token,
      claimed_at: now,
      updated_at: now,
    })
    .in(
      "id",
      rows.map((row) => row.id)
    )
    .eq("status", "queued")
    .select("id, person_id, to_email, attempt_count, provider_message_id");
  raiseDb(updateError);
  return ((saved ?? []) as DeliveryRow[]).map((row) => ({ ...row, claim_token: token }));
}

async function patchClaimed(token: string, ids: string[], patch: Record<string, unknown>): Promise<void> {
  if (!ids.length) return;
  const db = marketingDb();
  const { error } = await db
    .from("email_deliveries")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .in("id", ids)
    .eq("claim_token", token);
  raiseDb(error);
}

async function markSent(sendId: string, rows: { row: DeliveryRow; providerId: string }[]): Promise<void> {
  if (!rows.length) return;
  const db = marketingDb();
  const now = new Date().toISOString();
  const { error } = await db.from("email_deliveries").upsert(
    rows.map(({ row, providerId }) => ({
      id: row.id,
      campaign_send_id: sendId,
      person_id: row.person_id,
      to_email: row.to_email,
      status: "sent",
      provider: "resend",
      provider_message_id: providerId,
      sent_at: now,
      last_error: null,
      claim_token: null,
      attempt_count: row.attempt_count,
      updated_at: now,
    })),
    { onConflict: "id" }
  );
  raiseDb(error);
}

type UnmailedRow = { id: string; status: string; last_error: string | null; provider_message_id: string | null };

async function loadDeliveryRows(sendId: string, statuses: string[]): Promise<UnmailedRow[]> {
  const db = marketingDb();
  const rows: UnmailedRow[] = [];
  for (let from = 0; from < 20_000; from += 1000) {
    const { data, error } = await db
      .from("email_deliveries")
      .select("id, status, last_error, provider_message_id")
      .eq("campaign_send_id", sendId)
      .in("status", statuses)
      .range(from, from + 999);
    raiseDb(error);
    const page = (data ?? []) as UnmailedRow[];
    rows.push(...page);
    if (page.length < 1000) break;
  }
  return rows;
}

/** Put retryable failures back in the queue so a stalled send can continue. */
async function requeueTransientFailures(sendId: string): Promise<void> {
  const db = marketingDb();
  const rows = await loadDeliveryRows(sendId, ["failed"]);
  const ids = rows
    .filter((row) => !row.provider_message_id && transientSendError(row.last_error))
    .map((row) => row.id);
  if (!ids.length) return;
  const { error: updateError } = await db
    .from("email_deliveries")
    .update({
      status: "queued",
      claim_token: null,
      claimed_at: null,
      attempt_count: 0,
      updated_at: new Date().toISOString(),
    })
    .in("id", ids)
    .eq("status", "failed")
    .is("provider_message_id", null);
  raiseDb(updateError);
}

type SendDeliveryRow = UnmailedRow & { to_email: string };

async function loadSendDeliveries(sendId: string): Promise<SendDeliveryRow[]> {
  const db = marketingDb();
  const rows: SendDeliveryRow[] = [];
  for (let from = 0; from < 20_000; from += 1000) {
    const { data, error } = await db
      .from("email_deliveries")
      .select("id, status, last_error, provider_message_id, to_email")
      .eq("campaign_send_id", sendId)
      .range(from, from + 999);
    raiseDb(error);
    const page = (data ?? []) as SendDeliveryRow[];
    rows.push(...page);
    if (page.length < 1000) break;
  }
  return rows;
}

/** Mark rows Resend later failed, including ones the worker recorded as sent. */
async function markResendFailures(sendId: string): Promise<void> {
  const send = await loadSend(sendId);
  if (!send) return;
  const listed = await listResendEmails();
  if (!listed.length) return;
  const subject = (send.subject || "").trim().toLowerCase();
  const failedIds = new Set<string>();
  const mailedIds = new Set<string>();
  const failedRecipients = new Set<string>();
  const mailedRecipients = new Set<string>();
  for (const email of listed) {
    if (subject && email.subject.trim().toLowerCase() !== subject) continue;
    const recipients = email.to.map((value) => value.trim().toLowerCase()).filter(Boolean);
    if (resendEventFailed(email.last_event)) {
      failedIds.add(email.id);
      for (const recipient of recipients) failedRecipients.add(recipient);
    } else if (resendEventMailed(email.last_event)) {
      mailedIds.add(email.id);
      for (const recipient of recipients) mailedRecipients.add(recipient);
    }
  }
  const rows = await loadSendDeliveries(sendId);
  const ids = rows
    .filter((row) => {
      if (row.status === "delivered" || row.status === "bounced" || row.status === "complained" || row.status === "suppressed") return false;
      if (row.provider_message_id && mailedIds.has(row.provider_message_id)) return false;
      if (mailedRecipients.has(row.to_email.trim().toLowerCase())) return false;
      if (row.provider_message_id && failedIds.has(row.provider_message_id)) return true;
      return failedRecipients.has(row.to_email.trim().toLowerCase());
    })
    .map((row) => row.id);
  if (!ids.length) return;
  const db = marketingDb();
  const now = new Date().toISOString();
  for (let index = 0; index < ids.length; index += 200) {
    const { error } = await db
      .from("email_deliveries")
      .update({ status: "failed", last_error: "Resend failed", updated_at: now })
      .in("id", ids.slice(index, index + 200))
      .in("status", ["sent", "delayed", "failed", "queued", "sending", "cancelled"]);
    raiseDb(error);
  }
}

/** Requeue people who never got the email. Rows Resend already mailed stay mailed. */
export async function requeueUnmailed(sendId: string): Promise<number> {
  await markResendFailures(sendId);
  const db = marketingDb();
  const now = new Date().toISOString();
  const rows = await loadDeliveryRows(sendId, ["failed", "cancelled"]);
  const ids = rows
    .filter((row) => {
      if (row.status === "cancelled") return true;
      return retryableFailure(row.last_error);
    })
    .map((row) => row.id);
  if (!ids.length) return 0;
  for (let index = 0; index < ids.length; index += 200) {
    const group = ids.slice(index, index + 200);
    const { error: updateError } = await db
      .from("email_deliveries")
      .update({
        status: "queued",
        provider_message_id: null,
        claim_token: null,
        claimed_at: null,
        attempt_count: 1,
        last_error: null,
        updated_at: now,
      })
      .in("id", group)
      .in("status", ["failed", "cancelled"]);
    raiseDb(updateError);
  }
  return ids.length;
}

async function noteSendError(sendId: string, reason: string): Promise<void> {
  const db = marketingDb();
  const send = await loadSend(sendId);
  const now = new Date().toISOString();
  const { error } = await db
    .from("campaign_sends")
    .update({
      stats: { ...(send?.stats ?? {}), lastError: reason, lastErrorAt: now },
      updated_at: now,
    })
    .eq("id", sendId);
  raiseDb(error);
}

async function peopleById(ids: string[]): Promise<Map<string, { firstName: string | null; displayName: string | null; city: string | null; subscriptionId: string | null }>> {
  const db = marketingDb();
  const { data, error } = await db
    .from("people")
    .select("id, first_name, display_name, city, communication_subscriptions (id, channel, topic)")
    .in("id", ids);
  raiseDb(error);
  const map = new Map<string, { firstName: string | null; displayName: string | null; city: string | null; subscriptionId: string | null }>();
  for (const row of (data ?? []) as Array<{
    id: string;
    first_name: string | null;
    display_name: string | null;
    city: string | null;
    communication_subscriptions: { id: string; channel: string; topic: string }[] | { id: string; channel: string; topic: string } | null;
  }>) {
    const subscriptions = row.communication_subscriptions
      ? Array.isArray(row.communication_subscriptions)
        ? row.communication_subscriptions
        : [row.communication_subscriptions]
      : [];
    const subscription = subscriptions.find((item) => item.channel === "email" && item.topic === "marketing");
    map.set(row.id, {
      firstName: row.first_name,
      displayName: row.display_name,
      city: row.city,
      subscriptionId: subscription?.id ?? null,
    });
  }
  return map;
}

/** Stop a queue that cannot be mailed. If nobody was accepted, the campaign goes back to draft. */
async function parkUnsentSend(sendId: string, reason: string): Promise<void> {
  const db = marketingDb();
  const now = new Date().toISOString();
  const { count, error: countError } = await db
    .from("email_deliveries")
    .select("id", { count: "exact", head: true })
    .eq("campaign_send_id", sendId)
    .not("provider_message_id", "is", null);
  raiseDb(countError);
  const mailed = count ?? 0;
  if (mailed === 0) {
    const { error: deleteError } = await db.from("email_deliveries").delete().eq("campaign_send_id", sendId);
    raiseDb(deleteError);
    const { error } = await db
      .from("campaign_sends")
      .update({
        status: "draft",
        started_at: null,
        completed_at: null,
        stats: { queued: 0, sent: 0, failed: 0, remaining: 0, lastError: reason, lastErrorAt: now },
        updated_at: now,
      })
      .eq("id", sendId);
    raiseDb(error);
    return;
  }
  const { error: cancelError } = await db
    .from("email_deliveries")
    .update({ status: "cancelled", last_error: reason, claim_token: null, updated_at: now })
    .eq("campaign_send_id", sendId)
    .is("provider_message_id", null);
  raiseDb(cancelError);
  const send = await loadSend(sendId);
  const autoResumeAt = typeof send?.stats?.autoResumeAt === "string" ? send.stats.autoResumeAt : null;
  const { error } = await db
    .from("campaign_sends")
    .update({
      status: "partially_failed",
      completed_at: now,
      stats: {
        sent: mailed,
        remaining: 0,
        lastError: reason,
        lastErrorAt: now,
        ...(autoResumeAt ? { autoResumeAt } : {}),
      },
      updated_at: now,
    })
    .eq("id", sendId);
  raiseDb(error);
}

/** Keep the campaign row current while a long send is still running. */
async function writeSendProgress(sendId: string): Promise<void> {
  const db = marketingDb();
  const snapshot = await deliverySnapshot(sendId);
  const { data, error } = await db.from("campaign_sends").select("stats").eq("id", sendId).maybeSingle();
  raiseDb(error);
  const stats = ((data as { stats: Record<string, unknown> | null } | null)?.stats ?? {}) as Record<string, unknown>;
  const { error: updateError } = await db
    .from("campaign_sends")
    .update({
      stats: {
        ...stats,
        queued: snapshot.queued,
        sent: snapshot.sent,
        failed: snapshot.failed,
        remaining: snapshot.remaining,
      },
      updated_at: new Date().toISOString(),
    })
    .eq("id", sendId);
  raiseDb(updateError);
}

async function finishSend(sendId: string): Promise<WorkerResult> {
  const db = marketingDb();
  const send = await loadSend(sendId);
  const snapshot = await deliverySnapshot(sendId);
  if (!send || send.status === "cancelled") {
    return { claimed: 0, sent: snapshot.sent, failed: snapshot.failed, remaining: snapshot.remaining };
  }
  const skipped = Number(send.stats?.skipped ?? 0);
  let status = send.status;
  let completedAt: string | null = null;
  if (snapshot.remaining === 0 && send.status === "sending") {
    completedAt = new Date().toISOString();
    status = snapshot.sent > 0 && snapshot.failed > 0 ? "partially_failed" : snapshot.sent > 0 ? "sent" : "failed";
  }
  const { error } = await db
    .from("campaign_sends")
    .update({
      status,
      completed_at: completedAt,
      stats: {
        queued: snapshot.queued,
        sent: snapshot.sent,
        failed: snapshot.failed,
        remaining: snapshot.remaining,
        skipped,
        ...(typeof send.stats?.autoResumeAt === "string" ? { autoResumeAt: send.stats.autoResumeAt } : {}),
        ...(typeof send.stats?.resumeKey === "string" ? { resumeKey: send.stats.resumeKey } : {}),
        ...(snapshot.failed > 0 && typeof send.stats?.lastError === "string" ? { lastError: send.stats.lastError } : {}),
        ...(snapshot.failed > 0 && typeof send.stats?.lastErrorAt === "string" ? { lastErrorAt: send.stats.lastErrorAt } : {}),
      },
      updated_at: new Date().toISOString(),
    })
    .eq("id", sendId);
  raiseDb(error);
  await refreshSendStats(sendId);
  return { claimed: 0, sent: snapshot.sent, failed: snapshot.failed, remaining: snapshot.remaining };
}

const MAX_CHAIN_HOPS = 40;

function scheduleContinuation(sendId: string, hops: number): void {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || hops > MAX_CHAIN_HOPS) return;
  const job = fetch(
    `${siteUrl()}/api/marketing/cron/send?sendId=${encodeURIComponent(sendId)}&hops=${hops}`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}` },
    }
  ).then(() => undefined);
  try {
    waitUntil(job);
  } catch {
    void job;
  }
}

async function reclaimSend(sendId: string): Promise<void> {
  const db = marketingDb();
  const now = new Date().toISOString();
  const { error } = await db
    .from("email_deliveries")
    .update({ status: "queued", claim_token: null, claimed_at: null, updated_at: now })
    .eq("campaign_send_id", sendId)
    .eq("status", "sending")
    .is("provider_message_id", null);
  raiseDb(error);
  const { error: sentError } = await db
    .from("email_deliveries")
    .update({ status: "sent", updated_at: now })
    .eq("campaign_send_id", sendId)
    .eq("status", "sending")
    .not("provider_message_id", "is", null);
  raiseDb(sentError);
}

export async function runSendWorker(
  sendId: string,
  options?: { budgetMs?: number; sender?: MailSender; chain?: boolean; hops?: number }
): Promise<WorkerResult> {
  const budgetMs = options?.budgetMs ?? 240_000;
  const sender = options?.sender ?? resendSender();
  const started = Date.now();
  let claimed = 0;
  let halt = false;
  let pauseChain = false;
  await reclaimSend(sendId);
  await requeueTransientFailures(sendId);

  while (Date.now() - started < budgetMs) {
    const send = await loadSend(sendId);
    if (!send || send.status === "cancelled") break;
    if (send.status !== "sending") break;
    const fromProblem = listFromProblem(send.from_email ?? "", send.reply_to);
    if (fromProblem) {
      await parkUnsentSend(sendId, fromProblem);
      halt = true;
      break;
    }
    const prepared = await loadPrepared(send);
    if (!prepared) {
      await parkUnsentSend(sendId, "This send is missing a saved version. Nothing further was mailed.");
      halt = true;
      break;
    }

    const batch = await claimQueued(sendId);
    if (batch.length === 0) break;
    claimed += batch.length;
    const people = await peopleById(batch.map((row) => row.person_id));
    const outbound: { row: DeliveryRow; priorAttempt: number; message: ReturnType<typeof messageForRecipient> }[] = [];

    for (const row of batch) {
      const priorAttempt = row.attempt_count;
      row.attempt_count += 1;
      if (row.provider_message_id) {
        await markSent(sendId, [{ row, providerId: row.provider_message_id }]);
        continue;
      }
      if (row.attempt_count > MAX_ATTEMPTS) {
        await patchClaimed(row.claim_token ?? "", [row.id], { status: "failed", last_error: "Too many attempts", attempt_count: row.attempt_count });
        continue;
      }
      const person = people.get(row.person_id);
      if (!person?.subscriptionId) {
        await patchClaimed(row.claim_token ?? "", [row.id], { status: "failed", last_error: "Missing subscription", attempt_count: row.attempt_count });
        continue;
      }
      const message = messageForRecipient({
        prepared,
        to: row.to_email,
        firstName: person.firstName,
        displayName: person.displayName,
        city: person.city,
        unsubscribe: liveUnsubscribeLink(row.person_id, person.subscriptionId),
        subject: prepared.subject,
        idempotencyKey:
          typeof send.stats?.resumeKey === "string" && send.stats.resumeKey
            ? `delivery:${row.id}:${send.stats.resumeKey}`
            : `delivery:${row.id}`,
      });
      if (message.html.includes("{{")) {
        await patchClaimed(row.claim_token ?? "", [row.id], {
          status: "failed",
          last_error: "Unresolved personalization token",
          attempt_count: row.attempt_count,
        });
        continue;
      }
      outbound.push({ row, priorAttempt, message });
    }

    const messages = outbound.map((item) => item.message);

    if (messages.length === 0) continue;
    let outcomes;
    try {
      outcomes = await sender.sendBatch(messages);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Resend request failed";
      if (blocksWholeSend(message)) {
        await parkUnsentSend(sendId, `${message} Nothing further was mailed.`);
        halt = true;
        break;
      }
      const token = outbound[0]?.row.claim_token ?? "";
      const ids = outbound.map((item) => item.row.id);
      if (quotaExceeded(message)) {
        await patchClaimed(token, ids, { status: "queued", claim_token: null, claimed_at: null, last_error: message });
        await noteSendError(sendId, `${message} The rest of the list is still queued.`);
        pauseChain = true;
        break;
      }
      const rateLimited = isRateLimit(message);
      await patchClaimed(token, ids, {
        status: "queued",
        claim_token: null,
        claimed_at: null,
        last_error: message,
      });
      if (rateLimited) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        continue;
      }
      break;
    }

    const token = outbound[0]?.row.claim_token ?? "";
    const sentRows: { row: DeliveryRow; providerId: string }[] = [];
    const retryIds: string[] = [];
    const failedIds: string[] = [];
    let rateLimited = false;
    let batchError = "";
    for (let index = 0; index < outbound.length; index += 1) {
      const item = outbound[index];
      const outcome = outcomes[index];
      if (!item) continue;
      if (outcome?.id) {
        sentRows.push({ row: item.row, providerId: outcome.id });
        continue;
      }
      const error = outcome?.error || "Resend rejected the message";
      batchError = error;
      if (isRateLimit(error) || quotaExceeded(error)) {
        rateLimited = true;
        retryIds.push(item.row.id);
        continue;
      }
      if (item.row.attempt_count >= MAX_ATTEMPTS && !transientSendError(error)) failedIds.push(item.row.id);
      else retryIds.push(item.row.id);
    }
    await markSent(sendId, sentRows);
    await patchClaimed(token, retryIds, { status: "queued", claim_token: null, claimed_at: null, last_error: batchError || null });
    await patchClaimed(token, failedIds, { status: "failed", last_error: batchError || "Resend rejected the message" });
    const counted = outbound.filter((item) => !(rateLimited && retryIds.includes(item.row.id)));
    const byAttempt = new Map<number, string[]>();
    for (const item of counted) {
      const ids = byAttempt.get(item.row.attempt_count) ?? [];
      ids.push(item.row.id);
      byAttempt.set(item.row.attempt_count, ids);
    }
    for (const [attempt, ids] of Array.from(byAttempt.entries())) {
      const db = marketingDb();
      const { error: attemptError } = await db
        .from("email_deliveries")
        .update({ attempt_count: attempt, updated_at: new Date().toISOString() })
        .in("id", ids);
      raiseDb(attemptError);
    }
    const accepted = sentRows.length;
    const senderBlocked = accepted === 0 && outcomes.some((outcome) => blocksWholeSend(outcome?.error));
    if (senderBlocked) {
      await parkUnsentSend(sendId, `${outcomes.find((outcome) => outcome?.error)?.error || "Resend rejected the sender."} Nothing further was mailed.`);
      halt = true;
      break;
    }
    if (accepted === 0 && quotaExceeded(batchError)) {
      await noteSendError(sendId, `${batchError} The rest of the list is still queued.`);
      pauseChain = true;
      break;
    }
    await writeSendProgress(sendId);
    if (rateLimited) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      continue;
    }
    if (accepted === 0) break;
  }

  if (halt) {
    const snapshot = await deliverySnapshot(sendId);
    return { claimed, sent: snapshot.sent, failed: snapshot.failed, remaining: 0 };
  }

  const snapshot = await finishSend(sendId);
  if (options?.chain && !pauseChain && snapshot.remaining > 0) scheduleContinuation(sendId, (options.hops ?? 0) + 1);
  return { ...snapshot, claimed };
}
