import { NextResponse } from "next/server";
import { ensureFanDevice } from "@/lib/fan-chant/device";
import { readWatch } from "@/lib/fan-chant/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: { id: string } }) {
  const team = new URL(request.url).searchParams.get("team") ?? "";
  const watch = await readWatch(context.params.id, await ensureFanDevice(), team);
  if (!watch) return NextResponse.json({ error: "This chant is not on the garden yet." }, { status: 404 });
  return NextResponse.json(watch, { headers: { "Cache-Control": "no-store" } });
}
