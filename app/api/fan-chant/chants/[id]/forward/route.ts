import { NextResponse } from "next/server";
import { demoUnlocked } from "@/lib/fan-chant/access";
import { ensureFanDevice } from "@/lib/fan-chant/device";
import { chantGate, claimForward, forwardChant } from "@/lib/fan-chant/store";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, context: { params: { id: string } }) {
  const gate = await chantGate(context.params.id);
  if (!gate) return NextResponse.json({ error: "That chant is gone." }, { status: 404 });
  if (!gate.public && !(await demoUnlocked(gate.teamId))) {
    return NextResponse.json({ error: "Password required." }, { status: 401 });
  }
  if (!(await claimForward(await ensureFanDevice()))) {
    return NextResponse.json({ error: "Give it a second." }, { status: 429 });
  }
  const chant = await forwardChant(context.params.id);
  if (!chant) return NextResponse.json({ error: "That chant is gone." }, { status: 404 });
  return NextResponse.json({ chant });
}
