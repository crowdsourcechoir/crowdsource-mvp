"use client";

import { useState } from "react";
import type { Contact, QueueItemDetail } from "@/lib/sales/types";
import { apiErrorFromBody, publicErrorMessage, readApiJson } from "@/lib/sales/http-error";
import { buildLinkedinConnectionNote, buildLinkedinDirectMessage } from "@/lib/sales/linkedin/note";
import { readLinkedinState, type LinkedinOutreachState } from "@/lib/sales/linkedin/state";

const BUTTON =
  "rounded-md border border-white/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-400 transition-colors hover:border-[var(--csc-accent)]/50 hover:text-[var(--csc-accent)] disabled:opacity-50";

async function copyText(text: string): Promise<void> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  throw new Error("Clipboard unavailable");
}

function shortDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/**
 * LinkedIn route for one contact. Everything here is manual: the app opens the profile, hands Joel
 * a drafted note to paste, and records what he did. Nothing is sent or scraped from LinkedIn.
 */
export default function ContactLinkedinRow({
  contact,
  orgName,
  queueItemId,
  disabled,
  onFoundEmail,
  onContactUpdated,
  onMessage,
}: {
  contact: Contact;
  orgName: string;
  queueItemId: string;
  disabled?: boolean;
  onFoundEmail: (detail: QueueItemDetail | null, message: string) => void;
  onContactUpdated: (contact: Contact, message: string) => void;
  onMessage: (message: string) => void;
}) {
  const [busy, setBusy] = useState<"find" | "state" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastCopied, setLastCopied] = useState<LinkedinOutreachState["kind"]>(null);

  if (!contact.linkedinUrl) {
    if (contact.email) return null;
    return (
      <p className="mt-2 text-[11px] text-gray-500">
        No email yet. Add their LinkedIn profile with Edit to use the LinkedIn route.
      </p>
    );
  }

  const state = readLinkedinState(contact.importMetadata);
  const name = contact.fullName ?? "this contact";

  async function copy(kind: "connection_note" | "direct_message") {
    setError(null);
    const text =
      kind === "connection_note"
        ? buildLinkedinConnectionNote(contact, orgName)
        : buildLinkedinDirectMessage(contact, orgName);
    try {
      await copyText(text);
      setLastCopied(kind);
      onMessage(
        kind === "connection_note"
          ? `Copied a connection note for ${name} (${text.length}/300). Paste it in LinkedIn, then Mark sent.`
          : `Copied a LinkedIn message for ${name}. Paste it in LinkedIn, then Mark sent.`
      );
    } catch {
      setError("Could not copy. Select the text manually from the draft.");
    }
  }

  async function findEmail() {
    setBusy("find");
    setError(null);
    try {
      const res = await fetch(`/api/sales/contacts/${contact.id}/linkedin/find-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ queueItemId }),
      });
      const data = await readApiJson(res);
      if (!res.ok) throw new Error(apiErrorFromBody(data, "Hunter lookup failed"));
      const body = data as { status?: string; detail?: QueueItemDetail | null; contact?: Contact; message?: string };
      if (body.status === "found") {
        onFoundEmail(body.detail ?? null, body.message ?? "Hunter found an email.");
      } else {
        if (body.contact) onContactUpdated(body.contact, body.message ?? "No email found.");
        else onMessage(body.message ?? "No email found.");
      }
    } catch (err) {
      setError(publicErrorMessage(err, "Hunter lookup failed"));
    } finally {
      setBusy(null);
    }
  }

  async function record(action: "sent" | "replied" | "reset") {
    setBusy("state");
    setError(null);
    try {
      const res = await fetch(`/api/sales/contacts/${contact.id}/linkedin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, kind: lastCopied ?? undefined, queueItemId }),
      });
      const data = await readApiJson(res);
      if (!res.ok) throw new Error(apiErrorFromBody(data, "Could not update LinkedIn status"));
      const body = data as { contact?: Contact; message?: string };
      if (body.contact) onContactUpdated(body.contact, body.message ?? "LinkedIn status updated.");
    } catch (err) {
      setError(publicErrorMessage(err, "Could not update LinkedIn status"));
    } finally {
      setBusy(null);
    }
  }

  const locked = Boolean(disabled) || busy !== null;
  return (
    <div className="mt-2 border-t border-white/10 pt-2" onClick={(e) => e.stopPropagation()}>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="csc-eyebrow">LinkedIn</span>
        <a
          href={contact.linkedinUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-md border border-[var(--csc-accent)]/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--csc-accent)] hover:bg-[var(--csc-accent)]/10"
        >
          Open profile
        </a>
        <button type="button" className={BUTTON} disabled={locked} onClick={() => void copy("connection_note")}>
          Copy note
        </button>
        <button type="button" className={BUTTON} disabled={locked} onClick={() => void copy("direct_message")}>
          Copy message
        </button>
        {!contact.email ? (
          <button
            type="button"
            className={BUTTON}
            disabled={locked}
            title="Hunter Email Finder from this profile. 1 credit only if an email is found."
            onClick={() => void findEmail()}
          >
            {busy === "find" ? "Looking…" : "Find email"}
          </button>
        ) : null}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-gray-400">
        {state.repliedAt ? (
          <span className="font-medium text-[var(--csc-accent)]">Replied {shortDate(state.repliedAt)}</span>
        ) : state.sentAt ? (
          <>
            <span className="font-medium text-[var(--csc-accent)]">
              {state.kind === "direct_message" ? "Message" : "Connection note"} sent {shortDate(state.sentAt)}
            </span>
            <button type="button" className={BUTTON} disabled={locked} onClick={() => void record("replied")}>
              Mark replied
            </button>
          </>
        ) : (
          <button type="button" className={BUTTON} disabled={locked} onClick={() => void record("sent")}>
            Mark sent
          </button>
        )}
        {state.sentAt || state.repliedAt ? (
          <button type="button" className={BUTTON} disabled={locked} onClick={() => void record("reset")}>
            Undo
          </button>
        ) : null}
      </div>
      {error ? <p className="mt-1 text-[11px] text-red-400">{error}</p> : null}
    </div>
  );
}
