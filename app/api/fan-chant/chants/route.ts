import { NextResponse } from "next/server";
import { demoUnlocked } from "@/lib/fan-chant/access";
import { MAX_FORM_VIDEO_BYTES, submissionFrom } from "@/lib/fan-chant/logic";
import { addChant, listPublicChants, readShareText, readTiming } from "@/lib/fan-chant/store";

export const dynamic = "force-dynamic";

function deviceIdFrom(value: unknown): string {
  const text = typeof value === "string" ? value.trim() : "";
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(text)) return "";
  return text;
}

export async function GET(request: Request) {
  if (!(await demoUnlocked())) {
    return NextResponse.json({ error: "Password required." }, { status: 401 });
  }
  const deviceId = deviceIdFrom(new URL(request.url).searchParams.get("deviceId"));
  const chants = await listPublicChants(deviceId);
  const timing = await readTiming();
  const shareText = await readShareText();
  return NextResponse.json({ chants, timing, shareText }, { headers: { "Cache-Control": "no-store" } });
}

/** Form fallback when storage cannot take the file directly. A direct upload uses prepare and complete. */
export async function POST(request: Request) {
  if (!(await demoUnlocked())) {
    return NextResponse.json({ error: "Password required." }, { status: 401 });
  }
  const form = await request.formData();
  const file = form.get("video");
  if (!(file instanceof File)) return NextResponse.json({ error: "A video is required." }, { status: 400 });
  if (file.size <= 0 || file.size > MAX_FORM_VIDEO_BYTES) {
    return NextResponse.json({ error: "That video is too big to send this way. Try a shorter chant." }, { status: 400 });
  }
  const submission = submissionFrom({
    deviceId: form.get("deviceId"),
    label: form.get("label"),
    fanName: form.get("fanName"),
    email: form.get("email"),
    mimeType: file.type || String(form.get("mimeType") ?? ""),
    name: file.name,
    consent: form.get("consent"),
    marketingConsent: form.get("marketing"),
    submissionId: form.get("submissionId"),
  });
  if (!submission.ok) return NextResponse.json({ error: submission.error }, { status: 400 });
  try {
    const chant = await addChant({ ...submission.value, bytes: Buffer.from(await file.arrayBuffer()) });
    return NextResponse.json({ received: true, id: chant.id, visibility: chant.visibility });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not keep that video.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
