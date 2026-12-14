import { NextResponse } from "next/server";
import { getQueueItem, reopenQueueItem, setQueueItemOutreachDraft } from "@/lib/sales/db/queue";
import { getOpportunity, updateOpportunityStatus } from "@/lib/sales/db/opportunities";
import { getOrganization } from "@/lib/sales/db/organizations";
import { getContact } from "@/lib/sales/db/contacts";
import { getDraft, listDraftsForOpportunity } from "@/lib/sales/db/outreach";
import { refreshStaleConferenceDraft } from "@/lib/sales/outreach/refresh-stale-default";
import { ensureContactDrafts } from "@/lib/sales/seed/enqueue-manual";
import { isGenericMailboxEmail, isSendableContact, looksLikePersonName } from "@/lib/sales/dedupe";
import { isOutboundEmailBlocked } from "@/lib/sales/outreach/send-blocklist";

export const dynamic = "force-dynamic";

/**
 * Switch the active queue draft to a specific org contact (creates a draft if missing).
 * Returns a slim payload so the queue UI can stay snappy.
 */
export async function POST(request: Request, { params }: { params: Promise<{ itemId: string }> }) {
  try {
    const { itemId } = await params;
    const body = await request.json();
    const contactId = typeof body?.contactId === "string" ? body.contactId : "";
    if (!contactId) return NextResponse.json({ error: "contactId is required" }, { status: 400 });

    let item = await getQueueItem(itemId);
    if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

    // Premature decide after one contact used to eject the org; reopen when Joel
    // continues to another person (same idea as find-more / add-manual).
    if (item.status !== "pending") {
      item = await reopenQueueItem(itemId);
      if (item.kind === "initial") {
        await updateOpportunityStatus(item.opportunityId, "ready_for_review");
      }
    }

    const opportunity = await getOpportunity(item.opportunityId);
    if (!opportunity) return NextResponse.json({ error: "Opportunity not found" }, { status: 404 });

    const [contact, existingDraftsRaw] = await Promise.all([
      getContact(contactId),
      listDraftsForOpportunity(opportunity.id),
    ]);
    const existingDrafts = existingDraftsRaw ?? [];
    if (!contact || contact.organizationId !== opportunity.organizationId) {
      return NextResponse.json({ error: "Contact not on this organization" }, { status: 400 });
    }
    if (!contact.email) {
      return NextResponse.json({ error: "Contact needs an email" }, { status: 400 });
    }
    if (contact.emailVerificationStatus === "invalid") {
      return NextResponse.json({ error: "That address failed verification — it will bounce." }, { status: 400 });
    }
    if (!isSendableContact(contact)) {
      if (!looksLikePersonName(contact.fullName) && !isGenericMailboxEmail(contact.email)) {
        return NextResponse.json({ error: "Contact needs a name and email" }, { status: 400 });
      }
      return NextResponse.json({ error: "Contact cannot be selected for outreach" }, { status: 409 });
    }
    if (isOutboundEmailBlocked(contact.email)) {
      return NextResponse.json(
        { error: `Hard block: ${contact.email} cannot be selected for outbound.`, blocked: true },
        { status: 403 }
      );
    }

    let draft =
      [...existingDrafts]
        .reverse()
        .find((d) => d.kind === "initial" && d.contactId === contactId) ?? null;

    if (!draft) {
      const organization = await getOrganization(opportunity.organizationId);
      if (!organization) return NextResponse.json({ error: "Organization not found" }, { status: 404 });
      const created = await ensureContactDrafts({
        organization,
        opportunityId: opportunity.id,
        pipelineRunId: null,
      });
      draft = (created?.drafts ?? []).find((d) => d.contactId === contactId) ?? created?.primaryDraft ?? null;
    }
    if (!draft) return NextResponse.json({ error: "Could not create draft for contact" }, { status: 500 });

    await refreshStaleConferenceDraft(draft.id).catch(() => null);
    draft = (await getDraft(draft.id)) ?? draft;

    await setQueueItemOutreachDraft(itemId, draft.id);
    return NextResponse.json({ draftId: draft.id, contactId, draft });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Server error" }, { status: 500 });
  }
}
