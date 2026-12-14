import { NextResponse } from "next/server";
import { requireSupabaseAdmin } from "@/lib/sales/db/client";
import { publicErrorMessage } from "@/lib/sales/http-error";
import { findMoreContactsForQueueItem } from "@/lib/sales/seed/find-more-contacts";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Find the right people for this queue org via Hunter Domain Search.
 * Body: { query?, playbooks? }. Both optional: empty means the best fit for this org's initiative.
 */
export async function POST(request: Request, { params }: { params: Promise<{ itemId: string }> }) {
  try {
    requireSupabaseAdmin();
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Database not configured." }, { status: 503 });
  }

  try {
    const { itemId } = await params;
    const body = await request.json().catch(() => ({}));
    const result = await findMoreContactsForQueueItem({
      itemId,
      query: typeof body?.query === "string" ? body.query : "",
      playbooks: Array.isArray(body?.playbooks)
        ? body.playbooks.filter((key: unknown): key is string => typeof key === "string").slice(0, 8)
        : [],
      mode: "manual",
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: publicErrorMessage(err, "Could not find contacts") }, { status: 400 });
  }
}
