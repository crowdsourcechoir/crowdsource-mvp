import { requireSupabaseAdmin } from "./client";
import type { RelationshipStage } from "../types";

const STAGES: RelationshipStage[] = ["awareness", "interest", "purchase", "lost", "parked"];

/**
 * Funnel badge counts for the queue page.
 * Five indexed `count` queries instead of loading every staged opportunity,
 * its metadata, and today's reply tasks — that scan is what made opening the
 * queue wait on the dashboard.
 */
export async function countRelationshipStages(): Promise<Record<RelationshipStage, number>> {
  const db = requireSupabaseAdmin();
  const results = await Promise.all(
    STAGES.map((stage) =>
      db.from("opportunities").select("id", { count: "exact", head: true }).eq("relationship_stage", stage)
    )
  );
  const counts: Record<RelationshipStage, number> = {
    awareness: 0,
    interest: 0,
    purchase: 0,
    lost: 0,
    parked: 0,
  };
  STAGES.forEach((stage, index) => {
    const result = results[index];
    if (result.error) throw new Error(result.error.message);
    counts[stage] = result.count ?? 0;
  });
  return counts;
}
