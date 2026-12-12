import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Opening the queue must not wait on the sales dashboard scan or on seed/backfill writes.
 */
function main() {
  const src = readFileSync(join(import.meta.dirname, "route.ts"), "utf8");
  assert.doesNotMatch(src, /loadSalesDashboardBuckets/, "queue GET must not load the full dashboard");
  assert.match(src, /countRelationshipStages/, "queue GET should count funnel stages");
  assert.match(src, /waitUntil/, "seed and conference backfill should run after the response");
  assert.match(src, /Promise\.all\(/, "funnel counts, gmail, and the list should load together");
  console.log("queue route cost tests passed");
}

main();
