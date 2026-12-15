import { NextResponse } from "next/server";
import { demoUnlocked } from "@/lib/fan-chant/access";
import { completeSubmission } from "@/lib/fan-chant/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!(await demoUnlocked())) {
    return NextResponse.json({ error: "Password required." }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as { id?: unknown };
  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(id)) {
    return NextResponse.json({ error: "That send could not be matched. Try again." }, { status: 400 });
  }
  try {
    const chant = await completeSubmission(id);
    if (!chant) return NextResponse.json({ error: "That chant is gone." }, { status: 404 });
    return NextResponse.json({
      received: true,
      id: chant.id,
      visibility: chant.visibility,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not keep that video.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
