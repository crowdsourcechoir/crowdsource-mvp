import { NextResponse } from "next/server";
import { requireSupabaseAdmin } from "@/lib/sales/db/client";
import { publicErrorMessage } from "@/lib/sales/http-error";
import { recordLinkedinOutreach } from "@/lib/sales/linkedin/service";

export const dynamic = "force-dynamic";

/**
 * Record what Joel did by hand on LinkedIn. Nothing is sent from the app.
 * Body: { action: "sent" | "replied" | "reset", kind?: "connection_note" | "direct_message", queueItemId? }.
 */
export async function POST(request: Request, { params }: { params: Promise<{ contactId: string }> }) {
  try {
    requireSupabaseAdmin();
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Database not configured." }, { status: 503 });
  }

  try {
    const { contactId } = await params;
    const body = (await request.json().catch(() => ({}))) as {
      action?: unknown;
      kind?: unknown;
      queueItemId?: unknown;
    };
    const action = body.action;
    if (action !== "sent" && action !== "replied" && action !== "reset") {
      return NextResponse.json({ error: "action must be sent, replied, or reset." }, { status: 400 });
    }
    const kind = body.kind === "connection_note" || body.kind === "direct_message" ? body.kind : undefined;
    const result = await recordLinkedinOutreach({
      contactId,
      action,
      kind,
      queueItemId: typeof body.queueItemId === "string" ? body.queueItemId : null,
    });
    return NextResponse.json(result);
  } catch (err) {
    const message = publicErrorMessage(err, "Could not update LinkedIn status");
    return NextResponse.json({ error: message }, { status: /not found/i.test(message) ? 404 : 400 });
  }
}
