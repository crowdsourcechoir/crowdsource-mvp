import { NextResponse } from "next/server";
import { requireSupabaseAdmin } from "@/lib/sales/db/client";
import { publicErrorMessage } from "@/lib/sales/http-error";
import { findContactEmailViaLinkedin } from "@/lib/sales/linkedin/service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Hunter Email Finder from the contact's LinkedIn profile (falls back to name + org website).
 * 1 credit only when an email is found. Body: { queueItemId?, linkedinUrl? }.
 */
export async function POST(request: Request, { params }: { params: Promise<{ contactId: string }> }) {
  try {
    requireSupabaseAdmin();
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Database not configured." }, { status: 503 });
  }

  try {
    const { contactId } = await params;
    const body = (await request.json().catch(() => ({}))) as { queueItemId?: unknown; linkedinUrl?: unknown };
    const result = await findContactEmailViaLinkedin({
      contactId,
      queueItemId: typeof body.queueItemId === "string" ? body.queueItemId : null,
      linkedinUrl: typeof body.linkedinUrl === "string" ? body.linkedinUrl : null,
    });
    return NextResponse.json(result);
  } catch (err) {
    const message = publicErrorMessage(err, "Could not look up this LinkedIn profile");
    return NextResponse.json({ error: message }, { status: /not found/i.test(message) ? 404 : 400 });
  }
}
