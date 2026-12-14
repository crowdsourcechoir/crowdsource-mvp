/**
 * LinkedIn outreach is manual (Joel sends from his own account), so the app only records what he
 * did. State lives in `contacts.import_metadata.linkedin`, which needs no schema change.
 */
export type LinkedinOutreachState = {
  sentAt: string | null;
  repliedAt: string | null;
  /** Which message Joel used: the short connection note or a direct message. */
  kind: "connection_note" | "direct_message" | null;
};

export type LinkedinAction = "sent" | "replied" | "reset";

const EMPTY: LinkedinOutreachState = { sentAt: null, repliedAt: null, kind: null };

export function readLinkedinState(
  metadata: Record<string, unknown> | null | undefined
): LinkedinOutreachState {
  const raw = metadata?.linkedin;
  if (!raw || typeof raw !== "object") return { ...EMPTY };
  const row = raw as Record<string, unknown>;
  const kind = row.kind === "connection_note" || row.kind === "direct_message" ? row.kind : null;
  return {
    sentAt: typeof row.sentAt === "string" ? row.sentAt : null,
    repliedAt: typeof row.repliedAt === "string" ? row.repliedAt : null,
    kind,
  };
}

export function applyLinkedinAction(
  metadata: Record<string, unknown> | null | undefined,
  action: LinkedinAction,
  nowIso: string,
  kind?: LinkedinOutreachState["kind"]
): Record<string, unknown> | null {
  const base = { ...(metadata ?? {}) };
  const current = readLinkedinState(metadata);
  if (action === "reset") {
    delete base.linkedin;
    return Object.keys(base).length ? base : null;
  }
  const next: LinkedinOutreachState =
    action === "sent"
      ? { sentAt: nowIso, repliedAt: null, kind: kind ?? current.kind ?? "connection_note" }
      : { ...current, sentAt: current.sentAt ?? nowIso, repliedAt: nowIso };
  base.linkedin = next;
  return base;
}

export function linkedinStatusLabel(
  state: LinkedinOutreachState
): { text: string; tone: "accent" | "muted" } | null {
  if (state.repliedAt) return { text: "LinkedIn replied", tone: "accent" };
  if (state.sentAt) return { text: "LinkedIn sent", tone: "accent" };
  return null;
}
