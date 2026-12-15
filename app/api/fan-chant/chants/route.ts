import { NextResponse } from "next/server";
import { gardenLocked, gardenOpen } from "@/lib/fan-chant/access";
import { ensureFanDevice } from "@/lib/fan-chant/device";
import { FAN_CHANT_TEAM_ID, MAX_FORM_VIDEO_BYTES, submissionFrom, teamSlug } from "@/lib/fan-chant/logic";
import { requestIp } from "@/lib/fan-chant/pace";
import { addChant, claimSubmit, listPublicChants } from "@/lib/fan-chant/store";
import { resolveGarden, submissionAllowed } from "@/lib/fan-chant/teams";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const team = teamSlug(url.searchParams.get("team")) || FAN_CHANT_TEAM_ID;
  if (!(await gardenOpen(team))) return gardenLocked();
  const resolved = await resolveGarden(team, url.searchParams.get("c") ?? "");
  if (!resolved) return NextResponse.json({ error: "That garden does not exist." }, { status: 404 });
  const focus = url.searchParams.get("v") ?? "";
  const chants = await listPublicChants(await ensureFanDevice(), team, focus);
  return NextResponse.json(
    { chants, timing: resolved.timing, shareText: resolved.shareText, garden: resolved.garden },
    { headers: { "Cache-Control": "no-store" } }
  );
}

/** Form fallback when storage cannot take the file directly. A direct upload uses prepare and complete. */
export async function POST(request: Request) {
  const form = await request.formData();
  const submission = submissionFrom({
    deviceId: form.get("deviceId"),
    label: form.get("label"),
    fanName: form.get("fanName"),
    email: form.get("email"),
    mimeType: form.get("video") instanceof File ? (form.get("video") as File).type || String(form.get("mimeType") ?? "") : String(form.get("mimeType") ?? ""),
    name: form.get("video") instanceof File ? (form.get("video") as File).name : "",
    consent: form.get("consent"),
    marketingConsent: form.get("marketing"),
    submissionId: form.get("submissionId"),
    teamId: form.get("team"),
    campaignId: form.get("campaign"),
  });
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
  const file = form.get("video");
  if (!(file instanceof File)) return NextResponse.json({ error: "A video is required." }, { status: 400 });
  if (file.size <= 0 || file.size > MAX_FORM_VIDEO_BYTES) {
    return NextResponse.json({ error: "That video is too big to send this way. Try a shorter chant." }, { status: 400 });
  }
  try {
    const chant = await addChant({
      ...submission.value,
      campaignId: resolved.campaign?.id ?? "",
      bytes: Buffer.from(await file.arrayBuffer()),
    });
    return NextResponse.json({ received: true, id: chant.id, visibility: chant.visibility });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not keep that video.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
