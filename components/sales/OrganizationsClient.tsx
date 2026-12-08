"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { Organization, OrganizationType } from "@/lib/sales/types";
import { apiErrorFromBody, publicErrorMessage, readApiJson } from "@/lib/sales/http-error";

export default function OrganizationsClient() {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [types, setTypes] = useState<OrganizationType[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sscOnly, setSscOnly] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [runResult, setRunResult] = useState<Record<string, string>>({});

  const load = useCallback(async (q?: string, ssc = false) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.set("search", q);
      if (ssc) params.set("ssc", "1");
      const qs = params.toString();
      const res = await fetch(`/api/sales/organizations${qs ? `?${qs}` : ""}`, { cache: "no-store" });
      const data = await readApiJson(res);
      if (!res.ok) throw new Error(apiErrorFromBody(data, "Failed to load organizations"));
      const body = data as { organizations?: Organization[]; organizationTypes?: OrganizationType[] };
      setOrganizations(body.organizations ?? []);
      setTypes(body.organizationTypes ?? []);
      setError(null);
    } catch (err) {
      setError(publicErrorMessage(err, "Failed to load organizations"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const typeLabel = (id: string | null) => types.find((t) => t.id === id)?.label ?? "Unclassified";

  async function runPipeline(orgId: string) {
    setRunningId(orgId);
    setRunResult((prev) => ({ ...prev, [orgId]: "Running…" }));
    try {
      const res = await fetch("/api/sales/pipeline/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId: orgId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Pipeline run failed");
      const message =
        data.summary.status === "skipped_existing_client"
          ? "Skipped — marked as an existing client."
          : `Status: ${data.summary.status} (${data.summary.opportunityIds.length} opportunities)`;
      setRunResult((prev) => ({ ...prev, [orgId]: message }));
    } catch (err) {
      setRunResult((prev) => ({ ...prev, [orgId]: err instanceof Error ? err.message : "Failed" }));
    } finally {
      setRunningId(null);
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && load(search, sscOnly)}
          placeholder="Search organizations…"
          className="w-64 rounded-md border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white placeholder:text-gray-500"
        />
        <button onClick={() => load(search, sscOnly)} className="rounded-md border border-gray-700 px-3 py-2 text-sm text-gray-300 hover:bg-gray-800">
          Search
        </button>
        <button
          onClick={() => {
            const next = !sscOnly;
            setSscOnly(next);
            load(search, next);
          }}
          className={`rounded-md border px-3 py-2 text-sm ${sscOnly ? "border-white text-white" : "border-gray-700 text-gray-300 hover:bg-gray-800"}`}
        >
          Seattle Sports partners
        </button>
      </div>

      {error && <p className="mb-4 text-red-400">{error}</p>}
      {loading ? (
        <p className="text-gray-400">Loading…</p>
      ) : organizations.length === 0 ? (
        <p className="text-gray-400">
          {sscOnly
            ? "No Seattle Sports partners loaded yet."
            : "No organizations yet. Add one above, or run the import scripts — see docs/sales-platform/data-import.md."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-800">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-gray-800 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3">Organization</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Pipeline</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {organizations.map((org) => (
                <tr key={org.id} className="border-b border-gray-800 text-gray-200">
                  <td className="px-4 py-3">
                    <Link href={`/admin/sales/organizations/${org.id}`} className="font-medium hover:underline">
                      {org.name}
                    </Link>
                    {org.isExistingClient && (
                      <span className="ml-2 rounded-full border border-emerald-700 px-1.5 py-0.5 text-[10px] font-medium text-emerald-400">
                        Existing client
                      </span>
                    )}
                    {org.importMetadata?.sscPartner === true && (
                      <span className="ml-2 rounded-full border border-gray-600 px-1.5 py-0.5 text-[10px] font-medium text-gray-300">
                        SSC partner
                      </span>
                    )}
                    {Array.isArray(org.importMetadata?.tags) &&
                      org.importMetadata.tags
                        .filter((tag): tag is string => typeof tag === "string" && tag.trim().length > 0)
                        .map((tag) => (
                          <span
                            key={tag}
                            className="ml-2 inline-block rounded-full border border-[var(--csc-accent)]/40 px-2 py-0.5 text-[10px] font-medium text-[var(--csc-accent)]"
                          >
                            {tag}
                          </span>
                        ))}
                    {org.websiteUrl && <div className="text-xs text-gray-500">{org.domain}</div>}
                  </td>
                  <td className="px-4 py-3 text-gray-400">{typeLabel(org.organizationTypeId)}</td>
                  <td className="px-4 py-3 text-gray-400">{org.source}</td>
                  <td className="px-4 py-3 text-xs text-gray-500">{runResult[org.id] ?? ""}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => runPipeline(org.id)}
                      disabled={runningId === org.id}
                      className="rounded-md bg-gray-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-gray-700 disabled:opacity-50"
                    >
                      {runningId === org.id ? "Running…" : "Run pipeline"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
