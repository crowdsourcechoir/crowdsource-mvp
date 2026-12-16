import type { Metadata } from "next";
import { demoUnlocked } from "@/lib/fan-chant/access";
import { FAN_CHANT_TEAM_ID } from "@/lib/fan-chant/logic";
import { chantGate } from "@/lib/fan-chant/store";
import { resolveGarden } from "@/lib/fan-chant/teams";
import ChantMissing from "./ChantMissing";
import FanChantDemo from "./FanChantDemo";
import PasswordGate from "./PasswordGate";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Fan Chant demo",
  robots: { index: false, follow: false },
};

function one(value: string | string[] | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

export default async function FanChantPlayPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const focus = one(searchParams.v);
  const opened = await resolveGarden(FAN_CHANT_TEAM_ID, one(searchParams.c));
  let screen = <PasswordGate />;
  if (await demoUnlocked()) {
    screen = (
      <FanChantDemo initialGarden={opened?.garden} initialTiming={opened?.timing} initialShare={opened?.shareText} />
    );
  }
  else if (focus) {
    const gate = await chantGate(focus);
    screen = gate?.public && gate.teamId === FAN_CHANT_TEAM_ID ? <FanChantDemo watchId={focus} /> : <ChantMissing />;
  }
  return screen;
}
