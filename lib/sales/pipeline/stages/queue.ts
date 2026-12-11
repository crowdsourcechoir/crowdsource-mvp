import { readProductExperience } from "../../business-model";
import { createOrUpdateQueueItem, getInitialQueueItemByOpportunity, retractPendingQueueItemForOpportunity } from "../../db/queue";
import { updateOpportunityImportMetadata, updateOpportunityStatus } from "../../db/opportunities";
import { readSalesInitiative } from "../../initiatives";
import { classifyQueueCategory } from "../../queue/category";
import { isAnthemConferenceWork } from "../../queue/priority";
import type { Organization, Opportunity } from "../../types";

export type QueueStageOutput = {
  queueItemId: string | null;
  duplicateWarning: boolean;
  skippedReason: string | null;
  retractedStalePendingItem?: boolean;
};

/**
 * Deterministic — assembles what already exists into one reviewable row. No AI call.
 *
 * `contactIsQueueReady` gates the actual queue entry (see run-pipeline.ts and
 * docs/sales-platform/ai-workflow.md §4/§10): when false, this deliberately does NOT create an
 * approval_queue_items row — the opportunity is marked `awaiting_contact` instead of
 * `ready_for_review`. Anthem conferences are the exception: they stay on the queue without
 * an email so that work happens in the list Joel actually uses.
 *
 * Also retracts a stale, never-decided (`pending`) queue row left over from before this org's
 * contact was re-evaluated as not-ready — except Anthem conferences, which are meant to stay.
 * A human's actual decision (approved/rejected/deferred/etc.) is never touched by this.
 */
export async function runQueueStage(
  org: Organization,
  opportunity: Opportunity,
  prospectScoreId: string | null,
  outreachDraftId: string | null,
  contactIsQueueReady: boolean
): Promise<{ output: QueueStageOutput }> {
  if (!contactIsQueueReady) {
    await updateOpportunityStatus(opportunity.id, "awaiting_contact");
    if (shouldKeepAnthemConference(org, opportunity)) {
      if (opportunity.importMetadata?.queueWithoutEmail !== true) {
        await updateOpportunityImportMetadata(opportunity.id, {
          ...(opportunity.importMetadata ?? {}),
          queueWithoutEmail: true,
        });
      }
      const existing = await getInitialQueueItemByOpportunity(opportunity.id);
      if (existing) {
        return {
          output: {
            queueItemId: existing.id,
            duplicateWarning: Boolean(org.duplicateOfOrganizationId),
            skippedReason: null,
          },
        };
      }
      const item = await createOrUpdateQueueItem({
        opportunityId: opportunity.id,
        outreachDraftId: null,
        prospectScoreId,
        duplicateWarning: Boolean(org.duplicateOfOrganizationId),
      });
      return {
        output: {
          queueItemId: item.id,
          duplicateWarning: Boolean(org.duplicateOfOrganizationId),
          skippedReason: null,
        },
      };
    }
    const retracted = await retractPendingQueueItemForOpportunity(opportunity.id);
    return {
      output: {
        queueItemId: null,
        duplicateWarning: false,
        skippedReason: "No contact with a verified email yet — not surfaced in the approval queue.",
        retractedStalePendingItem: retracted,
      },
    };
  }

  const duplicateWarning = Boolean(org.duplicateOfOrganizationId);

  const item = await createOrUpdateQueueItem({
    opportunityId: opportunity.id,
    outreachDraftId,
    prospectScoreId,
    duplicateWarning,
  });

  await updateOpportunityStatus(opportunity.id, "ready_for_review");

  return { output: { queueItemId: item.id, duplicateWarning, skippedReason: null } };
}

function shouldKeepAnthemConference(org: Organization, opportunity: Opportunity): boolean {
  if (opportunity.importMetadata?.queueWithoutEmail === true) return true;
  const salesInitiative = readSalesInitiative(org.importMetadata) ?? readSalesInitiative(opportunity.importMetadata);
  const opportunityTitle = [opportunity.title, opportunity.eventOrInitiativeName].filter(Boolean).join(" ");
  const category = classifyQueueCategory({
    organizationName: org.name,
    opportunityTitle,
    salesInitiative,
  });
  const productExperience = readProductExperience(opportunity.importMetadata) ?? readProductExperience(org.importMetadata);
  return isAnthemConferenceWork({
    organizationName: org.name,
    opportunityTitle,
    salesInitiative,
    category,
    productExperience,
  });
}
