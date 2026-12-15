import type { Metadata } from "next";
import { demoUnlocked } from "@/lib/fan-chant/access";
import { FAN_CHANT_TEAM_ID } from "@/lib/fan-chant/logic";
import { chantGate } from "@/lib/fan-chant/store";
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
  if (await demoUnlocked()) return <FanChantDemo />;
  if (!focus) return <PasswordGate />;
  const gate = await chantGate(focus);
  if (gate?.public && gate.teamId === FAN_CHANT_TEAM_ID) return <FanChantDemo watchId={focus} />;
  return <ChantMissing />;
}
