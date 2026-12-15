import { NextResponse } from "next/server";
import { hashFanChantPassword } from "@/lib/fan-chant/access";
import { FAN_CHANT_TEAM_ID, fanChantTimingFrom, teamSlug } from "@/lib/fan-chant/logic";
import { listCampaigns, listTeams, saveTeam, teamForAdmin } from "@/lib/fan-chant/teams";
import { signedInOwner } from "@/lib/operators/current";

export const dynamic = "force-dynamic";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export async function GET() {
  if (!(await signedInOwner())) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const teams = await listTeams();
  const campaigns = (await Promise.all(teams.map((team) => listCampaigns(team.id)))).flat();
  return NextResponse.json(
    { teams: teams.map(teamForAdmin), campaigns },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  if (!(await signedInOwner())) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const id = teamSlug(body.id || body.name);
  const password = text(body.password).trim();
  if (!id || id === FAN_CHANT_TEAM_ID) {
    return NextResponse.json({ error: "Choose a short link for this team, like mariners." }, { status: 400 });
  }
  if (password && password.length < 4) {
    return NextResponse.json({ error: "A demo password needs at least 4 characters." }, { status: 400 });
  }
  try {
    const team = await saveTeam(
      {
        id,
        name: text(body.name) || id,
        headline: text(body.headline),
        prompt: text(body.prompt),
        primaryColor: text(body.primaryColor),
        secondaryColor: text(body.secondaryColor),
        stadiumImage: text(body.stadiumImage),
        jumbotronImage: text(body.jumbotronImage),
        logoImage: text(body.logoImage),
        recordLabel: text(body.recordLabel),
        sponsorName: text(body.sponsorName),
        sponsorMark: text(body.sponsorMark),
        confirmation: text(body.confirmation),
        shareText: text(body.shareText),
        timing: fanChantTimingFrom({
          countdownSeconds: body.countdownSeconds,
          recordSeconds: body.recordSeconds,
        }),
      },
      password ? hashFanChantPassword(password) : null
    );
    return NextResponse.json({ team: teamForAdmin(team) });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not save that team.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
