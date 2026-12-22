"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { SettingsButton, SettingsPanel, StatusPill } from "@/components/settings/ui";
import { formatSendPace } from "@/lib/marketing/send/pace";
import type { MarketingCampaign, MarketingEmail } from "@/lib/marketing/types";

async function parseJson(res: Response): Promise<{
  error?: string;
  campaigns?: MarketingCampaign[];
  emails?: MarketingEmail[];
  campaign?: MarketingCampaign;
}> {
  const text = await res.text();
  if (!text.trim()) {
    return { error: res.ok ? undefined : `Request failed (${res.status})` };
  }
  try {
    return JSON.parse(text) as {
      error?: string;
      campaigns?: MarketingCampaign[];
      emails?: MarketingEmail[];
      campaign?: MarketingCampaign;
    };
  } catch {
    return { error: `Invalid response (${res.status})` };
  }
}

export default function MarketingCampaignsClient() {
  const [campaigns, setCampaigns] = useState<MarketingCampaign[]>([]);
  const [emails, setEmails] = useState<MarketingEmail[]>([]);
  const [name, setName] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [templates, setTemplates] = useState<{ id: string; name: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/marketing/campaigns?refreshStats=1", { cache: "no-store" });
    const data = await parseJson(res);
    if (!res.ok) throw new Error(data.error ?? "Failed to load campaigns");
    setCampaigns(data.campaigns ?? []);
    setEmails(data.emails ?? []);
  }, []);

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Failed to load"));
    fetch("/api/marketing/templates", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => setTemplates(Array.isArray(data.templates) ? data.templates : []))
      .catch(() => setTemplates([]));
  }, [load]);

  const sending = emails.some((email) => email.status === "sending");
  useEffect(() => {
    if (!sending) return;
    const timer = window.setInterval(() => {
      load().catch(() => undefined);
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [sending, load]);

  async function duplicateCampaign(id: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/marketing/campaigns/${id}/duplicate`, { method: "POST" });
      const data = await parseJson(res);
      if (!res.ok || !data.campaign?.id) throw new Error(data.error ?? "Could not duplicate");
      window.location.href = `/admin/marketing/campaigns/${data.campaign.id}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not duplicate");
      setBusy(false);
    }
  }

  async function createCampaign() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/marketing/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() || "Weekly newsletter" }),
      });
      const data = await parseJson(res);
      if (!res.ok || !data.campaign?.id) throw new Error(data.error ?? "Create failed");
      if (templateId) {
        const applied = await fetch("/api/marketing/templates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "apply", templateId, campaignId: data.campaign.id }),
        });
        const appliedData = await parseJson(applied);
        if (!applied.ok) throw new Error(appliedData.error ?? "Could not apply template");
      }
      setName("");
      window.location.href = `/admin/marketing/campaigns/${data.campaign.id}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
      await load().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <SettingsPanel
        eyebrow="Campaigns"
        title="Email campaigns"
        description="Create a campaign, or duplicate one when the next email only needs a small change. The copy is a new draft."
      >
        <div className="flex flex-wrap gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Campaign name"
            className="min-w-[16rem] flex-1 rounded-lg border border-white/15 bg-transparent px-3 py-2 text-sm text-white placeholder:text-gray-600 focus:border-[var(--csc-accent)] focus:outline-none"
          />
          <select
            aria-label="Start from"
            value={templateId}
            onChange={(event) => setTemplateId(event.target.value)}
            className="rounded-lg border border-white/15 bg-black px-3 py-2 text-sm text-white"
          >
            <option value="">Blank email</option>
            {templates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name}
              </option>
            ))}
          </select>
          <SettingsButton variant="primary" disabled={busy} onClick={createCampaign}>
            New campaign
          </SettingsButton>
        </div>
      </SettingsPanel>

      {error ? <p className="text-sm text-red-300">{error}</p> : null}

      <div className="space-y-3">
        {campaigns.length === 0 ? (
          <p className="text-sm text-gray-500">No campaigns yet.</p>
        ) : (
          campaigns.map((campaign) => {
            const email = emails.find((e) => e.campaignId === campaign.id);
            const pace = email ? formatSendPace(email.stats.sent, email.stats.remaining, email.startedAt) : null;
            const showResults = Boolean(email && (email.status === "sending" || email.status === "sent" || email.stats.sent > 0 || email.stats.failed > 0));
            return (
              <div
                key={campaign.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--csc-row-divider)] px-4 py-4"
              >
                <Link href={`/admin/marketing/campaigns/${campaign.id}`} className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-white">{campaign.name}</h3>
                  <p className="mt-1 text-xs text-gray-500">{email?.subject || "No subject yet"}</p>
                  {showResults && email ? (
                    <p className="mt-1 text-xs text-white/70">
                      {email.stats.sent} sent
                      {` · ${email.stats.delivered} delivered`}
                      {` · ${email.stats.bounced} bounced`}
                      {email.stats.failed > 0 ? ` · ${email.stats.failed} failed` : ""}
                      {typeof email.stats.remaining === "number" && email.stats.remaining > 0 ? ` · ${email.stats.remaining} left` : ""}
                      {email.stats.opened > 0 ? ` · ${email.stats.opened} opened` : ""}
                      {email.stats.clicked > 0 ? ` · ${email.stats.clicked} clicked` : ""}
                      {pace && email.status === "sending" ? ` · ${pace}` : ""}
                    </p>
                  ) : null}
                  {email?.stats.lastError ? <p className="mt-1 text-xs text-red-300">{email.stats.lastError}</p> : null}
                </Link>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill tone="neutral">{campaign.status}</StatusPill>
                  {email ? <StatusPill tone={email.status === "sent" ? "ok" : "neutral"}>{email.status}</StatusPill> : null}
                  {showResults ? (
                    <SettingsButton href={`/admin/marketing/campaigns/${campaign.id}/results`} title="See send results">
                      Results
                    </SettingsButton>
                  ) : null}
                  <SettingsButton disabled={busy} title="New draft with this email" onClick={() => duplicateCampaign(campaign.id)}>
                    Duplicate
                  </SettingsButton>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
