"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import QRCodeDisplay from "@/components/QRCodeDisplay";
import { FAN_CHANT_TEAM_ID } from "@/lib/fan-chant/logic";

const FAN_CHANT_MARK = "/brand/fan-chant/retro-white.png";

type TeamRow = { id: string; name: string };

function playPath(teamId: string): string {
  return teamId === FAN_CHANT_TEAM_ID ? "/fan-chant/play" : `/fan-chant/play/${teamId}`;
}

const rowClass =
  "w-full rounded-lg border border-white/15 bg-transparent px-3 py-2 text-sm text-white focus:border-[var(--csc-accent)] focus:outline-none";

export default function FanChantGardenList() {
  const router = useRouter();
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [origin, setOrigin] = useState("");
  const [openQr, setOpenQr] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [password, setPassword] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/fan-chant/teams", { cache: "no-store" });
    const body = (await res.json().catch(() => ({}))) as { teams?: TeamRow[]; error?: string };
    if (!res.ok) {
      setError(body.error || "Could not load gardens.");
      setLoading(false);
      return;
    }
    setTeams(body.teams ?? []);
    setError(null);
    setLoading(false);
  }, []);

  useEffect(() => {
    setOrigin(window.location.origin);
    void load().catch(() => setError("Could not load gardens."));
  }, [load]);

  async function createGarden(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const res = await fetch("/api/fan-chant/teams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, id: link, password }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string; team?: TeamRow };
    setSaving(false);
    if (!res.ok || !body.team) {
      setError(body.error || "Could not add that garden.");
      return;
    }
    router.push(`/admin/fan-chant/${body.team.id}`);
  }

  return (
    <div className="w-full text-white">
      <div className="mb-6 sm:mb-8">
        <p className="csc-eyebrow">Chant Gardens</p>
        <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">Fan Chant</h1>
        <p className="mt-2 text-sm text-gray-400">Each garden opens on its video. A password is only for a protected demo.</p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <Link
            href="/admin/fan-chant/review"
            className="rounded-full border border-[var(--csc-accent)]/30 bg-[var(--csc-accent)]/15 px-3 py-1 text-xs font-medium text-[var(--csc-accent)]"
          >
            Review
          </Link>
          <button
            type="button"
            onClick={() => setAdding((current) => !current)}
            className="inline-flex w-full items-center justify-center rounded-lg bg-[var(--csc-accent)] px-4 py-2 text-sm font-semibold text-black sm:w-auto"
          >
            + Add garden
          </button>
        </div>
      </div>

      {adding ? (
        <form onSubmit={createGarden} className="mb-6 grid gap-3 sm:grid-cols-4">
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Garden name" className={rowClass} maxLength={60} aria-label="Garden name" />
          <input value={link} onChange={(event) => setLink(event.target.value)} placeholder="short link" className={rowClass} maxLength={40} aria-label="Short link" />
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Password for a demo" className={rowClass} aria-label="Password for a demo" />
          <button
            type="submit"
            disabled={saving || name.trim().length < 2 || (password.trim().length > 0 && password.trim().length < 4)}
            className="rounded-lg bg-[var(--csc-accent)] px-4 py-2 text-sm font-semibold text-black disabled:opacity-50"
          >
            {saving ? "Saving…" : "Add"}
          </button>
        </form>
      ) : null}

      {error ? <p className="mb-4 text-sm text-white">{error}</p> : null}
      {loading ? <p className="text-sm text-gray-500">Loading…</p> : null}

      <div className="csc-list">
        {teams.map((team) => {
          const href = playPath(team.id);
          const url = origin ? `${origin}${href}` : href;
          const manageHref = `/admin/fan-chant/${team.id}`;
          return (
            <article
              key={team.id}
              role="link"
              tabIndex={0}
              onClick={() => router.push(manageHref)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  router.push(manageHref);
                }
              }}
              className={`csc-list-row${openQr === team.id ? " !flex-wrap" : ""}`}
            >
              <div className="min-w-0">
                <h3 className="truncate text-base font-semibold text-white">{team.name}</h3>
                <p className="mt-0.5 truncate text-xs text-gray-500">{href}</p>
              </div>
              <div className="flex flex-wrap gap-2" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
                <Link
                  href={manageHref}
                  className="rounded-lg border border-[var(--csc-accent)]/40 bg-transparent px-3 py-1.5 text-xs font-medium text-[var(--csc-accent)] transition-colors hover:bg-[var(--csc-accent)]/10"
                >
                  Manage
                </Link>
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-white/15 bg-transparent px-3 py-1.5 text-xs font-medium text-gray-300 transition-colors hover:border-[var(--csc-accent)] hover:text-white"
                >
                  Public Link
                </a>
                <button
                  type="button"
                  onClick={() => setOpenQr((current) => (current === team.id ? null : team.id))}
                  className="rounded-lg border border-white/15 bg-transparent px-3 py-1.5 text-xs font-medium text-gray-300 transition-colors hover:border-[var(--csc-accent)] hover:text-white"
                >
                  {openQr === team.id ? "Hide QR" : "QR"}
                </button>
              </div>
              {openQr === team.id && origin ? (
                <div className="mt-1 w-full basis-full" onClick={(event) => event.stopPropagation()}>
                  <QRCodeDisplay
                    url={url}
                    size={120}
                    highRes
                    logoSrc={FAN_CHANT_MARK}
                    imageSize={0.5}
                    downloadFilename={`${team.id}-chant`}
                    className="w-fit"
                  />
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    </div>
  );
}
