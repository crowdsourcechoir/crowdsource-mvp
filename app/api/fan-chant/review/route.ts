import { NextResponse } from "next/server";
import { teamSlug } from "@/lib/fan-chant/logic";
import { listReview } from "@/lib/fan-chant/store";
import { listTeams } from "@/lib/fan-chant/teams";
import { signedInOwner } from "@/lib/operators/current";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!(await signedInOwner())) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  const team = teamSlug(new URL(request.url).searchParams.get("team"));
  const [chants, teams] = await Promise.all([listReview(team || undefined), listTeams()]);
  return NextResponse.json(
    { chants, teams: teams.map((item) => ({ id: item.id, name: item.name })) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
