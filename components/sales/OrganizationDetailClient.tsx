"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { AgentRun, Contact, Opportunity, Organization, PipelineRun, ResearchFinding } from "@/lib/sales/types";
import { PERSONA_STRATEGIES } from "@/lib/sales/outreach/persona";
import ClientSpaces from "@/components/spaces/ClientSpaces";
import OrganizationWork from "@/components/sales/OrganizationWork";
import { apiErrorFromBody, publicErrorMessage, readApiJson } from "@/lib/sales/http-error";

type PipelineRunWithStages = PipelineRun & { agentRuns: AgentRun[] };
type FindingWithUrl = ResearchFinding & { sourceUrl: string };

type DetailResponse = {
  organization: Organization;
  contacts: Contact[];
  opportunities: Opportunity[];
  pipelineRuns: PipelineRunWithStages[];
  findings: FindingWithUrl[];
  historyError?: string | null;
};

const STAGE_STATUS_COLOR: Record<string, string> = {
  succeeded: "text-emerald-400",
  failed: "text-red-400",
  running: "text-[var(--csc-accent)]",
  skipped: "text-gray-500",
  pending: "text-gray-500",
  retrying: "text-amber-400",
};

export default function OrganizationDetailClient({ orgId }: { orgId: string }) {
  const [data, setData] = useState<DetailResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [togglingClient, setTogglingClient] = useState(false);
  const [addingContact, setAddingContact] = useState(false);
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactRole, setContactRole] = useState("");
  const [contactMessage, setContactMessage] = useState<string | null>(null);
  const [contactError, setContactError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/sales/organizations/${orgId}`, { cache: "no-store" });
      const json = await readApiJson(res);
      if (!res.ok) throw new Error(apiErrorFromBody(json, "Failed to load organization"));
      setData(json as DetailResponse);
      setError(null);
    } catch (err) {
      setError(publicErrorMessage(err, "Failed to load organization"));
    }
  }, [orgId]);

  useEffect(() => {
    load();
  }, [load]);

  async function runPipeline() {
    setRunning(true);
    try {
      const res = await fetch("/api/sales/pipeline/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId: orgId }),
      });
      const json = await readApiJson(res);
      if (!res.ok) throw new Error(apiErrorFromBody(json, "Pipeline run failed"));
      await load();
    } catch (err) {
      setError(publicErrorMessage(err, "Pipeline run failed"));
    } finally {
      setRunning(false);
    }
  }

  async function addContact(e: React.FormEvent) {
    e.preventDefault();
    if (!contactName.trim() && !contactEmail.trim()) {
      setContactError("Enter a name or an email.");
      setContactMessage(null);
      return;
    }
    setAddingContact(true);
    setContactMessage(null);
    setContactError(null);
    try {
      const res = await fetch(`/api/sales/organizations/${orgId}/contacts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: contactName.trim(),
          email: contactEmail.trim() || null,
          roleTitle: contactRole.trim() || null,
        }),
      });
      const json = await readApiJson(res);
      if (!res.ok) throw new Error(apiErrorFromBody(json, "Could not add contact"));
      setContactName("");
      setContactEmail("");
      setContactRole("");
      const body = json as { message?: string };
      setContactMessage(body.message ?? "Contact added.");
      await load();
    } catch (err) {
      setContactError(publicErrorMessage(err, "Could not add contact"));
    } finally {
      setAddingContact(false);
    }
  }
  async function toggleExistingClient() {
    if (!data) return;
    setTogglingClient(true);
    try {
      const res = await fetch(`/api/sales/organizations/${orgId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isExistingClient: !data.organization.isExistingClient }),
      });
      const json = await readApiJson(res);
      if (!res.ok) throw new Error(apiErrorFromBody(json, "Failed to update"));
      await load();
    } catch (err) {
      setError(publicErrorMessage(err, "Failed to update"));
    } finally {
      setTogglingClient(false);
    }
  }

  if (!data && error) {
    return (
      <div>
        <p className="text-red-400">{error}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-3 rounded-full border border-[var(--csc-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--csc-accent)]"
        >
          Retry
        </button>
      </div>
    );
  }
  if (!data) return <p className="text-gray-400">Loading…</p>;

  const { organization, contacts, opportunities, pipelineRuns, findings } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-white">{organization.name}</h1>
            {organization.isExistingClient && (
              <span className="rounded-full border border-emerald-700 px-2 py-0.5 text-xs font-medium text-emerald-400">Existing client</span>
            )}
          </div>
          <p className="text-sm text-gray-400">{organization.websiteUrl ?? "No website on file"}</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={toggleExistingClient}
            disabled={togglingClient}
            className="rounded-lg border border-gray-700 px-4 py-2 text-sm font-medium text-gray-300 hover:bg-gray-800 disabled:opacity-50"
          >
            {organization.isExistingClient ? "Unmark existing client" : "Mark as existing client"}
          </button>
          <button
            onClick={runPipeline}
            disabled={running || organization.isExistingClient}
            title={organization.isExistingClient ? "Existing clients are never prospected — unmark to run the pipeline." : undefined}
            className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-900 disabled:opacity-50"
          >
            {running ? "Running pipeline…" : "Run pipeline"}
          </button>
        </div>
      </div>
      {organization.isExistingClient && (
        <p className="rounded-md border border-emerald-800 bg-emerald-950/30 p-3 text-sm text-emerald-300">
          Marked as an existing client — the pipeline will never run for this organization, and it won&apos;t be prospected.
        </p>
      )}
      {typeof organization.importMetadata?.sscFit === "string" && (
        <p className="rounded-md border border-gray-800 p-3 text-sm text-gray-300">
          {organization.importMetadata.sscFit}
          {organization.importMetadata.holdAutoPipeline === true
            ? " Automatic prospecting is paused until you run the pipeline for this organization."
            : ""}
        </p>
      )}

      <OrganizationWork
        key={organization.id}
        organization={organization}
        opportunities={opportunities}
        onChanged={load}
      />

      <ClientSpaces organizationId={organization.id} organizationName={organization.name} />

      <section className="rounded-xl border border-gray-800 p-4">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">Opportunities ({opportunities.length})</h2>
        {opportunities.length === 0 ? (
          <p className="text-sm text-gray-500">None yet — run the pipeline to detect opportunities.</p>
        ) : (
          <ul className="space-y-2">
            {opportunities.map((o) => (
              <li key={o.id} className="rounded-md border border-gray-800 px-3 py-2">
                <div className="flex items-center justify-between gap-3">
                <div>
                  <Link href={`/admin/sales/opportunities/${o.id}`} className="font-medium text-gray-100 hover:underline">
                    {o.title}
                  </Link>
                  <span className="ml-2 text-xs text-gray-500">{o.status}</span>
                  {o.status === "awaiting_contact" && (
                    <span
                      className="ml-2 rounded-full border border-amber-700 px-2 py-0.5 text-xs font-medium text-amber-400"
                      title="Scored and briefed, but no contact with a verified email yet — not in the queue until one is found."
                    >
                      Blocked: no verified contact
                    </span>
                  )}
                </div>
                {o.targetContactRoleHint && !contacts.length && (
                  <span className="text-xs text-gray-500">Target role: {o.targetContactRoleHint}</span>
                )}
                </div>
                {o.description ? <p className="mt-1 text-xs leading-relaxed text-gray-400">{o.description}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-gray-800 p-4">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">Contacts ({contacts.length})</h2>
        {contacts.length === 0 ? (
          <p className="text-sm text-gray-500">No contacts yet.</p>
        ) : (
          <ul className="space-y-1 text-sm text-gray-200">
            {contacts.map((c) => (
              <li key={c.id}>
                {c.fullName ?? "Unnamed"} — {c.roleTitle ?? "unknown role"}{" "}
                <span className="text-gray-500">
                  {c.email ?? "no email"} · {c.emailVerificationStatus} · {c.source}
                </span>
                {c.outreachPersona !== "other" && (
                  <span className="ml-1 text-[var(--csc-accent)]">· {PERSONA_STRATEGIES[c.outreachPersona].label}</span>
                )}
                {Array.isArray(c.importMetadata?.tags) &&
                  c.importMetadata.tags
                    .filter((tag): tag is string => typeof tag === "string" && tag.trim().length > 0)
                    .map((tag) => (
                      <span
                        key={tag}
                        className="ml-2 inline-block rounded-full border border-[var(--csc-accent)]/40 px-2 py-0.5 text-[10px] font-medium text-[var(--csc-accent)]"
                      >
                        {tag}
                      </span>
                    ))}
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={addContact} className="mt-3 grid gap-2 sm:grid-cols-3">
          <input
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Name, or blank for info@ / events@"
            className="rounded-md border border-gray-700 bg-gray-900 px-2 py-1.5 text-sm text-white placeholder:text-gray-500"
          />
          <input
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            placeholder="Email (info@ / events@ ok)"
            className="rounded-md border border-gray-700 bg-gray-900 px-2 py-1.5 text-sm text-white placeholder:text-gray-500"
          />
          <input
            value={contactRole}
            onChange={(e) => setContactRole(e.target.value)}
            placeholder="Role (optional)"
            className="rounded-md border border-gray-700 bg-gray-900 px-2 py-1.5 text-sm text-white placeholder:text-gray-500"
          />
          <button
            type="submit"
            disabled={addingContact}
            className="rounded-md bg-[var(--csc-accent)] px-3 py-1.5 text-xs font-semibold text-black hover:opacity-90 disabled:opacity-50 sm:col-span-3 w-fit"
          >
            {addingContact ? "Adding…" : "Add contact"}
          </button>
        </form>
        {contactMessage && <p className="mt-2 text-sm text-emerald-400">{contactMessage}</p>}
        {contactError && <p className="mt-2 text-sm text-red-400">{contactError}</p>}
      </section>

      {error ? <p className="text-sm text-red-400">{error}</p> : null}
      {data.historyError ? <p className="text-sm text-red-400">{data.historyError}</p> : null}

      <section className="rounded-xl border border-gray-800 p-4">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">Research findings ({findings.length})</h2>
        {findings.length === 0 ? (
          <p className="text-sm text-gray-500">No findings yet.</p>
        ) : (
          <ul className="space-y-1 text-sm text-gray-300">
            {findings.map((f) => (
              <li key={f.id}>
                <span className="text-gray-500">[{f.claimType}]</span>{" "}
                {f.claimText}{" "}
                {f.sourceUrl && (
                  <a href={f.sourceUrl} target="_blank" rel="noreferrer" className="text-gray-500 underline">
                    source
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-gray-800 p-4">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">Pipeline runs ({pipelineRuns.length})</h2>
        {pipelineRuns.length === 0 ? (
          <p className="text-sm text-gray-500">No pipeline runs yet.</p>
        ) : (
          <div className="space-y-4">
            {pipelineRuns.map((run) => (
              <div key={run.id} className="rounded-md border border-gray-800 p-3">
                <div className="mb-2 flex items-center justify-between text-xs text-gray-500">
                  <span>
                    {run.trigger} · {new Date(run.createdAt).toLocaleString()}
                  </span>
                  <span className={STAGE_STATUS_COLOR[run.status] ?? "text-gray-400"}>{run.status}</span>
                </div>
                <ol className="flex flex-wrap gap-2 text-xs">
                  {run.agentRuns.map((ar) => (
                    <li key={ar.id} className={`rounded-full border border-gray-800 px-2 py-1 ${STAGE_STATUS_COLOR[ar.status] ?? "text-gray-400"}`}>
                      {ar.stage}: {ar.status}
                      {ar.error && <span className="ml-1 text-red-400" title={ar.error}>⚠</span>}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
