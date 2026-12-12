import { NextResponse } from "next/server";
import { demoUnlocked } from "@/lib/fan-chant/access";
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

export async function POST(request: Request) {
  if (!(await demoUnlocked())) {
    return NextResponse.json({ error: "Password required." }, { status: 401 });
  }
  const form = await request.formData();
  const file = form.get("video");
  const deviceId = deviceIdFrom(form.get("deviceId"));
  const label = form.get("label");
  const consent = form.get("consent") === "yes";
  if (!deviceId) return NextResponse.json({ error: "This phone needs an id." }, { status: 400 });
  if (!(file instanceof File)) return NextResponse.json({ error: "A video is required." }, { status: 400 });
  try {
    const chant = await addChant({
      deviceId,
      label: typeof label === "string" ? label : "",
      mimeType: file.type || "video/webm",
      bytes: Buffer.from(await file.arrayBuffer()),
      consent,
    });
    return NextResponse.json({ chant });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not keep that video.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
