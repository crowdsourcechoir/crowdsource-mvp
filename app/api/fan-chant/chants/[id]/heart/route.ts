import { NextResponse } from "next/server";
import { demoUnlocked } from "@/lib/fan-chant/access";
import { heartChant } from "@/lib/fan-chant/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: { id: string } }) {
  if (!(await demoUnlocked())) {
    return NextResponse.json({ error: "Password required." }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as { deviceId?: unknown };
  const deviceId = typeof body.deviceId === "string" ? body.deviceId.trim() : "";
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(deviceId)) {
    return NextResponse.json({ error: "This phone needs an id." }, { status: 400 });
  }
  const chant = await heartChant(context.params.id, deviceId);
  if (!chant) return NextResponse.json({ error: "That chant is gone." }, { status: 404 });
  return NextResponse.json({ chant });
}
