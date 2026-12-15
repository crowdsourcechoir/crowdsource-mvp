import { NextResponse } from "next/server";
import { gardenReport } from "@/lib/fan-chant/report";
import { signedInOwner } from "@/lib/operators/current";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await signedInOwner())) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const teams = await gardenReport();
  return NextResponse.json({ teams }, { headers: { "Cache-Control": "no-store" } });
}
