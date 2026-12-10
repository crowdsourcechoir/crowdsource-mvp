import { NextResponse } from "next/server";
import { demoUnlocked } from "@/lib/fan-chant/access";
import { forwardChant } from "@/lib/fan-chant/store";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, context: { params: { id: string } }) {
  if (!(await demoUnlocked())) {
    return NextResponse.json({ error: "Password required." }, { status: 401 });
  }
  const chant = await forwardChant(context.params.id);
  if (!chant) return NextResponse.json({ error: "That chant is gone." }, { status: 404 });
  return NextResponse.json({ chant });
}
