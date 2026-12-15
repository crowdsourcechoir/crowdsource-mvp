import { NextResponse } from "next/server";
import { demoUnlocked } from "@/lib/fan-chant/access";
import { MAX_VIDEO_BYTES, submissionFrom } from "@/lib/fan-chant/logic";
import { prepareSubmission } from "@/lib/fan-chant/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!(await demoUnlocked())) {
    return NextResponse.json({ error: "Password required." }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const size = Number(body.size) || 0;
  if (size <= 0 || size > MAX_VIDEO_BYTES) {
    return NextResponse.json({ error: "That video is empty or too big to keep." }, { status: 400 });
  }
  const submission = submissionFrom(body);
  if (!submission.ok) return NextResponse.json({ error: submission.error }, { status: 400 });
  try {
    const prepared = await prepareSubmission(submission.value);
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
