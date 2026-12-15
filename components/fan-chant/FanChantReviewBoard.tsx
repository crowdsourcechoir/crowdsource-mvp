"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { SettingsButton } from "@/components/settings/ui";

type ReviewRow = {
  id: string;
  createdAt: string;
  fanName: string;
  label: string;
  visibility: "pending" | "public" | "rejected" | "removed";
  teamId: string;
  ready: boolean;
};

type Filter = "review" | "approved";

function ChantCard({
  chant,
  teamName,
  busy,
  onApprove,
  onRemove,
}: {
  chant: ReviewRow;
  teamName: string;
  busy: boolean;
  onApprove?: () => void;
  onRemove?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const when = new Date(chant.createdAt).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  async function toggle() {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      try {
        await el.play();
      } catch {
        setPlaying(false);
      }
      return;
    }
    el.pause();
  }

  function toggleSound() {
    const el = videoRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setMuted(el.muted);
  }

  return (
    <article className="w-full max-w-[160px]">
      <div className="relative overflow-hidden rounded-[1.25rem] border border-white/10 bg-black ring-1 ring-white/10">
        <video
          ref={videoRef}
          src={`/api/fan-chant/video/${chant.id}`}
          playsInline
          muted
          preload="auto"
          className="aspect-[9/16] w-full bg-black object-cover"
          onLoadedData={(event) => {
            const el = event.currentTarget;
            if (el.currentTime < 0.05 && el.duration > 0.2) {
              try {
                el.currentTime = 0.1;
              } catch {
                /* some phones ignore an early seek */
              }
            }
          }}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        />
        <div className="absolute bottom-2 left-2 flex items-center gap-1">
          <button
            type="button"
            onClick={() => void toggle()}
            className="csc-btn-circle bg-black text-xs text-white"
            aria-label={playing ? "Pause" : "Play"}
          >
            {playing ? "❚❚" : "▶"}
          </button>
          <button type="button" onClick={toggleSound} className="csc-btn-circle bg-black text-white" aria-label={muted ? "Unmute" : "Mute"}>
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden fill="currentColor">
              {muted ? (
                <path d="M4 9v6h4l5 4V5L8 9H4zm13.5 3 2.2-2.2-1.4-1.4L16 10.6l-2.3-2.2-1.4 1.4L14.6 12l-2.3 2.2 1.4 1.4L16 13.4l2.3 2.2 1.4-1.4L17.5 12z" />
              ) : (
                <path d="M4 9v6h4l5 4V5L8 9H4zm11.5 3a4.5 4.5 0 0 0-2.5-4.03v8.06A4.5 4.5 0 0 0 15.5 12z" />
              )}
            </svg>
          </button>
        </div>
      </div>
      <div className="mt-2 space-y-1">
        <p className="truncate text-sm font-semibold text-white">{chant.fanName || "Unnamed"}</p>
        <p className="line-clamp-2 text-xs text-gray-300">{chant.label || "Recorded chant"}</p>
        <p className="text-xs text-gray-500">
          {teamName} · {when}
        </p>
        {!chant.ready ? <p className="text-xs text-gray-400">File missing</p> : null}
        {onApprove ? (
          <SettingsButton type="button" variant="primary" disabled={busy || !chant.ready} onClick={onApprove}>
            Approve
          </SettingsButton>
        ) : null}
        {onRemove ? (
          <SettingsButton type="button" disabled={busy} onClick={onRemove}>
            Remove
          </SettingsButton>
        ) : null}
      </div>
    </article>
  );
}

export default function FanChantReviewBoard() {
  const [chants, setChants] = useState<ReviewRow[]>([]);
  const [teams, setTeams] = useState<{ id: string; name: string }[]>([]);
  const [team, setTeam] = useState("");
  const [filter, setFilter] = useState<Filter>("review");
  const [error, setError] = useState<string | null>(null);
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

  async function act(id: string, action: string) {
    setBusy(id);
    setError(null);
    const res = await fetch(`/api/fan-chant/review/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    setBusy(null);
    if (!res.ok) {
      setError(body.error || "Could not update that chant.");
      return;
    }
    await load();
  }

  const shown = chants.filter((chant) => (filter === "review" ? chant.visibility === "pending" : chant.visibility === "public"));

  return (
    <div className="w-full space-y-6 text-white">
      <div>
        <Link href="/admin/fan-chant" className="csc-link text-sm">
          ← Fan Chant
        </Link>
        <p className="csc-eyebrow mt-4">Fan Chant</p>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Review</h1>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-1.5">
            {(
              [
                ["review", "For Review"],
                ["approved", "Approved"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  filter === key
                    ? "border border-[var(--csc-accent)]/30 bg-[var(--csc-accent)]/15 text-[var(--csc-accent)]"
                    : "border border-transparent text-gray-400 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="text-xs text-gray-400">
            Garden
            <select
              value={team}
              onChange={(event) => setTeam(event.target.value)}
              className="ml-2 rounded-lg border border-white/15 bg-black px-3 py-1.5 text-xs text-white"
            >
              <option value="">All gardens</option>
              {teams.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      {error ? <p className="text-sm text-white">{error}</p> : null}
      {shown.length === 0 ? (
        <p className="text-sm text-gray-500">{filter === "review" ? "Nothing is waiting for review." : "Nothing is approved yet."}</p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {shown.map((chant) => (
            <ChantCard
              key={chant.id}
              chant={chant}
              teamName={teams.find((item) => item.id === chant.teamId)?.name || chant.teamId}
              busy={busy === chant.id}
              onApprove={filter === "review" ? () => void act(chant.id, "approve") : undefined}
              onRemove={filter === "approved" ? () => void act(chant.id, "remove") : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}
