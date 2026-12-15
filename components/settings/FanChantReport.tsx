"use client";

import { useEffect, useState } from "react";
import { SettingsPanel, Stat, StatGrid } from "@/components/settings/ui";
import type { TeamReport } from "@/lib/fan-chant/report";

export default function FanChantReport() {
  const [teams, setTeams] = useState<TeamReport[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/fan-chant/report", { cache: "no-store" })
      .then(async (res) => {
        const body = (await res.json().catch(() => ({}))) as { teams?: TeamReport[]; error?: string };
        if (!res.ok) {
          setError(body.error || "Could not load the report.");
          return;
        }
        setTeams(body.teams ?? []);
      })
      .catch(() => setError("Could not load the report."));
  }, []);

  return (
    <SettingsPanel
      eyebrow="Garden"
      title="Report"
      description="Counts for each team and campaign. Hearts are a signal. Featuring still decides what leads the garden."
    >
      {error ? <p className="text-sm text-white">{error}</p> : null}
      <div className="csc-list">
      {teams.map((team) => (
        <div key={team.teamId} className="csc-list-row" style={{ flexDirection: "column", alignItems: "stretch" }}>
          <p className="text-sm font-semibold text-white">{team.name}</p>
          <StatGrid>
            <Stat label="In review" value={team.pending} />
            <Stat label="On the garden" value={team.public} />
            <Stat label="Featured" value={team.featured} />
            <Stat label="Hearts" value={team.hearts} />
            <Stat label="Forwards" value={team.forwards} />
            <Stat label="Removed" value={team.removed + team.rejected} />
          </StatGrid>
          {team.campaigns.length ? (
            <div className="csc-list">
              {team.campaigns.map((campaign) => (
                <div key={campaign.id} className="csc-list-row">
                  <div>
                    <p className="text-sm text-white">{campaign.name}</p>
                    <p className="text-xs text-gray-400">
                      {campaign.onGarden} on the garden · {campaign.hearts} hearts · {campaign.forwards} forwards
                      {campaign.active ? "" : " · recording closed"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ))}
      </div>
    </SettingsPanel>
  );
}
