"use client";

import { useEffect, useRef, useState } from "react";
import {
  FieldLabel,
  InlineNote,
  SettingsButton,
  SettingsPanel,
  StatusPill,
  TextField,
  ToggleRow,
} from "@/components/settings/ui";
import type { MarketingSettings } from "@/lib/marketing/types";

function snapshotOf(settings: MarketingSettings, resendHours: number | null): string {
  return JSON.stringify({ settings, resendHours });
}

function hoursOf(value: unknown): number | null {
  return value === 24 || value === 48 || value === 72 ? value : null;
}

export default function MarketingSettingsClient() {
  const [settings, setSettings] = useState<MarketingSettings | null>(null);
  const [resendHours, setResendHours] = useState<number | null>(null);
  const [resendConfigured, setResendConfigured] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const settingsRef = useRef(settings);
  const resendRef = useRef(resendHours);
  const savedKey = useRef("");
  const ready = useRef(false);
  settingsRef.current = settings;
  resendRef.current = resendHours;

  useEffect(() => {
    fetch("/api/marketing/settings", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Failed to load");
        const hours = hoursOf(data.resendHours);
        setSettings(data.settings);
        setResendHours(hours);
        setResendConfigured(Boolean(data.resendConfigured));
        savedKey.current = snapshotOf(data.settings, hours);
        ready.current = true;
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load"));
  }, []);

  async function save() {
    const current = settingsRef.current;
    if (!current) return;
    const hours = resendRef.current;
    const startedKey = snapshotOf(current, hours);
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/marketing/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ ...current, resendHours: hours }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Save failed");
      const nextHours = hoursOf(data.resendHours);
      savedKey.current = snapshotOf(data.settings, nextHours);
      if (snapshotOf(settingsRef.current ?? current, resendRef.current) !== startedKey) return;
      setSettings(data.settings);
      setResendHours(nextHours);
      if (typeof data.warning === "string" && data.warning) setError(data.warning);
      else setMessage("Saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!ready.current || !settings) return;
    const key = snapshotOf(settings, resendHours);
    if (key === savedKey.current) return;
    const handle = window.setTimeout(() => {
      void save();
    }, 700);
    return () => window.clearTimeout(handle);
  }, [settings, resendHours]);

  if (!settings) {
    return <p className="text-sm text-gray-400">{error || "Loading…"}</p>;
  }

  return (
    <div className="space-y-6">
      <SettingsPanel
        eyebrow="Integrations"
        title="Marketing delivery"
        description="Resend delivers mail. Octo owns audience, consent, segments, and campaigns. Bulk sends stay paused until you enable them."
        actions={
          <>
            <StatusPill tone={resendConfigured ? "ok" : "warn"}>
              {resendConfigured ? "RESEND_API_KEY set" : "RESEND_API_KEY missing"}
            </StatusPill>
            <StatusPill tone={settings.sendsEnabled ? "ok" : "off"}>
              {settings.sendsEnabled ? "List on" : "List paused"}
            </StatusPill>
          </>
        }
      >
        <ToggleRow
          label="Enable marketing sends"
          hint="Required before a list send. A test send still goes out through Google when sending is on in Settings → Google connections."
          checked={settings.sendsEnabled}
          onChange={(sendsEnabled) => setSettings({ ...settings, sendsEnabled })}
        />
      </SettingsPanel>

      <SettingsPanel
        title="Resend to non-openers"
        description="List sends record an open when the inbox loads the message. After the delay, people with no recorded open who are still subscribed get the same email again. Off leaves every send as a single mailing."
      >
        <FieldLabel>Wait before resending</FieldLabel>
        <select
          value={resendHours ?? ""}
          onChange={(event) => setResendHours(event.target.value ? Number(event.target.value) : null)}
          className="mt-1 w-full rounded-md border border-white/15 bg-black px-3 py-2 text-sm text-white"
        >
          <option value="">Off</option>
          <option value="24">24 hours</option>
          <option value="48">48 hours</option>
          <option value="72">72 hours</option>
        </select>
      </SettingsPanel>

      <SettingsPanel title="From identity">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel>From name</FieldLabel>
            <TextField
              value={settings.fromName}
              onChange={(fromName) => setSettings({ ...settings, fromName })}
            />
          </div>
          <div>
            <FieldLabel hint="Must be on a verified Resend domain">From email</FieldLabel>
            <TextField
              value={settings.fromEmail}
              onChange={(fromEmail) => setSettings({ ...settings, fromEmail })}
              placeholder="hello@crowdsourcechoir.com"
            />
          </div>
          <div>
            <FieldLabel>Reply-to</FieldLabel>
            <TextField
              value={settings.replyTo ?? ""}
              onChange={(replyTo) => setSettings({ ...settings, replyTo: replyTo || null })}
            />
          </div>
          <div>
            <FieldLabel>Company name</FieldLabel>
            <TextField
              value={settings.companyName}
              onChange={(companyName) => setSettings({ ...settings, companyName })}
            />
          </div>
          <div className="sm:col-span-2">
            <FieldLabel hint="Shown in email footer">Physical address</FieldLabel>
            <TextField
              value={settings.physicalAddress}
              onChange={(physicalAddress) => setSettings({ ...settings, physicalAddress })}
            />
          </div>
        </div>
      </SettingsPanel>

      <SettingsPanel
        title="Acquisition ingest"
        description="Squarespace and Facebook Lead Ads POST here with this shared secret."
      >
        <FieldLabel>Ingest secret</FieldLabel>
        <TextField
          value={settings.ingestSecret ?? ""}
          onChange={(ingestSecret) => setSettings({ ...settings, ingestSecret: ingestSecret || null })}
          placeholder="long random string"
        />
        <InlineNote>
          Endpoints: POST /api/marketing/ingest/squarespace and /api/marketing/ingest/facebook with header
          x-marketing-ingest-secret.
        </InlineNote>
        <InlineNote>
          Resend webhook: POST /api/marketing/webhooks/resend
        </InlineNote>
      </SettingsPanel>

      <SettingsButton variant="primary" disabled={busy} onClick={() => void save()}>
        Save settings
      </SettingsButton>
      {message ? <p className="text-sm text-[var(--csc-accent)]">{message}</p> : null}
      {error ? <p className="text-sm text-red-300">{error}</p> : null}
    </div>
  );
}
