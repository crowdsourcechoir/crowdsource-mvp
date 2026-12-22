"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { SettingsButton, StatusPill, TextField } from "@/components/settings/ui";
import { dedupeMailchimpRows, inspectMailchimpCsv, type MailchimpCsvSummary } from "@/lib/marketing/ingest/mailchimp-csv";
import type { MarketingPerson, MarketingStatus } from "@/lib/marketing/types";

const IMPORT_BATCH = 25;
const MATCH_BATCH = 500;
const PAGE_SIZES = ["100", "500", "1000", "all"] as const;
type PageSize = (typeof PAGE_SIZES)[number];

export default function MarketingAudienceClient() {
  const [people, setPeople] = useState<MarketingPerson[]>([]);
  const [totals, setTotals] = useState<{ all: number; subscribed: number; unsubscribed: number; cleaned: number } | null>(
    null
  );
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"" | MarketingStatus>("");
  const [pageSize, setPageSize] = useState<PageSize>("100");
  const [matched, setMatched] = useState(0);
  const [showImport, setShowImport] = useState(false);
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [city, setCity] = useState("");
  const [csv, setCsv] = useState("");
  const [summary, setSummary] = useState<MailchimpCsvSummary | null>(null);
  const [existing, setExisting] = useState<number | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    const res = await fetch(
      `/api/marketing/audience?q=${encodeURIComponent(q)}&limit=${pageSize}${status ? `&status=${status}` : ""}`,
      { cache: "no-store", signal }
    );
    const data = await res.json();
    if (signal?.aborted) return;
    if (!res.ok) throw new Error(data.error ?? "Failed to load audience");
    setPeople(data.people ?? []);
    setTotals(data.totals ?? null);
    setMatched(typeof data.matched === "number" ? data.matched : (data.people ?? []).length);
    setError(null);
  }, [q, pageSize, status]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      load(controller.signal).catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load");
      });
    }, q.trim() ? 300 : 0);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [load, q]);

  async function exportList() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/marketing/audience?format=csv&q=${encodeURIComponent(q)}${status ? `&status=${status}` : ""}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Export failed");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = status === "unsubscribed" ? "unsubscribers.csv" : "audience.csv";
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setBusy(false);
    }
  }

  async function addPerson() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/marketing/audience", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, displayName, city, marketingConsent: true, status: "subscribed" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Add failed");
      setEmail("");
      setDisplayName("");
      setCity("");
      setMessage(
        data.skippedReason
          ? String(data.skippedReason)
          : data.created
            ? "Added subscriber"
            : "Updated existing person"
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Add failed");
    } finally {
      setBusy(false);
    }
  }

  async function stageCsv(text: string) {
    setCsv(text);
    setMessage(null);
    setError(null);
    setProgress(null);
    const inspected = inspectMailchimpCsv(text);
    setSummary(inspected.summary);
    setExisting(null);
    if (!inspected.summary.parsed) return;
    const rows = dedupeMailchimpRows(inspected.rows);
    setBusy(true);
    try {
      let found = 0;
      for (let index = 0; index < rows.length; index += MATCH_BATCH) {
        const emails = rows.slice(index, index + MATCH_BATCH).map((row) => row.email);
        const res = await fetch("/api/marketing/audience/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ dryRun: true, emails }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Could not compare with Octo");
        found += Number(data.existing ?? 0);
      }
      setExisting(found);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not compare with Octo");
    } finally {
      setBusy(false);
    }
  }

  async function importCsv() {
    const rows = dedupeMailchimpRows(inspectMailchimpCsv(csv).rows);
    if (!rows.length) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    let created = 0;
    let updated = 0;
    let skipped = 0;
    try {
      for (let index = 0; index < rows.length; index += IMPORT_BATCH) {
        const batch = rows.slice(index, index + IMPORT_BATCH);
        setProgress(`Importing ${Math.min(index + batch.length, rows.length)} of ${rows.length}`);
        const res = await fetch("/api/marketing/audience/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rows: batch }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Import failed");
        created += Number(data.created ?? 0);
        updated += Number(data.updated ?? 0);
        skipped += Number(data.skipped ?? 0);
      }
      setMessage(`Import: ${created} created, ${updated} updated, ${skipped} skipped`);
      setCsv("");
      setSummary(null);
      setExisting(null);
      setProgress(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <ListFilter label="Subscribed" count={totals?.subscribed ?? 0} tone="ok" active={status === "subscribed"} onClick={() => setStatus(status === "subscribed" ? "" : "subscribed")} />
        <ListFilter label="Unsubscribed" count={totals?.unsubscribed ?? 0} tone="off" active={status === "unsubscribed"} onClick={() => setStatus(status === "unsubscribed" ? "" : "unsubscribed")} />
        <ListFilter label="Cleaned" count={totals?.cleaned ?? 0} tone="neutral" active={status === "cleaned"} onClick={() => setStatus(status === "cleaned" ? "" : "cleaned")} />
        <div className="ml-auto flex flex-wrap items-center gap-1">
          {PAGE_SIZES.map((size) => (
            <SettingsButton key={size} variant={pageSize === size ? "primary" : "ghost"} disabled={busy} onClick={() => setPageSize(size)}>
              {size === "all" ? "All" : size}
            </SettingsButton>
          ))}
          <SettingsButton disabled={busy} title="Download every match, including rows not on this page" onClick={exportList}>
            Export
          </SettingsButton>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-[12rem] flex-1">
          <TextField value={q} onChange={setQ} placeholder="Search email, name, city, tag" />
        </div>
        <SettingsButton onClick={() => load()} disabled={busy}>
          Refresh
        </SettingsButton>
        <p className="text-xs text-gray-500">
          Showing {people.length.toLocaleString()} of {matched.toLocaleString()}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-[12rem] flex-1">
          <TextField value={email} onChange={setEmail} placeholder="Email" />
        </div>
        <div className="min-w-[8rem] flex-1">
          <TextField value={displayName} onChange={setDisplayName} placeholder="Name" />
        </div>
        <div className="w-28">
          <TextField value={city} onChange={setCity} placeholder="City" />
        </div>
        <SettingsButton variant="primary" onClick={addPerson} disabled={busy || !email.trim()}>
          Add
        </SettingsButton>
        <SettingsButton variant={showImport ? "primary" : "ghost"} disabled={busy} onClick={() => setShowImport((open) => !open)}>
          CSV
        </SettingsButton>
      </div>

      {showImport ? (
        <div className="space-y-2 rounded-xl border border-[var(--csc-row-divider)] p-3">
          <p className="text-xs text-gray-500">
            Mailchimp export. Check counts first. Unsubscribed and cleaned rows stay suppressed.
          </p>
        <input
          type="file"
          accept=".csv,text/csv"
          className="block text-sm text-gray-300 file:mr-3 file:rounded-full file:border file:border-[var(--csc-row-divider)] file:bg-transparent file:px-3 file:py-1 file:text-xs file:font-semibold file:uppercase file:tracking-[0.14em] file:text-white"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            file.text().then((text) => stageCsv(text)).catch(() => setError("Could not read that file"));
          }}
        />
        <textarea
          value={csv}
          onChange={(event) => {
            const text = event.target.value;
            setCsv(text);
            setSummary(null);
            setExisting(null);
          }}
          rows={2}
          className="w-full rounded-lg border border-[var(--csc-row-divider)] bg-black px-3 py-1.5 text-sm text-white"
          placeholder={"Email Address,First Name,Last Name,Status,Tags,State,Country\nperson@example.com,Ada,Lovelace,subscribed,newsletter,WA,USA"}
        />
        <div className="flex flex-wrap gap-2">
          <SettingsButton disabled={busy || !csv.trim()} onClick={() => stageCsv(csv)}>
            Check file
          </SettingsButton>
          <SettingsButton variant="primary" disabled={busy || !summary?.parsed} onClick={importCsv}>
            Import
          </SettingsButton>
        </div>
        {summary ? (
          <div className="flex flex-wrap gap-2">
            <StatusPill tone="neutral">{summary.parsed} people</StatusPill>
            <StatusPill tone="ok">{summary.subscribed} subscribed</StatusPill>
            <StatusPill tone="off">{summary.unsubscribed} unsubscribed</StatusPill>
            <StatusPill tone="neutral">{summary.cleaned} cleaned</StatusPill>
            <StatusPill tone="neutral">{summary.pending} pending</StatusPill>
            <StatusPill tone="neutral">{summary.duplicateEmails} duplicates dropped</StatusPill>
            <StatusPill tone="neutral">{summary.missingEmail} missing email</StatusPill>
            {existing !== null ? <StatusPill tone="neutral">{existing} already in Octo</StatusPill> : null}
          </div>
        ) : null}
        {progress ? <p className="text-sm text-gray-300">{progress}</p> : null}
        </div>
      ) : null}

      {message ? <p className="text-sm text-[var(--csc-accent)]">{message}</p> : null}
      {error ? <p className="text-sm text-red-300">{error}</p> : null}

      <div className="overflow-hidden rounded-xl border border-[var(--csc-row-divider)]">
        <table className="w-full text-left text-sm">
          <thead className="bg-white/[0.03] text-[11px] uppercase tracking-[0.14em] text-gray-500">
            <tr>
              <th className="px-3 py-1.5 font-semibold">Person</th>
              <th className="px-3 py-1.5 font-semibold">City</th>
              <th className="px-3 py-1.5 font-semibold">Status</th>
              <th className="px-3 py-1.5 font-semibold">Source</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--csc-row-divider)]">
            {people.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-3 py-3 text-gray-500">
                  {status === "unsubscribed" ? "No unsubscribers yet." : "No people yet."}
                </td>
              </tr>
            ) : (
              people.map((p) => (
                <tr key={p.id}>
                  <td className="px-3 py-1">
                    <Link href={`/admin/marketing/audience/${p.id}`} className="csc-link text-white">
                      {p.displayName ? `${p.displayName} · ${p.email}` : p.email}
                    </Link>
                  </td>
                  <td className="px-3 py-1 text-gray-300">{p.city || "—"}</td>
                  <td className="px-3 py-1">
                    <StatusPill
                      tone={
                        p.status === "subscribed" ? "ok" : p.status === "unsubscribed" ? "off" : "neutral"
                      }
                    >
                      {p.status}
                    </StatusPill>
                  </td>
                  <td className="px-3 py-1 text-gray-400">{p.acquisitionSource}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ListFilter({
  label,
  count,
  tone,
  active,
  onClick,
}: {
  label: string;
  count: number;
  tone: "ok" | "off" | "neutral";
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full ${active ? "ring-1 ring-[var(--csc-accent)]" : ""}`}
    >
      <StatusPill tone={tone}>
        {count} {label}
      </StatusPill>
    </button>
  );
}
