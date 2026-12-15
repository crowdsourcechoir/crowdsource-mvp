import { NextResponse } from "next/server";
import { teamSlug } from "@/lib/fan-chant/logic";
import { saveCampaign } from "@/lib/fan-chant/teams";
import { signedInOwner } from "@/lib/operators/current";

export const dynamic = "force-dynamic";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export async function POST(request: Request, context: { params: { id: string } }) {
  if (!(await signedInOwner())) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const recordSeconds = body.recordSeconds == null || body.recordSeconds === "" ? null : Number(body.recordSeconds);
  try {
    const campaign = await saveCampaign({
      teamId: teamSlug(context.params.id),
      name: text(body.name),
      slug: text(body.slug),
      prompt: text(body.prompt),
      challenge: text(body.challenge),
      recordSeconds: Number.isFinite(recordSeconds) ? recordSeconds : null,
      startsAt: text(body.startsAt),
      endsAt: text(body.endsAt),
      active: body.active !== false,
    });
    return NextResponse.json({ campaign });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not save that campaign.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
