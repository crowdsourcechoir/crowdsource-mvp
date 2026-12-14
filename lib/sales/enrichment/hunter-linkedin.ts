import type { Contact } from "@/lib/sales/types";
import { normalizeLinkedinProfileUrl } from "@/lib/sales/linkedin/url";

const HUNTER_FINDER_URL = "https://api.hunter.io/v2/email-finder";
const FETCH_TIMEOUT_MS = 20000;

export type HunterLinkedinFindInput = {
  linkedinUrl: string;
  /** Optional fallbacks: Hunter searches by name + domain when the profile is not in its index. */
  firstName?: string | null;
  lastName?: string | null;
  domain?: string | null;
};

export type HunterLinkedinFindResult = {
  status: "found" | "not_found" | "error";
  email: string | null;
  score: number | null;
  verification: "valid" | "accept_all" | "unknown" | null;
  provenance: string | null;
  person: {
    firstName: string | null;
    lastName: string | null;
    position: string | null;
    company: string | null;
    domain: string | null;
  } | null;
  error: string | null;
};

type FinderBody = {
  data?: {
    email?: string | null;
    score?: number | null;
    first_name?: string | null;
    last_name?: string | null;
    position?: string | null;
    company?: string | null;
    domain?: string | null;
    provenance?: string | null;
    verification?: { status?: string | null } | null;
  } | null;
  errors?: Array<{ id?: string; code?: number; details?: string }>;
};

const str = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value.trim() : null;

/** Pure parser for a Hunter Email Finder response, kept separate so it can be unit tested. */
export function parseHunterLinkedinResponse(httpStatus: number, body: FinderBody | null): HunterLinkedinFindResult {
  const miss = (status: HunterLinkedinFindResult["status"], error: string | null): HunterLinkedinFindResult => ({
    status,
    email: null,
    score: null,
    verification: null,
    provenance: null,
    person: null,
    error,
  });

  const detail = body?.errors?.[0]?.details ?? null;
  if (httpStatus === 401 || httpStatus === 403) return miss("error", "Hunter rejected the API key.");
  if (httpStatus === 429 || httpStatus === 402) {
    return miss("error", detail ?? "Hunter credits or rate limit reached.");
  }
  if (httpStatus >= 500) return miss("error", `Hunter HTTP ${httpStatus}`);
  if (httpStatus >= 400) {
    if (detail && /not exist in our database|no email|not found/i.test(detail)) {
      return miss("not_found", "Hunter does not have this LinkedIn profile indexed.");
    }
    return miss("error", detail ?? `Hunter HTTP ${httpStatus}`);
  }

  const data = body?.data;
  const email = str(data?.email);
  const person = data
    ? {
        firstName: str(data.first_name),
        lastName: str(data.last_name),
        position: str(data.position),
        company: str(data.company),
        domain: str(data.domain),
      }
    : null;
  if (!email) {
    return { ...miss("not_found", "Hunter did not find an email for this profile."), person };
  }
  const rawVerification = str(data?.verification?.status);
  const verification =
    rawVerification === "valid" || rawVerification === "accept_all" || rawVerification === "unknown"
      ? rawVerification
      : null;
  return {
    status: "found",
    email,
    score: typeof data?.score === "number" ? data.score : null,
    verification,
    provenance: str(data?.provenance),
    person,
    error: null,
  };
}

/**
 * Hunter Email Finder by LinkedIn handle. 1 credit only when an email is found, misses are free.
 * The finder already verifies what it returns, so callers should not pay for a second Verifier run.
 */
export async function findEmailByLinkedin(input: HunterLinkedinFindInput): Promise<HunterLinkedinFindResult> {
  const apiKey = process.env.HUNTER_API_KEY?.trim();
  if (!apiKey) {
    return {
      status: "error",
      email: null,
      score: null,
      verification: null,
      provenance: null,
      person: null,
      error: "HUNTER_API_KEY is missing.",
    };
  }
  const profile = normalizeLinkedinProfileUrl(input.linkedinUrl);
  if (!profile) {
    return {
      status: "error",
      email: null,
      score: null,
      verification: null,
      provenance: null,
      person: null,
      error: "Paste a LinkedIn profile link (linkedin.com/in/...).",
    };
  }

  const url = new URL(HUNTER_FINDER_URL);
  url.searchParams.set("linkedin_handle", profile);
  if (input.domain) url.searchParams.set("domain", input.domain);
  if (input.firstName && input.lastName) {
    url.searchParams.set("first_name", input.firstName);
    url.searchParams.set("last_name", input.lastName);
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { Accept: "application/json", "X-API-KEY": apiKey },
      cache: "no-store",
    });
    clearTimeout(timeout);
    const body = (await res.json().catch(() => null)) as FinderBody | null;
    return parseHunterLinkedinResponse(res.status, body);
  } catch (err) {
    return {
      status: "error",
      email: null,
      score: null,
      verification: null,
      provenance: null,
      person: null,
      error: err instanceof Error ? err.message : "Hunter request failed",
    };
  }
}

/** accept_all is a catch-all domain: sendable but flagged, same as everywhere else in the app. */
export function contactStatusFromFinderVerification(
  verification: HunterLinkedinFindResult["verification"]
): Contact["emailVerificationStatus"] {
  if (verification === "valid") return "verified_deliverable";
  if (verification === "accept_all") return "risky";
  return "valid_format";
}
