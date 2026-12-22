"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SettingsButton, SettingsPanel, Stat, StatGrid, StatusPill } from "@/components/settings/ui";

type Recipient = {
  id: string;
  email: string;
  status: string;
  opened: boolean;
  clicked: boolean;
  unsubscribed: boolean;
  lastError: string | null;
};

type Results = {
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
  recipients: Recipient[];
};

const FILTERS = ["all", "delivered", "bounced", "failed", "opened", "clicked", "unsubscribed"] as const;
type Filter = (typeof FILTERS)[number];

function matches(recipient: Recipient, filter: Filter): boolean {
  if (filter === "all") return true;
  if (filter === "opened") return recipient.opened;
  if (filter === "clicked") return recipient.clicked;
  if (filter === "unsubscribed") return recipient.unsubscribed;
  if (filter === "delivered") return recipient.status === "delivered" || recipient.opened || recipient.clicked;
  return recipient.status === filter;
}

export default function MarketingCampaignResultsClient({ campaignId }: { campaignId: string }) {
  const [results, setResults] = useState<Results | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    const res = await fetch(`/api/marketing/campaigns/${campaignId}/results`, { cache: "no-store" });
    const data = (await res.json()) as Results & { error?: string };
    if (!res.ok) throw new Error(data.error ?? "Could not load results");
    setResults(data);
    setError(null);
  }, [campaignId]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    load()
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load results");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    const timer = window.setInterval(() => {
      load().catch(() => undefined);
    }, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [load]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (results?.recipients ?? []).filter((recipient) => {
      if (!matches(recipient, filter)) return false;
      if (!needle) return true;
      return recipient.email.toLowerCase().includes(needle);
    });
  }, [results, filter, query]);

  const unmatched = Boolean(results && results.sent > 0 && results.resendMatched === 0);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/marketing/campaigns" className="csc-link text-sm">
          ← Campaigns
        </Link>
        <h1 className="mt-3 text-2xl font-bold text-white">{results?.name || "Campaign results"}</h1>
        <p className="mt-1 text-sm text-gray-500">{results?.subject || "No subject yet"}</p>
      </div>

      {error ? <p className="text-sm text-red-300">{error}</p> : null}
      {unmatched ? (
        <p className="text-sm text-red-300">
          Resend listed {results?.resendListed ?? 0} messages, and none matched this campaign. Delivery, bounce, open, and click counts stay at the last saved numbers until those messages match.
        </p>
      ) : null}

      <SettingsPanel
        eyebrow="Results"
        title="Send results"
        description="Counts refresh from Resend when this page opens. Delivery rate is delivered divided by sent. Open and click rates use delivered recipients. A recorded open means the inbox loaded the message."
        actions={
          <>
            {results ? <StatusPill tone={results.status === "sent" ? "ok" : results.status === "sending" ? "warn" : "neutral"}>{results.status}</StatusPill> : null}
            <SettingsButton
              disabled={loading}
              onClick={() => {
                setLoading(true);
                load()
                  .catch((err) => setError(err instanceof Error ? err.message : "Could not load results"))
                  .finally(() => setLoading(false));
              }}
            >
              {loading ? "Refreshing" : "Refresh"}
            </SettingsButton>
            <SettingsButton href={`/admin/marketing/campaigns/${campaignId}`}>Open campaign</SettingsButton>
          </>
        }
      >
        {results ? (
          <StatGrid>
            <Stat label="Sent" value={results.sent} />
            <Stat label="Delivered" value={`${results.delivered} · ${results.deliveryRate}`} />
            <Stat label="Bounced" value={`${results.bounced} · ${results.bounceRate}`} />
            <Stat label="Failed" value={results.failed} />
            <Stat label="Left" value={results.remaining} />
            <Stat label="Complained" value={results.complained} />
            <Stat label="Recorded opens" value={`${results.opened} · ${results.openRate}`} hint="A privacy-limited signal, not proof the inbox showed the message" />
            <Stat label="Clicked" value={`${results.clicked} · ${results.clickRate}`} />
            <Stat label="Unsubscribed" value={`${results.unsubscribed} · ${results.unsubscribeRate}`} />
          </StatGrid>
        ) : (
          <p className="text-sm text-gray-500">{error ? "Results are unavailable." : "Refreshing results from Resend…"}</p>
        )}
      </SettingsPanel>

      {results ? (
        <SettingsPanel eyebrow="Recipients" title="Who got it" description="Filter the list by delivery, bounce, open, click, or unsubscribe.">
          <div className="flex flex-wrap gap-2">
            {FILTERS.map((item) => (
              <SettingsButton key={item} variant={filter === item ? "primary" : "ghost"} onClick={() => setFilter(item)}>
                {item}
              </SettingsButton>
            ))}
          </div>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search email"
            className="mt-4 w-full rounded-lg border border-white/15 bg-transparent px-3 py-2 text-sm text-white placeholder:text-gray-600 focus:border-[var(--csc-accent)] focus:outline-none"
          />
          <p className="mt-3 text-xs text-gray-500">
            {visible.length} of {results.recipients.length}
          </p>
          <ul className="csc-list mt-3">
            {visible.slice(0, 300).map((recipient) => (
              <li key={recipient.id} className="csc-list-row cursor-default">
                <div className="min-w-0">
                  <p className="truncate text-sm text-white">{recipient.email}</p>
                  {recipient.lastError ? <p className="mt-1 text-xs text-red-300">{recipient.lastError}</p> : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <StatusPill tone={recipient.status === "bounced" || recipient.status === "failed" ? "off" : "neutral"}>{recipient.status}</StatusPill>
                  {recipient.opened ? <StatusPill tone="ok">opened</StatusPill> : null}
                  {recipient.clicked ? <StatusPill tone="ok">clicked</StatusPill> : null}
                  {recipient.unsubscribed ? <StatusPill tone="off">unsubscribed</StatusPill> : null}
                </div>
              </li>
            ))}
          </ul>
          {visible.length > 300 ? <p className="mt-3 text-xs text-gray-500">Showing the first 300 matches. Search to narrow the list.</p> : null}
        </SettingsPanel>
      ) : null}
    </div>
  );
}
