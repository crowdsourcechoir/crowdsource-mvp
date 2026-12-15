import { NextResponse } from "next/server";
import { listReview } from "@/lib/fan-chant/store";
import { signedInOwner } from "@/lib/operators/current";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await signedInOwner())) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  const chants = await listReview();
  return NextResponse.json({ chants }, { headers: { "Cache-Control": "no-store" } });
}
