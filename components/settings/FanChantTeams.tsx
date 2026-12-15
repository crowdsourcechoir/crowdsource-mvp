"use client";

import { useCallback, useEffect, useState } from "react";
import QRCodeDisplay from "@/components/QRCodeDisplay";
import { SettingsButton, SettingsPanel } from "@/components/settings/ui";
import { FAN_CHANT_TEAM_ID, type FanChantCampaign } from "@/lib/fan-chant/logic";

type TeamRow = {
  id: string;
  name: string;
  prompt: string;
  primaryColor: string;
  recordLabel: string;
  sponsorName: string;
  confirmation: string;
  shareText: string;
  customPassword: boolean;
  timing: { countdownSeconds: number; recordSeconds: number };
};

const fieldClass =
  "mt-1 w-full rounded-lg border border-white/15 bg-transparent px-3 py-2 text-sm text-white focus:border-[var(--csc-accent)] focus:outline-none";
const rowClass =
  "w-full rounded-lg border border-white/15 bg-transparent px-3 py-2 text-sm text-white focus:border-[var(--csc-accent)] focus:outline-none";

function playPath(teamId: string, campaignSlug = ""): string {
  const path = teamId === FAN_CHANT_TEAM_ID ? "/fan-chant/play" : `/fan-chant/play/${teamId}`;
  return campaignSlug ? `${path}?c=${encodeURIComponent(campaignSlug)}` : path;
}

export default function FanChantTeams() {
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [campaigns, setCampaigns] = useState<FanChantCampaign[]>([]);
  const [selected, setSelected] = useState("boston-red-sox");
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [password, setPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  const [campaignName, setCampaignName] = useState("");
  const [campaignSlug, setCampaignSlug] = useState("");
  const [campaignPrompt, setCampaignPrompt] = useState("");
  const [campaignSeconds, setCampaignSeconds] = useState("");
  const [campaignStart, setCampaignStart] = useState("");
  const [campaignEnd, setCampaignEnd] = useState("");
  const [origin, setOrigin] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/fan-chant/teams", { cache: "no-store" });
    const body = (await res.json().catch(() => ({}))) as { teams?: TeamRow[]; campaigns?: FanChantCampaign[]; error?: string };
    if (!res.ok) {
      setError(body.error || "Could not load teams.");
      return;
    }
    setTeams(body.teams ?? []);
    setCampaigns(body.campaigns ?? []);
    setError(null);
  }, []);

  useEffect(() => {
    setOrigin(window.location.origin);
    void load().catch(() => setError("Could not load teams."));
  }, [load]);

  useEffect(() => {
    setNextPassword("");
  }, [selected]);

  const team = teams.find((item) => item.id === selected) ?? teams[0];
  const teamCampaigns = campaigns.filter((item) => item.teamId === team?.id);
  const qrCampaign = teamCampaigns.find((item) => item.active) ?? teamCampaigns[0];
  const qrUrl = team && origin ? `${origin}${playPath(team.id, qrCampaign?.slug ?? "")}` : "";

  async function createTeam(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNote(null);
    const res = await fetch("/api/fan-chant/teams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, id: link, password }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string; team?: TeamRow };
    setSaving(false);
    if (!res.ok || !body.team) {
      setError(body.error || "Could not add that team.");
      return;
    }
    setName("");
    setLink("");
    setPassword("");
    setSelected(body.team.id);
    setNote(`${body.team.name} is ready at ${playPath(body.team.id)}.`);
    await load();
  }

  async function saveLook(event: React.FormEvent) {
    event.preventDefault();
    if (!team) return;
    setSaving(true);
    setError(null);
    const res = await fetch(`/api/fan-chant/teams/${team.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: team.name,
        prompt: team.prompt,
        primaryColor: team.primaryColor,
        recordLabel: team.recordLabel,
        sponsorName: team.sponsorName,
        confirmation: team.confirmation,
        shareText: team.shareText,
        countdownSeconds: team.timing.countdownSeconds,
        recordSeconds: team.timing.recordSeconds,
        password: nextPassword.trim() || undefined,
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    setSaving(false);
    const changedPassword = nextPassword.trim().length >= 4;
    setNextPassword("");
    if (!res.ok) {
      setError(body.error || "Could not save that team.");
      return;
    }
    setNote(
      changedPassword
        ? `${team.name} is saved. ${playPath(team.id)} opens with the new password.`
        : `${team.name} is saved. The password on ${playPath(team.id)} is unchanged.`
    );
    await load();
  }

  function editTeam(patch: Partial<TeamRow>) {
    setTeams((current) => current.map((item) => (item.id === team?.id ? { ...item, ...patch } : item)));
  }

  async function addCampaign(event: React.FormEvent) {
    event.preventDefault();
    if (!team) return;
    setSaving(true);
    setError(null);
    const res = await fetch(`/api/fan-chant/teams/${team.id}/campaigns`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: campaignName,
        slug: campaignSlug,
        prompt: campaignPrompt,
        recordSeconds: campaignSeconds,
        startsAt: campaignStart,
        endsAt: campaignEnd,
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    setSaving(false);
    if (!res.ok) {
      setError(body.error || "Could not add that campaign.");
      return;
    }
    setCampaignName("");
    setCampaignSlug("");
    setCampaignPrompt("");
    setCampaignSeconds("");
    setCampaignStart("");
    setCampaignEnd("");
    setNote("The campaign is on. Fans can record while it is open.");
    await load();
  }

  async function setCampaignActive(campaign: FanChantCampaign, active: boolean) {
    setSaving(true);
    setError(null);
    const res = await fetch(`/api/fan-chant/campaigns/${campaign.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active }),
    });
    setSaving(false);
    if (!res.ok) {
      setError("Could not update that campaign.");
      return;
    }
    await load();
  }

  return (
    <SettingsPanel
      eyebrow="Gardens"
      title={team?.name ?? "Gardens"}
      description={
        team
          ? team.customPassword
            ? `A password is already set for ${playPath(team.id)}. Type a new one to replace it.`
            : team.id === FAN_CHANT_TEAM_ID
              ? "The starter password is fan-chant until you save a new one."
              : `Save a password before ${playPath(team.id)} can open.`
          : "Each garden has its own password."
      }
      actions={
        qrUrl ? (
          <div className="flex flex-col items-center gap-2">
            <QRCodeDisplay url={qrUrl} size={72} highRes downloadFilename={`${team?.id ?? "garden"}-chant`} />
            <p className="max-w-[10rem] text-center text-[11px] text-gray-400">{qrUrl.replace(origin, "")}</p>
          </div>
        ) : null
      }
    >
      <div className="csc-list">
        {teams.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSelected(item.id)}
            className="csc-list-row w-full text-left"
          >
            <span className="text-sm font-semibold" style={item.id === team?.id ? { color: "var(--csc-accent)" } : undefined}>
              {item.name}
            </span>
            <span className="text-xs text-gray-400">{playPath(item.id)}</span>
          </button>
        ))}
      </div>

      {team ? (
        <form onSubmit={saveLook} className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm text-white/70 sm:col-span-2">
            Password for {team.name}
            <input
              type="password"
              value={nextPassword}
              onChange={(event) => setNextPassword(event.target.value)}
              autoComplete="new-password"
              className={fieldClass}
            />
          </label>
          <label className="text-sm text-white/70">
            Name
            <input value={team.name} onChange={(event) => editTeam({ name: event.target.value })} className={fieldClass} />
          </label>
          <label className="text-sm text-white/70">
            Prompt
            <input value={team.prompt} onChange={(event) => editTeam({ prompt: event.target.value })} className={fieldClass} maxLength={140} />
          </label>
          <label className="text-sm text-white/70">
            Record button
            <input value={team.recordLabel} onChange={(event) => editTeam({ recordLabel: event.target.value })} className={fieldClass} maxLength={40} />
          </label>
          <label className="text-sm text-white/70">
            Color
            <input value={team.primaryColor} onChange={(event) => editTeam({ primaryColor: event.target.value })} placeholder="#ff2b2b" className={fieldClass} />
          </label>
          <label className="text-sm text-white/70">
            Countdown
            <input
              type="number"
              min={1}
              max={8}
              value={team.timing.countdownSeconds}
              onChange={(event) => editTeam({ timing: { ...team.timing, countdownSeconds: Number(event.target.value) } })}
              className={fieldClass}
            />
          </label>
          <label className="text-sm text-white/70">
            Take, seconds
            <input
              type="number"
              min={3}
              max={30}
              value={team.timing.recordSeconds}
              onChange={(event) => editTeam({ timing: { ...team.timing, recordSeconds: Number(event.target.value) } })}
              className={fieldClass}
            />
          </label>
          <label className="text-sm text-white/70 sm:col-span-2">
            Share line
            <input value={team.shareText} onChange={(event) => editTeam({ shareText: event.target.value })} className={fieldClass} maxLength={140} />
          </label>
          <label className="text-sm text-white/70">
            Sponsor
            <input value={team.sponsorName} onChange={(event) => editTeam({ sponsorName: event.target.value })} className={fieldClass} maxLength={40} />
          </label>
          <label className="text-sm text-white/70">
            Confirmation
            <input value={team.confirmation} onChange={(event) => editTeam({ confirmation: event.target.value })} className={fieldClass} maxLength={240} />
          </label>
          <div className="sm:col-span-2">
            <SettingsButton type="submit" variant="primary" disabled={saving || (nextPassword.trim().length > 0 && nextPassword.trim().length < 4)}>
              {saving ? "Saving…" : `Save ${team.name}`}
            </SettingsButton>
            {note ? <p className="mt-3 text-sm text-white/80">{note}</p> : null}
            {error ? <p className="mt-3 text-sm text-white">{error}</p> : null}
          </div>
        </form>
      ) : null}

      <p className="csc-eyebrow">Add a garden</p>
      <form onSubmit={createTeam} className="grid gap-3 sm:grid-cols-4">
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Team name" className={rowClass} maxLength={60} aria-label="Team name" />
        <input value={link} onChange={(event) => setLink(event.target.value)} placeholder="short link" className={rowClass} maxLength={40} aria-label="Short link" />
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Password" className={rowClass} aria-label="Password for the new garden" />
        <SettingsButton type="submit" variant="primary" disabled={saving || name.trim().length < 2 || password.trim().length < 4}>
          {saving ? "Saving…" : "Add"}
        </SettingsButton>
      </form>

      {team ? (
        <>
          <p className="csc-eyebrow">Campaigns</p>
          <div className="csc-list">
            {teamCampaigns.length === 0 ? <p className="text-sm text-gray-400">No campaigns yet.</p> : null}
            {teamCampaigns.map((campaign) => (
              <div key={campaign.id} className="csc-list-row">
                <div>
                  <p className="text-sm font-semibold text-white">{campaign.name}</p>
                  <p className="text-xs text-gray-400">
                    {playPath(team.id, campaign.slug)}
                    {campaign.prompt ? ` · ${campaign.prompt}` : ""}
                  </p>
                </div>
                <SettingsButton type="button" disabled={saving} onClick={() => void setCampaignActive(campaign, !campaign.active)}>
                  {campaign.active ? "Close recording" : "Open recording"}
                </SettingsButton>
              </div>
            ))}
          </div>
          <form onSubmit={addCampaign} className="grid gap-3 sm:grid-cols-2">
            <input value={campaignName} onChange={(event) => setCampaignName(event.target.value)} placeholder="Campaign name" className={rowClass} maxLength={60} aria-label="Campaign name" />
            <input value={campaignPrompt} onChange={(event) => setCampaignPrompt(event.target.value)} placeholder="Line above Record" className={rowClass} maxLength={140} aria-label="Line above Record" />
            <input value={campaignSlug} onChange={(event) => setCampaignSlug(event.target.value)} placeholder="short link" className={rowClass} maxLength={40} aria-label="Campaign link" />
            <input value={campaignSeconds} onChange={(event) => setCampaignSeconds(event.target.value)} placeholder="Take seconds" inputMode="numeric" className={rowClass} aria-label="Take seconds" />
            <label className="text-sm text-white/70">
              Opens
              <input type="datetime-local" value={campaignStart} onChange={(event) => setCampaignStart(event.target.value)} className={fieldClass} />
            </label>
            <label className="text-sm text-white/70">
              Closes
              <input type="datetime-local" value={campaignEnd} onChange={(event) => setCampaignEnd(event.target.value)} className={fieldClass} />
            </label>
            <div>
              <SettingsButton type="submit" variant="primary" disabled={saving || campaignName.trim().length < 2}>
                {saving ? "Saving…" : "Add campaign"}
              </SettingsButton>
            </div>
          </form>
        </>
      ) : null}
    </SettingsPanel>
  );
}
