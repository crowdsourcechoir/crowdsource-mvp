import { measurementIdFrom } from "@/lib/analytics/model";
import { normalizeWebPitches, type WebPitchesState } from "@/lib/pitches/model";
import { EMPTY_CLIENT_SPACES, normalizeClientSpaces, type ClientSpacesState } from "@/lib/spaces/model";
import { EMPTY_SHOW_SLIDES, normalizeShowSlides, type ShowSlidesState } from "@/lib/show-slides/model";
import { supabaseAdmin } from "@/lib/supabase-server";

/**
 * Workspace settings store — operator-editable overrides for env defaults.
 *
 * Persisted as a single JSON object in Supabase Storage so Settings can write
 * app-wide config without a schema migration. Reads degrade to defaults when
 * storage is unavailable, so a missing bucket never breaks the pipeline.
 */

const BUCKET = process.env.SUPABASE_MEDIA_BUCKET || "agent-media";
const OBJECT_PATH = "workspace-settings/v1.json";
const CACHE_TTL_MS = 15_000;

export type DigestSettingsOverrides = {
  /** null = follow the built-in default (enabled) */
  enabled: boolean | null;
  minScore: number | null;
  targetCount: number | null;
  recipient: string | null;
};

/** Suggested package amounts (USD) for deal-form placeholders — null = built-in default. */
export type SalesOffersSettingsOverrides = {
  anthemExperienceAmount: number | null;
  partnershipMonthlyAmount: number | null;
  songGardenAmount: number | null;
};

export type WorkspaceSettings = {
  digest: DigestSettingsOverrides;
  /** Public SoBECA Song Garden copy override. Null uses the copy in code. */
  songGarden: unknown;
  /** Web pitch decks: SoBECA and Initial Meeting overrides, plus pitches created in Settings. */
  webPitches: WebPitchesState;
  /** Public client workspaces: /for/{organization} and the pages under each deal. */
  clientSpaces: ClientSpacesState;
  /** Lyric show slides. Gather is filled in when this list has no Gather show. */
  showSlides: ShowSlidesState;
  /** GA4 measurement id. Null means first-party analytics only. */
  gaMeasurementId: string | null;
  salesOffers: SalesOffersSettingsOverrides;
  /** Hours after a list send before non-openers are mailed again. Null leaves resends off. */
  marketingResendHours: number | null;
  updatedAt: string | null;
};

export const EMPTY_WORKSPACE_SETTINGS: WorkspaceSettings = {
  digest: { enabled: null, minScore: null, targetCount: null, recipient: null },
  songGarden: null,
  webPitches: { overrides: {}, custom: [] },
  clientSpaces: EMPTY_CLIENT_SPACES,
  showSlides: EMPTY_SHOW_SLIDES,
  gaMeasurementId: null,
  salesOffers: {
    anthemExperienceAmount: null,
    partnershipMonthlyAmount: null,
    songGardenAmount: null,
  },
  marketingResendHours: null,
  updatedAt: null,
};

export type WorkspaceSettingsRead = {
  settings: WorkspaceSettings;
  /** True when the values came from storage rather than in-code defaults. */
  persisted: boolean;
  error: string | null;
};

let cache: { value: WorkspaceSettingsRead; expiresAt: number } | null = null;

type StoredSettingsFetch =
  | { status: "found"; value: unknown }
  | { status: "missing" }
  | { status: "error"; error: string };

/**
 * Reads the settings object straight from the Storage API with a unique query string.
 * The SDK's download path is served from a cached object body, which let instances read
 * pre-save values for a minute or more after a change.
 */
async function fetchStoredSettings(): Promise<StoredSettingsFetch> {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!baseUrl || !serviceKey) return { status: "error", error: "Supabase is not configured." };

  const url = `${baseUrl.replace(/\/$/, "")}/storage/v1/object/${BUCKET}/${OBJECT_PATH}?ts=${Date.now()}`;
  const res = await fetch(url, {
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${serviceKey}`,
      apikey: serviceKey,
      "Cache-Control": "no-cache",
    },
  });

  // Nothing saved yet is the normal first-run state, not a failure.
  if (res.status === 404 || res.status === 400) return { status: "missing" };
  if (!res.ok) {
    const detail = (await res.text().catch(() => "")).slice(0, 200);
    return { status: "error", error: `Settings read failed (${res.status})${detail ? `: ${detail}` : ""}` };
  }

  const text = await res.text();
  if (!text.trim()) return { status: "missing" };
  return { status: "found", value: JSON.parse(text) };
}

function coerceNumber(raw: unknown, min: number, max: number): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return null;
  if (parsed < min || parsed > max) return null;
  return parsed;
}

function coerceEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? value : null;
}

export function normalizeWorkspaceSettings(raw: unknown): WorkspaceSettings {
  const source = (raw ?? {}) as Record<string, unknown>;
  const digest = (source.digest ?? {}) as Record<string, unknown>;
  const salesOffers = (source.salesOffers ?? {}) as Record<string, unknown>;
  return {
    digest: {
      enabled: typeof digest.enabled === "boolean" ? digest.enabled : null,
      minScore: coerceNumber(digest.minScore, 0, 100),
      targetCount: coerceNumber(digest.targetCount, 1, 100),
      recipient: coerceEmail(digest.recipient),
    },
    songGarden: source.songGarden === undefined ? null : source.songGarden,
    webPitches: normalizeWebPitches(source.webPitches),
    clientSpaces: normalizeClientSpaces(source.clientSpaces),
    showSlides: normalizeShowSlides(source.showSlides),
    gaMeasurementId: measurementIdFrom(source.gaMeasurementId),
    salesOffers: {
      anthemExperienceAmount: coerceNumber(salesOffers.anthemExperienceAmount, 0, 1_000_000),
      partnershipMonthlyAmount: coerceNumber(salesOffers.partnershipMonthlyAmount, 0, 1_000_000),
      songGardenAmount: coerceNumber(salesOffers.songGardenAmount, 0, 1_000_000),
    },
    marketingResendHours: source.marketingResendHours === 24 || source.marketingResendHours === 48 || source.marketingResendHours === 72
      ? source.marketingResendHours
      : null,
    updatedAt: typeof source.updatedAt === "string" ? source.updatedAt : null,
  };
}

export function invalidateWorkspaceSettingsCache(): void {
  cache = null;
}

export async function readWorkspaceSettings(options?: { skipCache?: boolean }): Promise<WorkspaceSettingsRead> {
  if (!options?.skipCache && cache && cache.expiresAt > Date.now()) return cache.value;

  let result: WorkspaceSettingsRead = {
    settings: EMPTY_WORKSPACE_SETTINGS,
    persisted: false,
    error: null,
  };

  if (!supabaseAdmin) {
    result = { ...result, error: "Supabase is not configured — settings cannot persist." };
    cache = { value: result, expiresAt: Date.now() + CACHE_TTL_MS };
    return result;
  }

  try {
    const fetched = await fetchStoredSettings();
    if (fetched.status === "found") {
      result = { settings: normalizeWorkspaceSettings(fetched.value), persisted: true, error: null };
    } else if (fetched.status === "missing") {
      result = { ...result, error: null };
    } else {
      result = { ...result, error: fetched.error };
    }
  } catch (err) {
    result = { ...result, error: err instanceof Error ? err.message : "Failed to read settings" };
  }

  cache = { value: result, expiresAt: Date.now() + CACHE_TTL_MS };
  return result;
}

export async function writeWorkspaceSettings(
  patch: Partial<{
    digest: Partial<DigestSettingsOverrides>;
    songGarden: unknown;
    gaMeasurementId: string | null;
    salesOffers: Partial<SalesOffersSettingsOverrides>;
    marketingResendHours: number | null;
    webPitches: WebPitchesState;
    clientSpaces: ClientSpacesState;
    showSlides: ShowSlidesState;
  }>
): Promise<WorkspaceSettingsRead> {
  if (!supabaseAdmin) {
    return {
      settings: EMPTY_WORKSPACE_SETTINGS,
      persisted: false,
      error: "Supabase is not configured — settings cannot be saved.",
    };
  }

  // Merge onto the stored values, not a cached copy, so a save from another instance is not reverted.
  const current = await readWorkspaceSettings({ skipCache: true });
  const merged = normalizeWorkspaceSettings({
    digest: { ...current.settings.digest, ...(patch.digest ?? {}) },
    songGarden: Object.prototype.hasOwnProperty.call(patch, "songGarden")
      ? patch.songGarden
      : current.settings.songGarden,
    webPitches: Object.prototype.hasOwnProperty.call(patch, "webPitches")
      ? patch.webPitches
      : current.settings.webPitches,
    clientSpaces: Object.prototype.hasOwnProperty.call(patch, "clientSpaces")
      ? patch.clientSpaces
      : current.settings.clientSpaces,
    showSlides: Object.prototype.hasOwnProperty.call(patch, "showSlides")
      ? patch.showSlides
      : current.settings.showSlides,
    gaMeasurementId: Object.prototype.hasOwnProperty.call(patch, "gaMeasurementId")
      ? measurementIdFrom(patch.gaMeasurementId)
      : current.settings.gaMeasurementId,
    salesOffers: { ...current.settings.salesOffers, ...(patch.salesOffers ?? {}) },
    marketingResendHours: Object.prototype.hasOwnProperty.call(patch, "marketingResendHours")
      ? patch.marketingResendHours
      : current.settings.marketingResendHours,
    updatedAt: new Date().toISOString(),
  });

  const body = new Blob([JSON.stringify(merged, null, 2)], { type: "application/json" });
  const { error } = await supabaseAdmin.storage.from(BUCKET).upload(OBJECT_PATH, body, {
    upsert: true,
    contentType: "application/json",
    // Storage caches object bodies by default, which let other instances read a stale
    // settings file for a while after a save.
    cacheControl: "0",
  });

  if (error) {
    return { settings: merged, persisted: false, error: error.message };
  }

  const value: WorkspaceSettingsRead = { settings: merged, persisted: true, error: null };
  cache = { value, expiresAt: Date.now() + CACHE_TTL_MS };
  return value;
}
