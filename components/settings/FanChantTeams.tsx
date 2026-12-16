"use client";

import { useCallback, useEffect, useState } from "react";
import QRCodeDisplay from "@/components/QRCodeDisplay";
import { SettingsButton, SettingsPanel } from "@/components/settings/ui";
import { DEFAULT_FAN_CHANT_CONSENT, DEFAULT_FAN_CHANT_PERMISSION, FAN_CHANT_TEAM_ID, type FanChantCampaign } from "@/lib/fan-chant/logic";

const FAN_CHANT_MARK = "/brand/fan-chant/retro-white.png";

type TeamRow = {
  id: string;
  name: string;
  prompt: string;
  permissionText: string;
  consentText: string;
  primaryColor: string;
  recordLabel: string;
  sponsorName: string;
  confirmation: string;
  shareText: string;
  customPassword: boolean;
  updatedAt?: string;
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

export default function FanChantTeams({ teamId }: { teamId: string }) {
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [campaigns, setCampaigns] = useState<FanChantCampaign[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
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
    setTeams((current) =>
      (body.teams ?? []).map((item) => {
        const local = current.find((row) => row.id === item.id);
        if (local?.updatedAt && (!item.updatedAt || local.updatedAt > item.updatedAt)) return { ...item, ...local, customPassword: item.customPassword };
        return item;
      })
    );
    setCampaigns(body.campaigns ?? []);
    setError(null);
  }, []);

  useEffect(() => {
    setOrigin(window.location.origin);
    void load().catch(() => setError("Could not load teams."));
  }, [load]);

  useEffect(() => {
    setNextPassword("");
  }, [teamId]);

  const team = teams.find((item) => item.id === teamId);
  const teamCampaigns = campaigns.filter((item) => item.teamId === team?.id);
  const qrCampaign = teamCampaigns.find((item) => item.active) ?? teamCampaigns[0];
  const qrUrl = team && origin ? `${origin}${playPath(team.id, qrCampaign?.slug ?? "")}` : "";

  async function saveLook(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!team) return;
    setSaving(true);
    setError(null);
    const typedPrompt = String(new FormData(event.currentTarget).get("prompt") ?? team.prompt);
    const res = await fetch(`/api/fan-chant/teams/${team.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: team.name,
        prompt: typedPrompt,
        permissionText: team.permissionText || DEFAULT_FAN_CHANT_PERMISSION,
        consentText: team.consentText || DEFAULT_FAN_CHANT_CONSENT,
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
    const body = (await res.json().catch(() => ({}))) as { error?: string; team?: TeamRow };
    setSaving(false);
    const changedPassword = nextPassword.trim().length >= 4;
    setNextPassword("");
    if (!res.ok || !body.team) {
      setError(body.error || "Could not save that team.");
      return;
    }
    const saved = body.team;
    if (saved.prompt !== typedPrompt.trim().replace(/\s+/g, " ").slice(0, 140)) {
      setError("The line above Record did not save. It is still the previous line.");
      return;
    }
    setTeams((current) => current.map((item) => (item.id === saved.id ? { ...item, ...saved } : item)));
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
            ? `A password protects ${playPath(team.id)}. That gate is for a demo.`
            : team.id === FAN_CHANT_TEAM_ID
              ? "This demo asks for the starter password, fan-chant, until you save one."
              : `${playPath(team.id)} opens on the video. Add a password only for a protected demo.`
          : "A password is only for a protected demo."
      }
      actions={
        qrUrl ? (
          <div className="flex flex-col items-center gap-2">
            <QRCodeDisplay
              url={qrUrl}
              size={120}
              highRes
              logoSrc={FAN_CHANT_MARK}
              imageSize={0.5}
              downloadFilename={`${team?.id ?? "garden"}-chant`}
            />
            <a href={qrUrl} target="_blank" rel="noopener noreferrer" className="csc-link max-w-[10rem] text-center text-[11px]">
              Public link
            </a>
          </div>
        ) : null
      }
    >
      {team && qrUrl ? (
        <a href={qrUrl} target="_blank" rel="noopener noreferrer" className="csc-link text-sm">
          Public link
        </a>
      ) : null}

      {team ? (
        <form onSubmit={saveLook} className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm text-white/70 sm:col-span-2">
            Prompt
            <span className="mt-1 block text-xs text-white/45">Large text on the card. The first sentence is the headline.</span>
            <textarea
              value={team.permissionText || DEFAULT_FAN_CHANT_PERMISSION}
              onChange={(event) => editTeam({ permissionText: event.target.value })}
              className={fieldClass}
              rows={4}
              maxLength={400}
            />
          </label>
          <label className="text-sm text-white/70 sm:col-span-2">
            Permissions
            <span className="mt-1 block text-xs text-white/45">Smaller text beside the checkbox.</span>
            <textarea
              value={team.consentText || DEFAULT_FAN_CHANT_CONSENT}
              onChange={(event) => editTeam({ consentText: event.target.value })}
              className={fieldClass}
              rows={3}
              maxLength={400}
            />
          </label>
          <label className="text-sm text-white/70 sm:col-span-2">
            Password for a protected demo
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
            Line above Record
            <span className="mt-1 block text-xs text-white/45">First sentence is the action. The rest is the lighter line under it.</span>
            <input name="prompt" value={team.prompt} onChange={(event) => editTeam({ prompt: event.target.value })} className={fieldClass} maxLength={140} />
          </label>
          <label className="text-sm text-white/70">
            Record button
            <input value={team.recordLabel} onChange={(event) => editTeam({ recordLabel: event.target.value })} className={fieldClass} maxLength={40} />
          </label>
          <label className="text-sm text-white/70">
            Button color
            <span className="mt-1 block text-xs text-white/45">The record button uses this color.</span>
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
            {team.customPassword && team.id !== FAN_CHANT_TEAM_ID ? (
              <SettingsButton
                type="button"
                disabled={saving}
                onClick={() => {
                  setSaving(true);
                  setError(null);
                  void fetch(`/api/fan-chant/teams/${team.id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ clearPassword: true }),
                  })
                    .then(async (res) => {
                      setSaving(false);
                      if (!res.ok) {
                        setError("Could not open that garden.");
                        return;
                      }
                      setNote(`${team.name} opens on the video.`);
                      await load();
                    })
                    .catch(() => {
                      setSaving(false);
                      setError("Could not open that garden.");
                    });
                }}
              >
                Open this garden
              </SettingsButton>
            ) : null}
            {note ? <p className="mt-3 text-sm text-white/80">{note}</p> : null}
            {error ? <p className="mt-3 text-sm text-white">{error}</p> : null}
          </div>
        </form>
      ) : null}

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
