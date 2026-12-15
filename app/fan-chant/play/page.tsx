import type { Metadata } from "next";
import { demoUnlocked } from "@/lib/fan-chant/access";
import { FAN_CHANT_TEAM_ID } from "@/lib/fan-chant/logic";
import { chantGate } from "@/lib/fan-chant/store";
import ChantMissing from "./ChantMissing";
import FanChantDemo from "./FanChantDemo";
import FanChantEntry from "./FanChantEntry";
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
  let screen = <PasswordGate />;
  if (await demoUnlocked()) screen = <FanChantDemo />;
  else if (focus) {
    const gate = await chantGate(focus);
    screen = gate?.public && gate.teamId === FAN_CHANT_TEAM_ID ? <FanChantDemo watchId={focus} /> : <ChantMissing />;
  }
  return (
    <FanChantEntry teamId={FAN_CHANT_TEAM_ID} name="Fan Chant">
      {screen}
    </FanChantEntry>
  );
}
