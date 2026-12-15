import { listReview, type ReviewChant } from "./store";
import { listCampaigns, listTeams } from "./teams";

export type CampaignReport = {
  id: string;
  name: string;
  slug: string;
  active: boolean;
  chants: number;
  onGarden: number;
  hearts: number;
  forwards: number;
};

export type TeamReport = {
  teamId: string;
  name: string;
  pending: number;
  public: number;
  rejected: number;
  removed: number;
  featured: number;
  hearts: number;
  forwards: number;
  campaigns: CampaignReport[];
};

function sum(rows: ReviewChant[], field: "hearts" | "forwards"): number {
  return rows.reduce((total, row) => total + row[field], 0);
}

export async function gardenReport(): Promise<TeamReport[]> {
  const teams = await listTeams();
  const [chants, campaignGroups] = await Promise.all([
    listReview(),
    Promise.all(teams.map((team) => listCampaigns(team.id))),
  ]);
  const campaigns = campaignGroups.flat();
  return teams.map((team) => {
    const rows = chants.filter((chant) => chant.teamId === team.id);
    return {
      teamId: team.id,
      name: team.name,
      pending: rows.filter((chant) => chant.visibility === "pending").length,
      public: rows.filter((chant) => chant.visibility === "public").length,
      rejected: rows.filter((chant) => chant.visibility === "rejected").length,
      removed: rows.filter((chant) => chant.visibility === "removed").length,
      featured: rows.filter((chant) => chant.featured).length,
      hearts: sum(rows, "hearts"),
      forwards: sum(rows, "forwards"),
      campaigns: campaigns
        .filter((campaign) => campaign.teamId === team.id)
        .map((campaign) => {
          const group = rows.filter((chant) => chant.campaignId === campaign.id);
          return {
            id: campaign.id,
            name: campaign.name,
            slug: campaign.slug,
            active: campaign.active,
            chants: group.length,
            onGarden: group.filter((chant) => chant.visibility === "public").length,
            hearts: sum(group, "hearts"),
            forwards: sum(group, "forwards"),
          };
        }),
    };
  });
}
