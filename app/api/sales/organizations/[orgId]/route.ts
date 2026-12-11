import { NextResponse } from "next/server";
import { getOrganization, updateOrganization } from "@/lib/sales/db/organizations";
import { listContactsForOrganization } from "@/lib/sales/db/contacts";
import { listOpportunitiesForOrganization } from "@/lib/sales/db/opportunities";
import { listAgentRunSummariesForPipelineRuns, listPipelineRunsForOrganization } from "@/lib/sales/db/pipeline";
import { listDisplayFindingsForOrganization } from "@/lib/sales/db/research";
import type { AgentRun, PipelineRun, ResearchFinding } from "@/lib/sales/types";
import { deleteOrganizationFromQueue } from "@/lib/sales/organizations/delete-organization";
import { publicErrorMessage } from "@/lib/sales/http-error";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ orgId: string }> }) {
  try {
    const { orgId } = await params;
    const organization = await getOrganization(orgId);
    if (!organization) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const [contacts, opportunities] = await Promise.all([
      listContactsForOrganization(orgId),
      listOpportunitiesForOrganization(orgId),
    ]);

    let pipelineRunsWithStages: (PipelineRun & { agentRuns: AgentRun[] })[] = [];
    let findingsWithUrl: (ResearchFinding & { sourceUrl: string })[] = [];
    let historyError: string | null = null;
    try {
      const [pipelineRuns, findings] = await Promise.all([
        listPipelineRunsForOrganization(orgId),
        listDisplayFindingsForOrganization(orgId),
      ]);
      const summaries = await listAgentRunSummariesForPipelineRuns(pipelineRuns.map((run) => run.id));
      pipelineRunsWithStages = pipelineRuns.map((run) => ({
        ...run,
        agentRuns: summaries.get(run.id) ?? [],
      }));
      findingsWithUrl = findings;
    } catch (err) {
      console.error("organization history", orgId, err);
      historyError = publicErrorMessage(err, "Research history could not load");
    }

    return NextResponse.json(
      {
        organization,
        contacts,
        opportunities,
        pipelineRuns: pipelineRunsWithStages,
        findings: findingsWithUrl,
        historyError,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json({ error: publicErrorMessage(err, "Failed to load organization") }, { status: 500 });
  }
}

function optionalString(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

export async function PATCH(request: Request, { params }: { params: Promise<{ orgId: string }> }) {
  try {
    const { orgId } = await params;
    const existing = await getOrganization(orgId);
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const body = await request.json().catch(() => ({}));
    const patch: Parameters<typeof updateOrganization>[1] = {};

    const name = optionalString(body?.name);
    if (name !== undefined) {
      if (!name) return NextResponse.json({ error: "name cannot be empty" }, { status: 400 });
      patch.name = name;
    }

    const websiteUrl = optionalString(body?.websiteUrl);
    if (websiteUrl !== undefined) patch.websiteUrl = websiteUrl;

    const locationCity = optionalString(body?.locationCity);
    if (locationCity !== undefined) patch.locationCity = locationCity;

    const locationRegion = optionalString(body?.locationRegion);
    if (locationRegion !== undefined) patch.locationRegion = locationRegion;

    const locationCountry = optionalString(body?.locationCountry);
    if (locationCountry !== undefined) patch.locationCountry = locationCountry;

    if (typeof body?.isExistingClient === "boolean") {
      patch.isExistingClient = body.isExistingClient;
    }

    const operatorNotes = optionalString(body?.operatorNotes);
    const salesInitiative = optionalString(body?.salesInitiative);
    if (operatorNotes !== undefined || salesInitiative !== undefined) {
      patch.importMetadata = {
        ...(existing.importMetadata ?? {}),
        ...(operatorNotes !== undefined
          ? { operatorNotes: operatorNotes ?? null, operatorNotesUpdatedAt: new Date().toISOString() }
          : {}),
        ...(salesInitiative !== undefined ? { salesInitiative: salesInitiative ?? null } : {}),
      };
    }

    if (Object.keys(patch).length === 0) {
      return NextResponse.json(
        { error: "Provide at least one of: name, websiteUrl, locationCity, locationRegion, locationCountry, isExistingClient, operatorNotes, salesInitiative" },
        { status: 400 }
      );
    }

    const organization = await updateOrganization(orgId, patch);
    return NextResponse.json({ organization });
  } catch (err) {
    return NextResponse.json({ error: publicErrorMessage(err, "Could not update organization") }, { status: 500 });
  }
}

/** Soft-delete: hide from queue / prospecting. Keeps outreach history. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ orgId: string }> }) {
  try {
    const { orgId } = await params;
    const result = await deleteOrganizationFromQueue(orgId);
    return NextResponse.json(
      {
        ok: true,
        deleted: { id: result.organization.id, name: result.organization.name },
        alreadyHidden: result.alreadyHidden,
        queueItemsClosed: result.queueItemsClosed,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Delete failed";
    const status = /not found/i.test(message) ? 404 : 500;
    return NextResponse.json({ error: publicErrorMessage(err, "Delete failed") }, { status });
  }
}
