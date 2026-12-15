import { NextResponse } from "next/server";
import { gardenLocked, gardenOpen } from "@/lib/fan-chant/access";
import { ensureFanDevice } from "@/lib/fan-chant/device";
import { MAX_VIDEO_BYTES, submissionFrom } from "@/lib/fan-chant/logic";
import { requestIp } from "@/lib/fan-chant/pace";
import { claimSubmit, prepareSubmission } from "@/lib/fan-chant/store";
import { resolveGarden, submissionAllowed } from "@/lib/fan-chant/teams";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const submission = submissionFrom(body);
  if (!submission.ok) return NextResponse.json({ error: submission.error }, { status: 400 });
  if (!(await gardenOpen(submission.value.teamId))) return gardenLocked();
  const resolved = await resolveGarden(submission.value.teamId, submission.value.campaignId);
  if (!resolved) return NextResponse.json({ error: "That garden does not exist." }, { status: 404 });
  if (!submissionAllowed(resolved.campaign)) {
    return NextResponse.json({ error: "This challenge has closed. The garden is still playing." }, { status: 403 });
  }
  if (!(await claimSubmit(await ensureFanDevice(), requestIp(request), submission.value.submissionId))) {
    return NextResponse.json({ error: "Wait a moment before the next chant." }, { status: 429 });
  }
  const size = Number(body.size) || 0;
  if (size <= 0 || size > MAX_VIDEO_BYTES) {
    return NextResponse.json({ error: "That video is empty or too big to keep." }, { status: 400 });
  }
  try {
    const prepared = await prepareSubmission({ ...submission.value, campaignId: resolved.campaign?.id ?? "" });
    return NextResponse.json({
      chantId: prepared.chantId,
      submissionId: prepared.submissionId,
      upload: prepared.upload,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not keep that video.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
