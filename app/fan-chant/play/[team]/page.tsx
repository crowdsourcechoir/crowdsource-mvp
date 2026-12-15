import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { demoUnlocked } from "@/lib/fan-chant/access";
import { FAN_CHANT_TEAM_ID, teamSlug } from "@/lib/fan-chant/logic";
import { readTeam } from "@/lib/fan-chant/teams";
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
  if (!(await demoUnlocked(slug))) return <PasswordGate team={slug} name={team.name} />;
  return <FanChantDemo teamId={slug} />;
}
