import { NextResponse } from "next/server";
import { readCampaign, saveCampaign } from "@/lib/fan-chant/teams";
import { signedInOwner } from "@/lib/operators/current";

export const dynamic = "force-dynamic";

function text(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export async function PATCH(request: Request, context: { params: { id: string } }) {
  if (!(await signedInOwner())) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const current = await readCampaign(context.params.id);
  if (!current) return NextResponse.json({ error: "That campaign does not exist." }, { status: 404 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const recordSeconds =
    body.recordSeconds === "" || body.recordSeconds === null
      ? null
      : body.recordSeconds == null
        ? current.recordSeconds
        : Number(body.recordSeconds);
  try {
    const campaign = await saveCampaign({
      ...current,
      name: text(body.name) ?? current.name,
      slug: text(body.slug) ?? current.slug,
      prompt: text(body.prompt) ?? current.prompt,
      challenge: text(body.challenge) ?? current.challenge,
      recordSeconds: typeof recordSeconds === "number" && Number.isFinite(recordSeconds) ? recordSeconds : recordSeconds,
      startsAt: text(body.startsAt) ?? current.startsAt,
      endsAt: text(body.endsAt) ?? current.endsAt,
      active: typeof body.active === "boolean" ? body.active : current.active,
    });
    return NextResponse.json({ campaign });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not save that campaign.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
