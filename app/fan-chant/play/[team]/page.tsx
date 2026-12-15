import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { demoUnlocked } from "@/lib/fan-chant/access";
import { FAN_CHANT_TEAM_ID, teamSlug } from "@/lib/fan-chant/logic";
import { chantGate } from "@/lib/fan-chant/store";
import { readTeam } from "@/lib/fan-chant/teams";
import ChantMissing from "../ChantMissing";
import FanChantDemo from "../FanChantDemo";
import FanChantEntry from "../FanChantEntry";
import PasswordGate from "../PasswordGate";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Fan Chant",
  robots: { index: false, follow: false },
};

export default async function TeamGardenPage({
  params,
  searchParams,
}: {
  params: { team: string };
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const slug = teamSlug(params.team);
  if (!slug) notFound();
  if (slug === FAN_CHANT_TEAM_ID) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams)) {
      if (typeof value === "string") query.set(key, value);
    }
    const suffix = query.toString();
    redirect(suffix ? `/fan-chant/play?${suffix}` : "/fan-chant/play");
  }
  const team = await readTeam(slug);
  if (!team) notFound();
  const focus = typeof searchParams.v === "string" ? searchParams.v.trim() : "";
  let screen = <PasswordGate team={slug} name={team.name} />;
  if (await demoUnlocked(slug)) screen = <FanChantDemo teamId={slug} />;
  else if (focus) {
    const gate = await chantGate(focus);
    screen = gate?.public && gate.teamId === slug ? <FanChantDemo teamId={slug} watchId={focus} /> : <ChantMissing />;
  }
  return (
    <FanChantEntry teamId={slug} name={team.name}>
      {screen}
    </FanChantEntry>
  );
}
