import { marketingDb } from "../db/client";
import { raiseDb } from "../db/errors";
import { listResendEmails, type ResendListedEmail } from "../providers/resend";
import { statusFromResendEvent } from "./engagement";
import { forwardStatus } from "./webhook";

type DeliverySyncRow = {
  id: string;
  campaign_send_id: string;
  status: string;
  to_email: string;
  last_error: string | null;
  provider_message_id: string | null;
  recorded_open_count: number;
  click_count: number;
  delivered_at: string | null;
};

export type ResendSyncResult = {
  listed: number;
  matched: number;
  updated: number;
};

function recipientKey(email: string): string {
  return email.trim().toLowerCase();
}

function remoteForRow(
  row: DeliverySyncRow,
  subject: string,
  byId: Map<string, ResendListedEmail>,
  byRecipientSubject: Map<string, ResendListedEmail>
): ResendListedEmail | undefined {
  if (row.provider_message_id) {
    const byMessage = byId.get(row.provider_message_id);
    if (byMessage) return byMessage;
  }
  return byRecipientSubject.get(`${recipientKey(row.to_email)}\n${subject}`);
}

async function applyPatches(patches: { id: string; patch: Record<string, unknown> }[]): Promise<void> {
  const db = marketingDb();
  for (let index = 0; index < patches.length; index += 25) {
    const slice = patches.slice(index, index + 25);
    const results = await Promise.all(
      slice.map(({ id, patch }) => db.from("email_deliveries").update(patch).eq("id", id))
    );
    for (const result of results) raiseDb(result.error);
  }
}

/** Copy Resend last_event onto campaign deliveries when webhooks have not landed yet. */
export async function syncResendEngagement(sendIds: string[]): Promise<ResendSyncResult> {
  const ids = Array.from(new Set(sendIds.filter(Boolean)));
  if (!ids.length) return { listed: 0, matched: 0, updated: 0 };
  const listed = await listResendEmails(120, true);
  const byId = new Map(listed.map((email) => [email.id, email]));
  const byRecipientSubject = new Map<string, ResendListedEmail>();
  for (const email of listed) {
    const subject = email.subject.trim().toLowerCase();
    for (const to of email.to) {
      const key = `${recipientKey(to)}\n${subject}`;
      if (recipientKey(to) && !byRecipientSubject.has(key)) byRecipientSubject.set(key, email);
    }
  }

  const db = marketingDb();
  const { data: sends, error: sendError } = await db.from("campaign_sends").select("id, subject").in("id", ids);
  raiseDb(sendError);
  const subjects = new Map(
    ((sends ?? []) as { id: string; subject: string | null }[]).map((send) => [send.id, (send.subject || "").trim().toLowerCase()])
  );
  const rows: DeliverySyncRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("email_deliveries")
      .select("id, campaign_send_id, status, to_email, last_error, provider_message_id, recorded_open_count, click_count, delivered_at")
      .in("campaign_send_id", ids)
      .range(from, from + 999);
    raiseDb(error);
    const page = (data ?? []) as DeliverySyncRow[];
    rows.push(...page);
    if (page.length < 1000) break;
  }

  const now = new Date().toISOString();
  const patches: { id: string; patch: Record<string, unknown> }[] = [];
  let matched = 0;
  for (const row of rows) {
    const remote = remoteForRow(row, subjects.get(row.campaign_send_id) ?? "", byId, byRecipientSubject);
    if (!remote) continue;
    matched += 1;
    const nextStatus = statusFromResendEvent(remote.last_event);
    const advanced = forwardStatus(row.status, nextStatus);
    const opened = remote.last_event === "opened" || remote.last_event === "clicked";
    const clicked = remote.last_event === "clicked";
    const patch: Record<string, unknown> = {};
    if (!row.provider_message_id) patch.provider_message_id = remote.id;
    if (advanced) {
      patch.status = advanced;
      if (advanced === "delivered" && !row.delivered_at) patch.delivered_at = now;
      if ((advanced === "failed" || advanced === "bounced") && !row.last_error) {
        patch.last_error = advanced === "bounced" ? "Resend bounced" : "Resend failed";
      }
    }
    if (opened && (row.recorded_open_count ?? 0) < 1) {
      patch.recorded_open_count = 1;
      patch.first_recorded_open_at = now;
      patch.last_recorded_open_at = now;
      if (!row.delivered_at && row.status !== "delivered") patch.delivered_at = now;
    }
    if (clicked && (row.click_count ?? 0) < 1) {
      patch.click_count = 1;
      patch.first_click_at = now;
      patch.last_click_at = now;
    }
    if (!Object.keys(patch).length) continue;
    patches.push({ id: row.id, patch: { ...patch, updated_at: now } });
  }
  await applyPatches(patches);
  return { listed: listed.length, matched, updated: patches.length };
}
