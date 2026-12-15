"use client";

import { useEffect, useState } from "react";
import FanChantReport from "@/components/settings/FanChantReport";
import FanChantReview from "@/components/settings/FanChantReview";
import FanChantTeams from "@/components/settings/FanChantTeams";
import { SettingsButton, SettingsPanel } from "@/components/settings/ui";
import { DEFAULT_FAN_CHANT_SHARE, DEFAULT_FAN_CHANT_TIMING, type FanChantTiming } from "@/lib/fan-chant/logic";

export default function FanChantSettings() {
  const [password, setPassword] = useState("");
  const [custom, setCustom] = useState(false);
  const [starter, setStarter] = useState<string | null>(null);
  const [timing, setTiming] = useState<FanChantTiming>(DEFAULT_FAN_CHANT_TIMING);
  const [shareText, setShareText] = useState(DEFAULT_FAN_CHANT_SHARE);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void fetch("/api/fan-chant/access")
      .then((res) => res.json())
      .then((body: { custom?: boolean; starter?: string | null; timing?: FanChantTiming; shareText?: string }) => {
        setCustom(Boolean(body.custom));
        setStarter(body.starter ?? null);
        if (body.timing) setTiming(body.timing);
        if (typeof body.shareText === "string") setShareText(body.shareText);
      })
      .catch(() => setError("Could not read the demo password."));
  }, []);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNote(null);
    const res = await fetch("/api/fan-chant/access", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    setSaving(false);
    if (!res.ok) {
      setError(body.error || "Could not save the password.");
      return;
    }
    setCustom(true);
    setStarter(null);
    setPassword("");
    setNote("The demo password is updated. People already inside will need it again.");
  }

  async function reset() {
    setSaving(true);
    setError(null);
    const res = await fetch("/api/fan-chant/access", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clear: true }),
    });
    setSaving(false);
    if (!res.ok) {
      setError("Could not reset the password.");
      return;
    }
    setCustom(false);
    setStarter("fan-chant");
    setNote("The demo is back on the starter password.");
  }

  return (
    <div className="space-y-5">
    <FanChantReport />
    <FanChantReview />
    <FanChantTeams />
    <SettingsPanel
      eyebrow="Demo"
      title="Password"
      description="The presentation at /fan-chant is open. The playable Chant Garden at /fan-chant/play asks for this password."
    >
      <p className="text-sm text-white/70">
        {custom ? "A custom password is set." : `Starter password: ${starter ?? "fan-chant"}`}
      </p>
      <form onSubmit={save} className="mt-4 flex flex-wrap items-end gap-3">
        <label className="block min-w-[16rem] text-sm text-white/70">
          New password
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-transparent px-3 py-2 text-sm text-white focus:border-[var(--csc-accent)] focus:outline-none"
          />
        </label>
        <SettingsButton type="submit" variant="primary" disabled={saving || password.trim().length < 4}>
          {saving ? "Saving…" : "Save password"}
        </SettingsButton>
        <SettingsButton type="button" onClick={() => void reset()} disabled={saving || !custom}>
          Use starter
        </SettingsButton>
      </form>
    </SettingsPanel>
    <SettingsPanel
      eyebrow="Demo"
      title="Timing"
      description="The countdown is the get-ready beat on the jumbotron. The take is how long the camera records after that."
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setSaving(true);
          setError(null);
          setNote(null);
          void fetch("/api/fan-chant/access", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ timing }),
          })
            .then(async (res) => {
              const body = (await res.json().catch(() => ({}))) as { error?: string; timing?: FanChantTiming };
              if (!res.ok) {
                setError(body.error || "Could not save the timing.");
                return;
              }
              if (body.timing) setTiming(body.timing);
              setNote("The countdown and the take length are updated.");
            })
            .catch(() => setError("Could not save the timing."))
            .finally(() => setSaving(false));
        }}
        className="flex flex-wrap items-end gap-3"
      >
        <label className="block text-sm text-white/70">
          Countdown, seconds
          <input
            type="number"
            min={1}
            max={8}
            value={timing.countdownSeconds}
            onChange={(event) => setTiming((current) => ({ ...current, countdownSeconds: Number(event.target.value) }))}
            className="mt-1 w-28 rounded-lg border border-white/15 bg-transparent px-3 py-2 text-sm text-white focus:border-[var(--csc-accent)] focus:outline-none"
          />
        </label>
        <label className="block text-sm text-white/70">
          Take, seconds
          <input
            type="number"
            min={3}
            max={30}
            value={timing.recordSeconds}
            onChange={(event) => setTiming((current) => ({ ...current, recordSeconds: Number(event.target.value) }))}
            className="mt-1 w-28 rounded-lg border border-white/15 bg-transparent px-3 py-2 text-sm text-white focus:border-[var(--csc-accent)] focus:outline-none"
          />
        </label>
        <SettingsButton type="submit" variant="primary" disabled={saving}>
          {saving ? "Saving…" : "Save timing"}
        </SettingsButton>
      </form>
    </SettingsPanel>
    <SettingsPanel
      eyebrow="Demo"
      title="Share line"
      description="This sentence goes out with the link when a fan forwards a chant. Change it for the team or the game."
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setSaving(true);
          setError(null);
          setNote(null);
          void fetch("/api/fan-chant/access", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ shareText }),
          })
            .then(async (res) => {
              const body = (await res.json().catch(() => ({}))) as { error?: string; shareText?: string };
              if (!res.ok) {
                setError(body.error || "Could not save the share line.");
                return;
              }
              if (typeof body.shareText === "string") setShareText(body.shareText);
              setNote("The share line is updated.");
            })
            .catch(() => setError("Could not save the share line."))
            .finally(() => setSaving(false));
        }}
        className="flex flex-wrap items-end gap-3"
      >
        <label className="block min-w-[18rem] flex-1 text-sm text-white/70">
          Sentence
          <input
            type="text"
            maxLength={140}
            value={shareText}
            onChange={(event) => setShareText(event.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-transparent px-3 py-2 text-sm text-white focus:border-[var(--csc-accent)] focus:outline-none"
          />
        </label>
        <SettingsButton type="submit" variant="primary" disabled={saving}>
          {saving ? "Saving…" : "Save share line"}
        </SettingsButton>
      </form>
    </SettingsPanel>
    {note ? <p className="text-sm text-white/80">{note}</p> : null}
    {error ? <p className="text-sm text-white">{error}</p> : null}
    </div>
  );
}
