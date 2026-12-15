"use client";

import { useCallback, useEffect, useState } from "react";
import { CREATIVE_STATUSES, type CreativeStatus } from "@/lib/fan-chant/logic";
import { SettingsButton, SettingsPanel, StatusPill, type StatusTone } from "@/components/settings/ui";

type ReviewRow = {
  id: string;
  createdAt: string;
  fanName: string;
  email: string;
  label: string;
  visibility: "pending" | "public" | "rejected" | "removed";
  creativeStatus: CreativeStatus;
  featured: boolean;
  moderationReason: string;
  hearts: number;
  forwards: number;
  ready: boolean;
  marketingConsent: boolean;
  teamId: string;
};

const VISIBILITY_LABEL: Record<ReviewRow["visibility"], string> = {
  pending: "In review",
  public: "On the garden",
  rejected: "Rejected",
  removed: "Removed",
};

const VISIBILITY_TONE: Record<ReviewRow["visibility"], StatusTone> = {
  pending: "warn",
  public: "ok",
  rejected: "off",
  removed: "off",
};

export default function FanChantReview() {
  const [chants, setChants] = useState<ReviewRow[]>([]);
  const [teams, setTeams] = useState<{ id: string; name: string }[]>([]);
  const [team, setTeam] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const query = team ? `?team=${encodeURIComponent(team)}` : "";
    const res = await fetch(`/api/fan-chant/review${query}`, { cache: "no-store" });
    const body = (await res.json().catch(() => ({}))) as {
      chants?: ReviewRow[];
      teams?: { id: string; name: string }[];
      error?: string;
    };
    if (!res.ok) {
      setError(body.error || "Could not load chants.");
      return;
    }
    setChants(body.chants ?? []);
    setTeams(body.teams ?? []);
    setError(null);
  }, [team]);

  useEffect(() => {
    void load().catch(() => setError("Could not load chants."));
  }, [load]);

  async function act(id: string, action: string, extra?: { creativeStatus?: CreativeStatus }) {
    setBusy(id);
    setError(null);
    const res = await fetch(`/api/fan-chant/review/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, reason: reasons[id] ?? "", ...extra }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    setBusy(null);
    if (!res.ok) {
      setError(body.error || "Could not update that chant.");
      return;
    }
    await load();
  }

  return (
    <SettingsPanel
      eyebrow="Review"
      title="Chants"
      description="Nothing plays in the garden until you approve it. Production status is for the creative team and does not publish the video."
    >
      <label className="block max-w-xs text-sm text-white/70">
        Team
        <select
          value={team}
          onChange={(event) => setTeam(event.target.value)}
          className="mt-1 w-full rounded-lg border border-white/15 bg-transparent px-3 py-2 text-sm text-white focus:border-[var(--csc-accent)] focus:outline-none"
        >
          <option value="">All teams</option>
          {teams.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      {error ? <p className="text-sm text-white">{error}</p> : null}
      {chants.length === 0 ? <p className="text-sm text-gray-400">No chants yet.</p> : null}
      <div className="csc-list">
        {chants.map((chant) => (
          <div key={chant.id} className="csc-list-row" style={{ flexDirection: "column", alignItems: "stretch" }}>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-white">{chant.fanName || "Unnamed"}</p>
                <span className="text-xs text-gray-400">{teams.find((item) => item.id === chant.teamId)?.name || chant.teamId}</span>
                <StatusPill tone={VISIBILITY_TONE[chant.visibility]}>{VISIBILITY_LABEL[chant.visibility]}</StatusPill>
                {chant.featured ? <StatusPill tone="ok">Featured</StatusPill> : null}
                {!chant.ready ? <StatusPill tone="warn">File missing</StatusPill> : null}
              </div>
              <p className="mt-1 text-sm text-gray-300">{chant.label || "No title"}</p>
              <p className="mt-1 text-xs text-gray-400">
                {chant.email || "No email"}
                {chant.marketingConsent ? " · asked for mail" : ""}
                {" · "}
                {chant.hearts} hearts · {chant.forwards} forwards
              </p>
              {chant.moderationReason ? <p className="mt-1 text-xs text-gray-400">{chant.moderationReason}</p> : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SettingsButton type="button" onClick={() => setOpenId((current) => (current === chant.id ? null : chant.id))}>
                {openId === chant.id ? "Hide" : "Play"}
              </SettingsButton>
              {chant.visibility !== "public" ? (
                <SettingsButton type="button" variant="primary" disabled={busy === chant.id || !chant.ready} onClick={() => void act(chant.id, "approve")}>
                  Approve
                </SettingsButton>
              ) : null}
              {chant.visibility === "public" && !chant.featured ? (
                <SettingsButton type="button" disabled={busy === chant.id} onClick={() => void act(chant.id, "feature")}>
                  Feature
                </SettingsButton>
              ) : null}
              {chant.featured ? (
                <SettingsButton type="button" disabled={busy === chant.id} onClick={() => void act(chant.id, "unfeature")}>
                  Unfeature
                </SettingsButton>
              ) : null}
              {chant.visibility === "public" ? (
                <SettingsButton type="button" disabled={busy === chant.id} onClick={() => void act(chant.id, "remove")}>
                  Remove
                </SettingsButton>
              ) : null}
              {chant.visibility === "pending" ? (
                <SettingsButton type="button" disabled={busy === chant.id} onClick={() => void act(chant.id, "reject")}>
                  Reject
                </SettingsButton>
              ) : null}
              {chant.visibility === "rejected" || chant.visibility === "removed" ? (
                <SettingsButton type="button" disabled={busy === chant.id} onClick={() => void act(chant.id, "restore")}>
                  Restore
                </SettingsButton>
              ) : null}
              <label className="text-xs text-gray-400">
                Production
                <select
                  value={chant.creativeStatus}
                  onChange={(event) => void act(chant.id, "", { creativeStatus: event.target.value as CreativeStatus })}
                  className="ml-2 rounded-lg border border-white/15 bg-transparent px-2 py-1 text-sm text-white"
                >
                  {CREATIVE_STATUSES.map((status) => (
                    <option key={status} value={status} className="bg-black">
                      {status.split("_").join(" ")}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {openId === chant.id ? (
              <div className="w-full">
                <video src={`/api/fan-chant/video/${chant.id}`} controls playsInline className="max-h-80 w-full rounded-lg bg-black" />
                <label className="mt-3 block text-xs text-gray-400">
                  Reason
                  <input
                    value={reasons[chant.id] ?? chant.moderationReason}
                    onChange={(event) => setReasons((current) => ({ ...current, [chant.id]: event.target.value }))}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-transparent px-3 py-2 text-sm text-white"
                  />
                </label>
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </SettingsPanel>
  );
}
