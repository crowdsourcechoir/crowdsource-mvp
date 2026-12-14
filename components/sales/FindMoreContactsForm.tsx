"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { QueueItemDetail } from "@/lib/sales/types";
import { emailDomainsForOrganization } from "@/lib/sales/enrichment/email-domain";
import {
  PLAYBOOK_KEYS,
  ROLE_PLAYBOOKS,
  defaultPlaybooksFor,
  type PlaybookKey,
} from "@/lib/sales/enrichment/role-playbooks";
import { apiErrorFromBody, publicErrorMessage, readApiJson } from "@/lib/sales/http-error";

export type FindMoreFoundMeta = {
  targetQueueItemId?: string | null;
  targetOrganizationName?: string | null;
  switchedOrganization?: boolean;
};

export default function FindMoreContactsForm({
  itemId,
  orgName,
  domainHint,
  websiteUrl,
  contactEmails,
  orgMetadata,
  dealHint,
  open,
  onOpenChange,
  onFound,
  onNotice,
}: {
  itemId: string;
  orgName: string;
  domainHint?: string | null;
  websiteUrl?: string | null;
  contactEmails?: Array<string | null | undefined> | null;
  /** Organization import metadata, used to pick the roles that matter for this kind of deal. */
  orgMetadata?: Record<string, unknown> | null;
  /** Queue item title / description, so a partnership deal leads with partnership roles. */
  dealHint?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onFound: (detail: QueueItemDetail | null, message: string, meta?: FindMoreFoundMeta) => void;
  onNotice?: (message: string) => void;
}) {
  const titleId = useId();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const mailboxPlan = emailDomainsForOrganization({
    websiteUrl: websiteUrl ?? domainHint,
    domain: domainHint,
    organizationName: orgName,
    contactEmails,
  });
  const mailbox = mailboxPlan.domains[0] ?? null;
  const defaults = defaultPlaybooksFor({ importMetadata: orgMetadata, hints: dealHint });
  const defaultsKey = defaults.join(",");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<PlaybookKey[]>(defaults);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setInfo(null);
    setSelected(defaultsKey.split(",") as PlaybookKey[]);
  }, [open, defaultsKey]);

  function toggle(key: PlaybookKey) {
    setSelected((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setInfo(null);
    onNotice?.(`Searching Hunter for ${query.trim() ? `“${query.trim()}”` : lookingFor || "the right people"}…`);
    try {
      const res = await fetch(`/api/sales/queue/${itemId}/find-contacts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: query.trim(), playbooks: selected }),
      });
      const data = await readApiJson(res);
      if (!res.ok) throw new Error(apiErrorFromBody(data, "Could not find contacts"));
      const body = data as {
        detail?: QueueItemDetail | null;
        message?: string;
        added?: unknown[];
        targetQueueItemId?: string | null;
        targetOrganizationName?: string | null;
        switchedOrganization?: boolean;
      };
      const message = body.message ?? "Hunter search finished.";
      onFound(body.detail ?? null, message, {
        targetQueueItemId: body.targetQueueItemId,
        targetOrganizationName: body.targetOrganizationName,
        switchedOrganization: body.switchedOrganization,
      });
      onNotice?.(message);
      setInfo(message);
    } catch (err) {
      const message = publicErrorMessage(err, "Could not find contacts");
      setError(message);
      onNotice?.(message);
    } finally {
      setBusy(false);
    }
  }

  const lookingFor = selected.map((k) => ROLE_PLAYBOOKS[k].label).join(" + ");
  const linkedinRoleWords = (selected.length > 0 ? selected : defaults)
    .slice(0, 2)
    .map((k) => ROLE_PLAYBOOKS[k].jobTitles.slice(0, 2).join(" OR "))
    .join(" OR ");
  const linkedinSearchUrl = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(
    `${orgName} ${linkedinRoleWords}`
  )}`;

  return (
    <>
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        className="rounded-md border border-dashed border-gray-600 px-3 py-1.5 text-xs text-gray-400 hover:border-gray-400 hover:text-gray-200"
      >
        Find more contacts
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          onClick={() => {
            if (!busy) onOpenChange(false);
          }}
        >
          <form
            onSubmit={submit}
            className="w-full max-w-md rounded-xl border border-white/15 bg-black p-5 shadow-2xl shadow-black/70"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id={titleId} className="text-lg font-semibold text-white">
              Find the right people
            </h2>
            <p className="mt-2 text-sm text-gray-400">
              {orgName}
              {mailbox ? ` (${mailbox})` : ""}. Pick who matters for this deal, or just press Find. Hunter also checks
              related company mailboxes and ranks the best fits.
              {mailboxPlan.skippedEventHost
                ? ` The event page ${mailboxPlan.eventUrl || mailboxPlan.skippedEventHost} is not an email domain, so Hunter will not search it.`
                : ""}
            </p>
            <p className="mt-4 text-xs font-medium uppercase tracking-wide text-gray-500">Who to look for</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label="Role goals">
              {PLAYBOOK_KEYS.map((key) => {
                const on = selected.includes(key);
                const suggested = defaults.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={on}
                    title={ROLE_PLAYBOOKS[key].blurb}
                    onClick={() => toggle(key)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      on
                        ? "border-[var(--csc-accent)]/50 bg-[var(--csc-accent)]/15 text-[var(--csc-accent)]"
                        : "border-white/15 text-gray-300 hover:border-[var(--csc-accent)]/40 hover:text-white"
                    }`}
                  >
                    {ROLE_PLAYBOOKS[key].label}
                    {suggested && !on ? <span className="ml-1 text-gray-500">suggested</span> : null}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-gray-500">
              {selected.length > 0
                ? `Looking for: ${selected.map((k) => ROLE_PLAYBOOKS[k].blurb.toLowerCase()).join("; ")}.`
                : "Nothing picked: Hunter will use the suggested roles for this org."}
            </p>
            <label className="mt-4 block text-xs font-medium uppercase tracking-wide text-gray-500" htmlFor={`${titleId}-q`}>
              Anything specific? (optional)
            </label>
            <textarea
              id={`${titleId}-q`}
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              rows={2}
              placeholder={"e.g. head of fan experience\nor paste Khalilah Elliott: kelliott@org.org"}
              className="mt-1.5 w-full resize-y rounded-lg border border-white/15 bg-black px-3 py-2 text-sm text-white placeholder:text-gray-600 focus:border-[var(--csc-accent)] focus:outline-none"
            />
            <p className="mt-2 text-xs text-gray-500">
              About 1 Hunter credit for each search that finds people. Searches that find nobody are free. Manual search is
              uncapped.
            </p>
            {error && (
              <p className="mt-3 rounded-lg border border-red-400/40 bg-red-400/10 px-3 py-2 text-sm text-red-300">
                {error}
              </p>
            )}
            {!error && info && (
              <p className="mt-3 whitespace-pre-line rounded-lg border border-[var(--csc-accent)]/40 bg-[var(--csc-accent)]/10 px-3 py-2 text-sm text-white">
                {info}
              </p>
            )}
            {(info || error) && (
              <p className="mt-2 text-xs text-gray-500">
                Not who you wanted?{" "}
                <a href={linkedinSearchUrl} target="_blank" rel="noopener noreferrer" className="csc-link">
                  Search LinkedIn for these roles
                </a>
                , then paste the profile into Add contact and Hunter will look for the email.
              </p>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => onOpenChange(false)}
                className="rounded-lg border border-white/15 px-3 py-1.5 text-sm text-gray-300 transition-colors hover:border-[var(--csc-accent)] hover:text-white disabled:opacity-50"
              >
                {info || error ? "Close" : "Cancel"}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[var(--csc-accent)] px-3 py-1.5 text-sm font-semibold text-black hover:opacity-90 disabled:opacity-50"
              >
                {busy ? "Searching Hunter…" : "Find people"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
