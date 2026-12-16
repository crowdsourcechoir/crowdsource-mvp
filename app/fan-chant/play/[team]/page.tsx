import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { demoUnlocked } from "@/lib/fan-chant/access";
import { FAN_CHANT_TEAM_ID, teamSlug } from "@/lib/fan-chant/logic";
import { chantGate } from "@/lib/fan-chant/store";
import { readTeam, resolveGarden } from "@/lib/fan-chant/teams";
import ChantMissing from "../ChantMissing";
import FanChantDemo from "../FanChantDemo";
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
  const campaign = typeof searchParams.c === "string" ? searchParams.c.trim() : "";
  const opened = await resolveGarden(slug, campaign);
  const gardenProps = {
    teamId: slug,
    initialGarden: opened?.garden,
    initialTiming: opened?.timing,
    initialShare: opened?.shareText,
  };
  let screen = <PasswordGate team={slug} name={team.name} />;
  if (await demoUnlocked(slug)) screen = <FanChantDemo {...gardenProps} />;
  else if (focus) {
    const gate = await chantGate(focus);
    screen = gate?.public && gate.teamId === slug ? <FanChantDemo {...gardenProps} watchId={focus} /> : <ChantMissing />;
  }
  return screen;
}
