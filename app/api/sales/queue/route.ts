import { NextResponse } from "next/server";
import { loadSalesDashboardBuckets } from "@/lib/sales/db/dashboard";
import { getQueueSidebarItem, listQueueSidebarByFunnelStage, listQueueSidebarByScope } from "@/lib/sales/db/queue";
import { getGmailConnectionStatus } from "@/lib/sales/db/gmail";
import { publicErrorMessage } from "@/lib/sales/http-error";
import { surfaceAwaitingAnthemConferences } from "@/lib/sales/db/surface-anthem";
import { parseQueueFunnel } from "@/lib/sales/queue/funnel";
import { parseQueueScope } from "@/lib/sales/queue/scope";
import {
  getPnwSportsPartnerTeamsSeedStatus,
  seedPnwSportsPartnerTeams,
} from "@/lib/sales/seed/pnw-sports-teams";
import {
  getSeattleSportsCareerExpoSeedStatus,
  seedSeattleSportsCareerExpo,
} from "@/lib/sales/seed/seed-seattle-sports-career-expo";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const scope = parseQueueScope(searchParams.get("scope"));
    const funnel = parseQueueFunnel(searchParams.get("funnel"));
    if (scope === "to_send" && funnel === "all") {
      const pnwStatus = await getPnwSportsPartnerTeamsSeedStatus().catch(() => ({ done: true }));
      if (!pnwStatus.done) {
        await seedPnwSportsPartnerTeams().catch(() => null);
      }
      const expoStatus = await getSeattleSportsCareerExpoSeedStatus().catch(() => ({ done: true }));
      if (!expoStatus.done) {
        await seedSeattleSportsCareerExpo().catch(() => null);
      }
      await surfaceAwaitingAnthemConferences(25).catch(() => null);
    }
    const [buckets, gmail] = await Promise.all([
      loadSalesDashboardBuckets(),
      getGmailConnectionStatus(),
    ]);
    let items =
      funnel === "all"
        ? await listQueueSidebarByScope(scope)
        : funnel === "parked"
          ? (await listQueueSidebarByScope("all", { includeSnoozed: true })).filter(
              (item) => item.parked || item.relationshipStage === "parked"
            )
          : await listQueueSidebarByFunnelStage(funnel);
    const focusId = searchParams.get("item");
    if (focusId && !items.some((item) => item.queueItem.id === focusId)) {
      const focus = await getQueueSidebarItem(focusId).catch(() => null);
      if (focus) items = [focus, ...items];
    }
    return NextResponse.json(
      {
        items,
        gmail,
        scope,
        funnel,
        funnelByStage: buckets.funnelByStage,
        funnelCount: buckets.funnelCount,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json({ error: publicErrorMessage(err, "Failed to load queue") }, { status: 500 });
  }
}
