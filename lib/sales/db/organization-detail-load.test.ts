import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "../../..");

function src(path: string): string {
  return readFileSync(join(root, path), "utf8");
}

/**
 * Opening a searched conference used to load every research blob and every agent-run
 * payload, then print the raw Supabase "TypeError: fetch failed" on a blank page.
 */
function main() {
  const route = src("app/api/sales/organizations/[orgId]/route.ts");
  assert.match(route, /listDisplayFindingsForOrganization/, "org detail should load slim findings");
  assert.match(route, /listAgentRunSummariesForPipelineRuns/, "org detail should load slim stage rows");
  assert.doesNotMatch(route, /getSource\(/, "org detail must not fetch each source excerpt");
  assert.doesNotMatch(route, /listAgentRuns\(/, "org detail must not fetch full agent-run payloads");
  assert.match(route, /publicErrorMessage/, "org detail must not return a raw fetch error");

  const research = src("lib/sales/db/research.ts");
  assert.match(research, /DISPLAY_FINDING_COLUMNS/);
  assert.doesNotMatch(
    research.slice(research.indexOf("const DISPLAY_FINDING_COLUMNS")),
    /claim_value/,
    "display findings must not select claim_value blobs"
  );

  const pipeline = src("lib/sales/db/pipeline.ts");
  const summaryStart = pipeline.indexOf("export async function listAgentRunSummariesForPipelineRuns");
  assert.ok(summaryStart >= 0);
  const summary = pipeline.slice(summaryStart, pipeline.indexOf("export async function", summaryStart + 1));
  assert.match(summary, /AGENT_SUMMARY_COLUMNS/);
  assert.doesNotMatch(summary, /select\("\*"\)/, "stage summary must not select agent input/output");

  const search = src("components/sales/SalesSearchBox.tsx");
  assert.match(search, /queue\?scope=all&item=/, "a queued search hit should open the queue card");

  const queueRoute = src("app/api/sales/queue/route.ts");
  assert.match(queueRoute, /getQueueSidebarItem/, "a deep-linked queue item must be loaded even when the list omits it");

  console.log("organization-detail-load tests passed");
}

main();
