"use client";

import { useEffect, useState } from "react";
import { SettingsButton, SettingsPanel } from "@/components/settings/ui";

export default function FanChantSettings() {
  const [password, setPassword] = useState("");
  const [custom, setCustom] = useState(false);
  const [starter, setStarter] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void fetch("/api/fan-chant/access")
      .then((res) => res.json())
      .then((body: { custom?: boolean; starter?: string | null }) => {
        setCustom(Boolean(body.custom));
        setStarter(body.starter ?? null);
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
      {note ? <p className="mt-3 text-sm text-white/80">{note}</p> : null}
      {error ? <p className="mt-3 text-sm text-white">{error}</p> : null}
    </SettingsPanel>
  );
}
