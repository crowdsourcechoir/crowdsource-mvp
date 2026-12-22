import { NextResponse } from "next/server";
import { withMarketingAuth } from "@/lib/marketing/auth";
import { loadCampaignResults } from "@/lib/marketing/send/results";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  return withMarketingAuth(async () => {
    const { id } = await ctx.params;
    const results = await loadCampaignResults(id);
    if (!results) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(results);
  });
}
