"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SettingsButton, SettingsPanel, Stat, StatGrid, StatusPill } from "@/components/settings/ui";
import type { MarketingCampaign, MarketingEmail } from "@/lib/marketing/types";

export default function MarketingCampaignResultsClient({ campaignId }: { campaignId: string }) {
  const [campaign, setCampaign] = useState<MarketingCampaign | null>(null);
  const [email, setEmail] = useState<MarketingEmail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const refreshed = await fetch("/api/marketing/campaigns?refreshStats=1", { cache: "no-store" });
      if (!refreshed.ok) {
        const data = (await refreshed.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? "Could not refresh results");
      }
      const res = await fetch(`/api/marketing/campaigns/${campaignId}`, { cache: "no-store" });
      const data = (await res.json()) as {
        error?: string;
        campaign?: MarketingCampaign;
        emails?: MarketingEmail[];
      };
      if (!res.ok || !data.campaign) throw new Error(data.error ?? "Campaign not found");
      if (cancelled) return;
      setCampaign(data.campaign);
      setEmail(data.emails?.[0] ?? null);
    }
    load().catch((err) => {
      if (!cancelled) setError(err instanceof Error ? err.message : "Could not load results");
    });
    const timer = window.setInterval(() => {
      load().catch(() => undefined);
    }, 15_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [campaignId]);

  const stats = email?.stats;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/marketing/campaigns" className="csc-link text-sm">
          ← Campaigns
        </Link>
        <h1 className="mt-3 text-2xl font-bold text-white">{campaign?.name || "Campaign results"}</h1>
        <p className="mt-1 text-sm text-gray-500">{email?.subject || "No subject yet"}</p>
      </div>

      {error ? <p className="text-sm text-red-300">{error}</p> : null}

      <SettingsPanel
        eyebrow="Results"
        title="Send results"
        description="Sent means Resend accepted the message. Delivered, bounced, opens, and clicks come from later recipient events."
        actions={
          <>
            {email ? <StatusPill tone={email.status === "sent" ? "ok" : email.status === "sending" ? "warn" : "neutral"}>{email.status}</StatusPill> : null}
            <SettingsButton href={`/admin/marketing/campaigns/${campaignId}`}>Open campaign</SettingsButton>
          </>
        }
      >
        {stats ? (
          <StatGrid>
            <Stat label="Sent" value={stats.sent} />
            <Stat label="Delivered" value={stats.delivered} />
            <Stat label="Bounced" value={stats.bounced} />
            <Stat label="Failed" value={stats.failed} />
            <Stat label="Left" value={stats.remaining ?? 0} />
            <Stat label="Complained" value={stats.complained} />
            <Stat label="Recorded opens" value={stats.opened} hint="A privacy-limited signal, not proof the inbox showed the message" />
            <Stat label="Clicked" value={stats.clicked} />
            <Stat label="Unsubscribed" value={stats.unsubscribed} />
          </StatGrid>
        ) : (
          <p className="text-sm text-gray-500">{error ? "Results are unavailable." : "Loading results…"}</p>
        )}
      </SettingsPanel>
    </div>
  );
}
