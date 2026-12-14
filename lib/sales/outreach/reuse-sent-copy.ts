import { isExternalSentDraft } from "@/lib/sales/outreach/external-sent";
import type { OutreachDraft } from "@/lib/sales/types";

const OPEN_DRAFT = new Set(["draft", "qa_flagged", "qa_passed"]);
const SENT_DRAFT = new Set(["approved", "approved_with_edits"]);

/**
 * Swap only the greeting name. Subject and every other line stay as sent.
 * Works for plain text and for the editor's `<p>Hi Leah,</p>` HTML.
 */
export function retargetSentEmail(body: string, toGreeting: string): string {
  const name = toGreeting.trim() || "there";
  if (!body) return body;
  return body.replace(/(^|[>\n])(\s*)Hi\s+[^,<\n]+?(?=\s*,)/, `$1$2Hi ${name}`);
}

export function personalizeSentCopy(
  sent: { subject: string; body: string },
  toGreeting: string
): { subject: string; body: string } {
  return {
    subject: sent.subject,
    body: retargetSentEmail(sent.body, toGreeting),
  };
}

export function visibleDraftCopy(draft: Pick<OutreachDraft, "aiSubject" | "aiBody" | "editedSubject" | "editedBody">): {
  subject: string;
  body: string;
} {
  return {
    subject: (draft.editedSubject ?? draft.aiSubject ?? "").trim(),
    body: (draft.editedBody ?? draft.aiBody ?? "").trim(),
  };
}

/** Most recently updated initial send on this opportunity, ignoring the "sent outside the app" stub. */
export function latestSentInitialCopy(drafts: OutreachDraft[]): { subject: string; body: string; contactId: string | null } | null {
  const sent = drafts
    .filter((draft) => (draft.kind ?? "initial") === "initial" && SENT_DRAFT.has(draft.status) && !isExternalSentDraft(draft))
    .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
  const top = sent[0];
  if (!top) return null;
  const copy = visibleDraftCopy(top);
  if (!copy.subject || !copy.body) return null;
  return { ...copy, contactId: top.contactId };
}

export function isOpenInitialDraft(draft: Pick<OutreachDraft, "kind" | "status" | "contactId">): boolean {
  return (draft.kind ?? "initial") === "initial" && OPEN_DRAFT.has(draft.status) && Boolean(draft.contactId);
}
