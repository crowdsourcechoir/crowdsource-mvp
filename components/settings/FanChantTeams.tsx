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

function playPath(teamId: string, campaignSlug = ""): string {
  const path = teamId === FAN_CHANT_TEAM_ID ? "/fan-chant/play" : `/fan-chant/play/${teamId}`;
  return campaignSlug ? `${path}?c=${encodeURIComponent(campaignSlug)}` : path;
}

export default function FanChantTeams() {
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [campaigns, setCampaigns] = useState<FanChantCampaign[]>([]);
  const [selected, setSelected] = useState(FAN_CHANT_TEAM_ID);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [password, setPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  const [prompt, setPrompt] = useState("");
  const [color, setColor] = useState("");
  const [recordLabel, setRecordLabel] = useState("");
  const [sponsor, setSponsor] = useState("");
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
      body: JSON.stringify({ name, id: link, password, prompt, primaryColor: color, recordLabel, sponsorName: sponsor }),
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
    setPrompt("");
    setColor("");
    setRecordLabel("");
    setSponsor("");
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
        password: nextPassword.trim() || undefined,
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    setSaving(false);
    setNextPassword("");
    if (!res.ok) {
      setError(body.error || "Could not save that team.");
      return;
    }
    setNote("The garden look is saved.");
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
    <div className="space-y-5">
      <SettingsPanel
        eyebrow="Gardens"
        title="Teams"
        description="Each team has its own password, feed, and look. Leave the prompt, color, and sponsor empty and the generic Fan Chant demo stays as it is."
      >
        <div className="csc-list">
          {teams.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelected(item.id)}
              className="csc-list-row w-full text-left"
            >
              <span className="text-sm font-semibold text-white">{item.name}</span>
              <span className="text-xs text-gray-400">{playPath(item.id)}</span>
            </button>
          ))}
        </div>
        <form onSubmit={createTeam} className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm text-white/70">
            Team name
            <input value={name} onChange={(event) => setName(event.target.value)} className={fieldClass} maxLength={60} />
          </label>
          <label className="text-sm text-white/70">
            Short link
            <input value={link} onChange={(event) => setLink(event.target.value)} placeholder="mariners" className={fieldClass} maxLength={40} />
          </label>
          <label className="text-sm text-white/70">
            Password
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} className={fieldClass} />
          </label>
          <label className="text-sm text-white/70">
            Prompt
            <input value={prompt} onChange={(event) => setPrompt(event.target.value)} className={fieldClass} maxLength={140} />
          </label>
          <label className="text-sm text-white/70">
            Color
            <input value={color} onChange={(event) => setColor(event.target.value)} placeholder="#0c2340" className={fieldClass} />
          </label>
          <label className="text-sm text-white/70">
            Record button
            <input value={recordLabel} onChange={(event) => setRecordLabel(event.target.value)} className={fieldClass} maxLength={40} />
          </label>
          <label className="text-sm text-white/70 sm:col-span-2">
            Sponsor
            <input value={sponsor} onChange={(event) => setSponsor(event.target.value)} className={fieldClass} maxLength={40} />
          </label>
          <div>
            <SettingsButton type="submit" variant="primary" disabled={saving || name.trim().length < 2 || password.trim().length < 4}>
              {saving ? "Saving…" : "Add team"}
            </SettingsButton>
          </div>
        </form>
      </SettingsPanel>

      {team ? (
        <SettingsPanel
          eyebrow={team.name}
          title="Garden look"
          description="One prompt line sits above Record. A color tints the button. A sponsor name sits under it."
          actions={
            qrUrl ? (
              <div className="flex flex-col items-center gap-2">
                <QRCodeDisplay url={qrUrl} size={96} highRes downloadFilename={`${team.id}-chant`} />
                <p className="max-w-[12rem] text-center text-[11px] text-gray-400">{qrUrl.replace(origin, "")}</p>
              </div>
            ) : null
          }
        >
          <form onSubmit={saveLook} className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm text-white/70">
              Name
              <input value={team.name} onChange={(event) => editTeam({ name: event.target.value })} className={fieldClass} />
            </label>
            <label className="text-sm text-white/70">
              Prompt
              <input value={team.prompt} onChange={(event) => editTeam({ prompt: event.target.value })} className={fieldClass} maxLength={140} />
            </label>
            <label className="text-sm text-white/70">
              Color
              <input value={team.primaryColor} onChange={(event) => editTeam({ primaryColor: event.target.value })} placeholder="#0c2340" className={fieldClass} />
            </label>
            <label className="text-sm text-white/70">
              Record button
              <input value={team.recordLabel} onChange={(event) => editTeam({ recordLabel: event.target.value })} className={fieldClass} maxLength={40} />
            </label>
            <label className="text-sm text-white/70">
              Sponsor
              <input value={team.sponsorName} onChange={(event) => editTeam({ sponsorName: event.target.value })} className={fieldClass} maxLength={40} />
            </label>
            <label className="text-sm text-white/70">
              New password
              <input type="password" value={nextPassword} onChange={(event) => setNextPassword(event.target.value)} className={fieldClass} />
            </label>
            <label className="text-sm text-white/70 sm:col-span-2">
              Confirmation
              <textarea
                value={team.confirmation}
                onChange={(event) => editTeam({ confirmation: event.target.value })}
                rows={2}
                className={fieldClass}
                maxLength={240}
              />
            </label>
            <div>
              <SettingsButton type="submit" variant="primary" disabled={saving}>
                {saving ? "Saving…" : "Save look"}
              </SettingsButton>
            </div>
          </form>
        </SettingsPanel>
      ) : null}

      {team ? (
        <SettingsPanel
          eyebrow={team.name}
          title="Campaigns"
          description="A campaign adds one line and can close the Record button when its window ends. The garden keeps playing."
        >
          <div className="csc-list">
            {teamCampaigns.length === 0 ? <p className="text-sm text-gray-400">No campaigns yet.</p> : null}
            {teamCampaigns.map((campaign) => (
              <div key={campaign.id} className="csc-list-row" style={{ flexDirection: "column", alignItems: "stretch" }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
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
              </div>
            ))}
          </div>
          <form onSubmit={addCampaign} className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm text-white/70">
              Campaign name
              <input value={campaignName} onChange={(event) => setCampaignName(event.target.value)} className={fieldClass} maxLength={60} />
            </label>
            <label className="text-sm text-white/70">
              Short link
              <input value={campaignSlug} onChange={(event) => setCampaignSlug(event.target.value)} placeholder="opening-day" className={fieldClass} maxLength={40} />
            </label>
            <label className="text-sm text-white/70 sm:col-span-2">
              Line above Record
              <input value={campaignPrompt} onChange={(event) => setCampaignPrompt(event.target.value)} className={fieldClass} maxLength={140} />
            </label>
            <label className="text-sm text-white/70">
              Take seconds, if this game is shorter
              <input value={campaignSeconds} onChange={(event) => setCampaignSeconds(event.target.value)} inputMode="numeric" className={fieldClass} />
            </label>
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
        </SettingsPanel>
      ) : null}
      {note ? <p className="text-sm text-white/80">{note}</p> : null}
      {error ? <p className="text-sm text-white">{error}</p> : null}
    </div>
  );
}
