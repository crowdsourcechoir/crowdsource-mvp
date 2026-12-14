import { NextResponse } from "next/server";
import { requireSupabaseAdmin } from "@/lib/sales/db/client";
import { keepSpeakerContact, scanSpeakerContacts } from "@/lib/sales/contacts/speaker-scan";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Finds contacts that are event speakers rather than people worth a pitch.
 * GET   — report only. Lists speaker_only and needs-review rows, writes nothing.
 * POST  { apply: true } — flags speaker_only rows (importMetadata.contactClass = "speaker") so the
 *       queue and sending skip them. Nothing is deleted.
 * POST  { keep: ["<contactId>", …] } — marks contacts as worth contacting and clears any flag.
 * Bearer CRON_SECRET required.
 */
export async function GET(request: Request) {
  return handle(request, {});
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { apply?: boolean; keep?: unknown };
  return handle(request, body);
}

async function handle(request: Request, body: { apply?: boolean; keep?: unknown }) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return NextResponse.json({ error: "CRON_SECRET is not configured." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    requireSupabaseAdmin();
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database not configured." },
      { status: 503 }
    );
  }

  try {
    const keep = Array.isArray(body.keep) ? body.keep.filter((id): id is string => typeof id === "string") : [];
    for (const id of keep) await keepSpeakerContact(id);
    const result = await scanSpeakerContacts({ apply: Boolean(body.apply) });
    return NextResponse.json({
      ok: true,
      mode: body.apply ? "apply" : "report",
      kept: keep.length,
      ...result,
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Server error" }, { status: 500 });
  }
}
