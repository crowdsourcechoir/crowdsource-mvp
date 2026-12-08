import { NextResponse } from "next/server";
import { readAutoSendState } from "@/lib/sales/autosend/store";
import { buildAutoSendQueueView } from "@/lib/sales/autosend/view";
import {
  getSeattleSportsCareerExpoSeedStatus,
  seedSeattleSportsCareerExpo,
  type SeedSeattleSportsCareerExpoResult,
} from "@/lib/sales/seed/seed-seattle-sports-career-expo";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

/**
 * GET ?status=1 — ensures the idempotent Seattle Sports & Entertainment Career Expo seed
 * has run once, and returns safe summary counts + lineup metadata (no email addresses or bodies).
 *
 * GET / POST with Bearer CRON_SECRET — runs seedSeattleSportsCareerExpo({ force }).
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get("status") === "1") {
    try {
      let status = await getSeattleSportsCareerExpoSeedStatus();
      let seedRun: Omit<SeedSeattleSportsCareerExpoResult, "queuedPeople"> | null = null;
      if (!status.done) {
        const ran = await seedSeattleSportsCareerExpo();
        seedRun = {
          tag: ran.tag,
          targetSendDay: ran.targetSendDay,
          orgsAttempted: ran.orgsAttempted,
          orgsMatchedExisting: ran.orgsMatchedExisting,
          orgsCreated: ran.orgsCreated,
          contactsAttempted: ran.contactsAttempted,
          contactsCreated: ran.contactsCreated,
          contactsUpdated: ran.contactsUpdated,
          contactsQueuedForTomorrow: ran.contactsQueuedForTomorrow,
          contactsSkippedAlreadyContacted: ran.contactsSkippedAlreadyContacted,
          linedUpOnTargetDay: ran.linedUpOnTargetDay,
          errors: ran.errors,
        };
        status = await getSeattleSportsCareerExpoSeedStatus();
      }

      const autoState = await readAutoSendState();
      const view = await buildAutoSendQueueView(autoState.state, autoState.error);
      const queuedTomorrow = view.groups
        .filter((g) => g.key !== "drafts" && g.key !== "sent" && g.key !== "today")
        .flatMap((g) =>
          g.slots.map((s) => ({
            groupLabel: g.label,
            day: s.day,
            operatorPriority: Boolean(s.operatorPriority),
            operatorQueueOrder: s.operatorQueueOrder ?? null,
            contactName: s.contactName,
            organizationName: s.organizationName,
            lane: s.lane,
            score: Math.round(s.score),
            suggestedFee: s.suggestedFee ?? null,
            status: s.status,
          }))
        );

      return NextResponse.json({
        ...status,
        seedRun,
        today: view.today,
        totalLinedUp: view.totalLinedUp,
        queuedTomorrow,
      });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Server error" },
        { status: 500 }
      );
    }
  }

  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json({ error: "CRON_SECRET is not configured." }, { status: 503 });
  }
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const force = url.searchParams.get("force") === "1";
    const result = await seedSeattleSportsCareerExpo({ force });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  return GET(request);
}
