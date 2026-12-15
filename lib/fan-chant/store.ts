import { createHash } from "crypto";
import { mkdir, readFile, readdir, rm, writeFile } from "fs/promises";
import path from "path";
import { supabaseAdmin } from "@/lib/supabase-server";
import {
  CONSENT_TEXT,
  DEFAULT_FAN_CHANT_SHARE,
  DEFAULT_FAN_CHANT_TIMING,
  type CreativeStatus,
  type FanChant,
  type FanChantTiming,
  type PublicChant,
  type PublicGarden,
  FAN_CHANT_TEAM_ID,
  creativeStatusFrom,
  fanChantShareFrom,
  fanChantTimingFrom,
  isGardenChant,
  MAX_VIDEO_BYTES,
  pageChants,
  publicChants,
  safeEmail,
  safeFanName,
  safeLabel,
  teamSlug,
  videoExtension,
  visibilityFrom,
} from "./logic";
import { allowForward, allowHeart, allowSubmit, IP_HOUR_CAP, nextStamp, SUBMIT_HOUR_CAP, type PaceStamp } from "./pace";
import { resolveGarden, saveTeam } from "./teams";

const BUCKET = process.env.SUPABASE_MEDIA_BUCKET || "agent-media";
/** Videos and contact details. Created private so a public media bucket cannot serve them. */
const PRIVATE_BUCKET = "fan-chant-private";
const STATE_PATH = "fan-chant/state.json";
const FEED_PATH = "fan-chant/public.json";
const CHANT_DIR = "fan-chant/chants";

type FanChantMeta = {
  passwordHash: string | null;
  timing: FanChantTiming;
  shareText: string;
};

type RawState = FanChantMeta & { chants: FanChant[] };

const EMPTY_META: FanChantMeta = {
  passwordHash: null,
  timing: DEFAULT_FAN_CHANT_TIMING,
  shareText: DEFAULT_FAN_CHANT_SHARE,
};

export type ReviewChant = {
  id: string;
  createdAt: string;
  fanName: string;
  email: string;
  label: string;
  visibility: FanChant["visibility"];
  creativeStatus: CreativeStatus;
  featured: boolean;
  moderationReason: string;
  hearts: number;
  forwards: number;
  ready: boolean;
  marketingConsent: boolean;
  mimeType: string;
  teamId: string;
  campaignId: string;
};

export type PreparedUpload = {
  chantId: string;
  submissionId: string;
  upload: { signedUrl: string } | null;
};

function localRoot(): string {
  return path.join(process.cwd(), ".data");
}

function localPath(objectPath: string): string {
  return path.join(localRoot(), objectPath);
}

let chain: Promise<unknown> = Promise.resolve();

function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

let migrated = false;
let privateBucketName: string | null = null;

/** Private bucket when storage allows it. Otherwise the shared media bucket. */
async function mediaBucket(): Promise<string> {
  if (!supabaseAdmin) return BUCKET;
  if (privateBucketName) return privateBucketName;
  const { data, error } = await supabaseAdmin.storage.listBuckets();
  if (error) {
    privateBucketName = BUCKET;
    return BUCKET;
  }
  if (!data?.some((bucket) => bucket.name === PRIVATE_BUCKET)) {
    const created = await supabaseAdmin.storage.createBucket(PRIVATE_BUCKET, { public: false });
    if (created.error) {
      privateBucketName = BUCKET;
      return BUCKET;
    }
  }
  privateBucketName = PRIVATE_BUCKET;
  return PRIVATE_BUCKET;
}

function normalizeChant(raw: unknown, legacyPublic: boolean): FanChant | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Partial<FanChant>;
  if (!row.id || !row.createdAt || !row.mimeType) return null;
  const createdAt = String(row.createdAt);
  return {
    id: String(row.id),
    createdAt,
    deviceId: String(row.deviceId ?? ""),
    label: safeLabel(row.label),
    fanName: safeFanName(row.fanName),
    email: safeEmail(row.email),
    mimeType: String(row.mimeType),
    hearts: Array.isArray(row.hearts) ? row.hearts.map(String) : [],
    forwards: Number.isFinite(Number(row.forwards)) ? Math.max(0, Math.round(Number(row.forwards))) : 0,
    consentText: String(row.consentText ?? CONSENT_TEXT),
    consentAt: String(row.consentAt ?? createdAt),
    marketingConsent: row.marketingConsent === true,
    visibility: visibilityFrom(row.visibility, legacyPublic),
    creativeStatus: creativeStatusFrom(row.creativeStatus),
    featured: row.featured === true,
    moderationReason: typeof row.moderationReason === "string" ? row.moderationReason.slice(0, 280) : "",
    submissionId: typeof row.submissionId === "string" ? row.submissionId.slice(0, 80) : "",
    storagePath: typeof row.storagePath === "string" ? row.storagePath : "",
    ready: row.ready !== false,
    teamId: teamSlug(row.teamId) || FAN_CHANT_TEAM_ID,
    campaignId: typeof row.campaignId === "string" ? row.campaignId.slice(0, 80) : "",
  };
}

function legacyVideoPath(id: string, mimeType: string): string {
  return `fan-chant/video/${id}.${videoExtension(mimeType)}`;
}

function filePath(chant: FanChant): string {
  return chant.storagePath || legacyVideoPath(chant.id, chant.mimeType);
}

function chantObjectPath(id: string): string {
  return `${CHANT_DIR}/${id}.json`;
}

async function readJson(objectPath: string, bucket = BUCKET): Promise<unknown | null> {
  if (supabaseAdmin) {
    const { data, error } = await supabaseAdmin.storage.from(bucket).download(objectPath);
    if (error || !data) return null;
    try {
      return JSON.parse(await data.text());
    } catch {
      return null;
    }
  }
  try {
    return JSON.parse(await readFile(localPath(objectPath), "utf8"));
  } catch {
    return null;
  }
}

async function writeJson(objectPath: string, value: unknown, bucket = BUCKET): Promise<void> {
  const body = JSON.stringify(value);
  if (supabaseAdmin) {
    const { error } = await supabaseAdmin.storage.from(bucket).upload(objectPath, new Blob([body], { type: "application/json" }), {
      upsert: true,
      contentType: "application/json",
      cacheControl: "0",
    });
    if (error) throw new Error(error.message);
    return;
  }
  const file = localPath(objectPath);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, body);
}

async function deleteJson(objectPath: string, bucket = BUCKET): Promise<void> {
  if (supabaseAdmin) {
    await supabaseAdmin.storage.from(bucket).remove([objectPath]);
    return;
  }
  await rm(localPath(objectPath), { force: true });
}

async function listJsonIds(dir: string, bucket = BUCKET): Promise<string[]> {
  if (supabaseAdmin) {
    const ids: string[] = [];
    let offset = 0;
    for (;;) {
      const { data, error } = await supabaseAdmin.storage.from(bucket).list(dir, { limit: 100, offset });
      if (error || !data?.length) break;
      for (const file of data) {
        if (file.name.endsWith(".json")) ids.push(file.name.replace(/\.json$/, ""));
      }
      if (data.length < 100) break;
      offset += data.length;
    }
    return ids;
  }
  try {
    const names = await readdir(localPath(dir));
    return names.filter((name) => name.endsWith(".json")).map((name) => name.replace(/\.json$/, ""));
  } catch {
    return [];
  }
}

function metaFrom(raw: unknown): RawState {
  const source = (raw ?? {}) as { passwordHash?: unknown; chants?: unknown; timing?: unknown; shareText?: unknown };
  const passwordHash = typeof source.passwordHash === "string" && source.passwordHash.includes(":") ? source.passwordHash : null;
  const chants = Array.isArray(source.chants)
    ? source.chants.map((item) => normalizeChant(item, true)).filter((item): item is FanChant => Boolean(item))
    : [];
  return { passwordHash, chants, timing: fanChantTimingFrom(source.timing), shareText: fanChantShareFrom(source.shareText) };
}

async function readRaw(): Promise<RawState> {
  return metaFrom(await readJson(STATE_PATH));
}

async function writeMeta(meta: FanChantMeta): Promise<void> {
  await writeJson(STATE_PATH, {
    passwordHash: meta.passwordHash,
    timing: meta.timing,
    shareText: meta.shareText,
  });
}

async function writeChantFile(chant: FanChant): Promise<void> {
  await writeJson(chantObjectPath(chant.id), chant, await mediaBucket());
}

async function readChantFile(id: string): Promise<FanChant | null> {
  return normalizeChant(await readJson(chantObjectPath(id), await mediaBucket()), false);
}

async function listChantIds(): Promise<string[]> {
  if (supabaseAdmin) {
    const bucket = await mediaBucket();
    const ids: string[] = [];
    let offset = 0;
    for (;;) {
      const { data, error } = await supabaseAdmin.storage.from(bucket).list(CHANT_DIR, { limit: 100, offset });
      if (error || !data?.length) break;
      for (const file of data) {
        if (file.name.endsWith(".json")) ids.push(file.name.replace(/\.json$/, ""));
      }
      if (data.length < 100) break;
      offset += data.length;
    }
    return ids;
  }
  try {
    const names = await readdir(localPath(CHANT_DIR));
    return names.filter((name) => name.endsWith(".json")).map((name) => name.replace(/\.json$/, ""));
  } catch {
    return [];
  }
}

async function listChantFiles(): Promise<FanChant[]> {
  const ids = await listChantIds();
  const rows = await Promise.all(ids.map((id) => readChantFile(id)));
  return rows.filter((item): item is FanChant => Boolean(item));
}

function toFeed(chant: FanChant): FanChant {
  return {
    ...chant,
    email: "",
    storagePath: "",
    submissionId: "",
    moderationReason: "",
  };
}

function legacyFeedPath(teamId: string): string {
  return teamId === FAN_CHANT_TEAM_ID ? FEED_PATH : `fan-chant/feeds/${teamId}.json`;
}

function feedFile(teamId: string, chantId: string): string {
  return `fan-chant/feed/${teamId}/${chantId}.json`;
}

function feedImportedPath(teamId: string): string {
  return `fan-chant/feed/${teamId}.imported`;
}

async function readFeed(teamId = FAN_CHANT_TEAM_ID): Promise<FanChant[]> {
  const dir = `fan-chant/feed/${teamId}`;
  let ids = await listJsonIds(dir);
  if (!ids.length && !(await readJson(feedImportedPath(teamId)))) {
    const raw = await readJson(legacyFeedPath(teamId));
    const legacy = Array.isArray(raw)
      ? raw
          .map((item) => normalizeChant(item, true))
          .filter((item): item is FanChant => Boolean(item && item.teamId === teamId && isGardenChant(item)))
      : [];
    await Promise.all(legacy.map((chant) => writeJson(feedFile(teamId, chant.id), toFeed(chant))));
    await writeJson(feedImportedPath(teamId), { at: new Date().toISOString() });
    if (legacy.length) await writeJson(legacyFeedPath(teamId), []);
    return legacy.map(toFeed);
  }
  const rows = await Promise.all(ids.map((id) => readJson(feedFile(teamId, id))));
  return rows
    .map((item) => normalizeChant(item, true))
    .filter((item): item is FanChant => Boolean(item && item.teamId === teamId && isGardenChant(item)));
}

async function writeFeed(chants: FanChant[], teamId = FAN_CHANT_TEAM_ID): Promise<void> {
  const shown = chants.filter((item) => isGardenChant(item) && item.teamId === teamId).map(toFeed);
  await Promise.all(shown.map((chant) => writeJson(feedFile(teamId, chant.id), chant)));
  await writeJson(feedImportedPath(teamId), { at: new Date().toISOString() });
}

async function upsertFeed(chant: FanChant): Promise<void> {
  const file = feedFile(chant.teamId, chant.id);
  if (isGardenChant(chant)) await writeJson(file, toFeed(chant));
  else await deleteJson(file);
  if (!(await readJson(feedImportedPath(chant.teamId)))) {
    await writeJson(feedImportedPath(chant.teamId), { at: new Date().toISOString() });
  }
}

const heartCache = new Map<string, { at: number; ids: string[] }>();

function heartFile(chantId: string, deviceId: string): string {
  return `fan-chant/hearts/${chantId}/${deviceId}.json`;
}

async function heartIds(chantId: string, fresh = false): Promise<string[]> {
  const hit = heartCache.get(chantId);
  if (!fresh && hit && Date.now() - hit.at < 2000) return hit.ids;
  const bucket = await mediaBucket();
  const dir = `fan-chant/hearts/${chantId}`;
  let ids = await listJsonIds(dir, bucket);
  if (!(await readJson(`${dir}.seeded`, bucket))) {
    if (!ids.length) {
      const chant = await readChantFile(chantId);
      const seeded = (chant?.hearts ?? []).filter((item) => /^[a-zA-Z0-9_-]{8,80}$/.test(item));
      if (seeded.length) {
        await Promise.all(seeded.map((item) => writeJson(heartFile(chantId, item), {}, bucket)));
        ids = seeded;
      }
    }
    await writeJson(`${dir}.seeded`, { at: new Date().toISOString() }, bucket);
  }
  heartCache.set(chantId, { at: Date.now(), ids });
  return ids;
}

const forwardCache = new Map<string, { at: number; total: number }>();

async function forwardTotal(chantId: string, fresh = false): Promise<number> {
  const hit = forwardCache.get(chantId);
  if (!fresh && hit && Date.now() - hit.at < 2000) return hit.total;
  const bucket = await mediaBucket();
  const dir = `fan-chant/forwards/${chantId}`;
  const ids = await listJsonIds(dir, bucket);
  const flag = (await readJson(`${dir}.seeded`, bucket)) as { legacy?: number } | null;
  let legacy = typeof flag?.legacy === "number" ? flag.legacy : null;
  if (legacy == null) {
    const chant = await readChantFile(chantId);
    legacy = Math.max(0, Math.round(chant?.forwards ?? 0));
    await writeJson(`${dir}.seeded`, { legacy }, bucket);
  }
  const total = legacy + ids.length;
  forwardCache.set(chantId, { at: Date.now(), total });
  return total;
}

async function withSignals(chant: FanChant, fresh = false): Promise<FanChant> {
  const [hearts, forwards] = await Promise.all([heartIds(chant.id, fresh), forwardTotal(chant.id, fresh)]);
  return { ...chant, hearts, forwards };
}

async function migrateOnce(): Promise<void> {
  if (migrated) return;
  await locked(async () => {
    if (migrated) return;
    const raw = await readRaw();
    if (raw.chants.length) {
      for (const chant of raw.chants) await writeChantFile(chant);
      await writeFeed(raw.chants.filter(isGardenChant));
      await writeMeta(raw);
    }
    migrated = true;
  });
}

async function findBySubmission(submissionId: string): Promise<FanChant | null> {
  if (!submissionId) return null;
  const chants = await listChantFiles();
  return chants.find((chant) => chant.submissionId === submissionId) ?? null;
}

function reviewOf(chant: FanChant): ReviewChant {
  return {
    id: chant.id,
    createdAt: chant.createdAt,
    fanName: chant.fanName,
    email: chant.email,
    label: chant.label,
    visibility: chant.visibility,
    creativeStatus: chant.creativeStatus,
    featured: chant.featured,
    moderationReason: chant.moderationReason,
    hearts: chant.hearts.length,
    forwards: chant.forwards,
    ready: chant.ready,
    marketingConsent: chant.marketingConsent,
    mimeType: chant.mimeType,
    teamId: chant.teamId,
    campaignId: chant.campaignId,
  };
}

function project(chant: FanChant, deviceId: string, feed: FanChant[]): PublicChant | null {
  const shown = publicChants(feed, deviceId).find((item) => item.id === chant.id);
  return shown ?? null;
}

export async function readPasswordHash(): Promise<string | null> {
  await migrateOnce();
  return (await readRaw()).passwordHash;
}

export async function writePasswordHash(passwordHash: string | null): Promise<void> {
  await migrateOnce();
  await locked(async () => {
    const state = await readRaw();
    await writeMeta({ ...state, passwordHash });
    await saveTeam({ id: FAN_CHANT_TEAM_ID }, passwordHash);
  });
}

export async function readTiming(): Promise<FanChantTiming> {
  await migrateOnce();
  return (await readRaw()).timing;
}

export async function readShareText(): Promise<string> {
  await migrateOnce();
  return (await readRaw()).shareText;
}

export async function writeShareText(shareText: string): Promise<string> {
  const next = fanChantShareFrom(shareText);
  await migrateOnce();
  await locked(async () => {
    const state = await readRaw();
    await writeMeta({ ...state, shareText: next });
    await saveTeam({ id: FAN_CHANT_TEAM_ID, shareText: next });
  });
  return next;
}

export async function writeTiming(timing: FanChantTiming): Promise<FanChantTiming> {
  const next = fanChantTimingFrom(timing);
  await migrateOnce();
  await locked(async () => {
    const state = await readRaw();
    await writeMeta({ ...state, timing: next });
    await saveTeam({ id: FAN_CHANT_TEAM_ID, timing: next });
  });
  return next;
}

export async function listPublicChants(deviceId: string, teamId = FAN_CHANT_TEAM_ID, focusId = ""): Promise<PublicChant[]> {
  await migrateOnce();
  const team = teamSlug(teamId) || FAN_CHANT_TEAM_ID;
  const page = pageChants(await readFeed(team), focusId);
  const feed = await Promise.all(page.map((chant) => withSignals(chant)));
  return publicChants(feed, deviceId);
}

export async function readWatch(
  id: string,
  deviceId: string,
  teamId = ""
): Promise<{ chant: PublicChant; timing: FanChantTiming; shareText: string; garden: PublicGarden } | null> {
  await migrateOnce();
  const chant = await readChantFile(id);
  if (!chant || !isGardenChant(chant)) return null;
  const team = teamSlug(teamId) || chant.teamId;
  if (chant.teamId !== team) return null;
  const resolved = await resolveGarden(chant.teamId, chant.campaignId);
  if (!resolved) return null;
  const [row] = publicChants([await withSignals(chant)], deviceId);
  if (!row) return null;
  return { chant: row, timing: resolved.timing, shareText: resolved.shareText, garden: resolved.garden };
}

export async function listReview(teamId?: string): Promise<ReviewChant[]> {
  await migrateOnce();
  const team = teamId ? teamSlug(teamId) : "";
  const chants = await listChantFiles();
  const rows = await Promise.all(
    chants.filter((chant) => !team || chant.teamId === team).map((chant) => withSignals(chant))
  );
  return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(reviewOf);
}

export async function chantGate(id: string): Promise<{ teamId: string; public: boolean } | null> {
  await migrateOnce();
  const chant = await readChantFile(id);
  if (!chant) return null;
  return { teamId: chant.teamId, public: isGardenChant(chant) };
}

type SubmissionInput = {
  deviceId: string;
  label: string;
  fanName: string;
  email: string;
  mimeType: string;
  consent: boolean;
  marketingConsent: boolean;
  submissionId: string;
  teamId?: string;
  campaignId?: string;
};

function newChant(input: SubmissionInput, ready: boolean, storagePath: string): FanChant {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    createdAt: now,
    deviceId: input.deviceId,
    label: safeLabel(input.label),
    fanName: safeFanName(input.fanName),
    email: safeEmail(input.email),
    mimeType: input.mimeType,
    hearts: [],
    forwards: 0,
    consentText: CONSENT_TEXT,
    consentAt: now,
    marketingConsent: input.marketingConsent,
    visibility: "pending",
    creativeStatus: "submitted",
    featured: false,
    moderationReason: "",
    submissionId: input.submissionId,
    storagePath,
    ready,
    teamId: teamSlug(input.teamId) || FAN_CHANT_TEAM_ID,
    campaignId: (input.campaignId ?? "").slice(0, 80),
  };
}

function assertSubmission(input: SubmissionInput): void {
  if (!input.consent) throw new Error("Agree before this chant can be sent.");
  if (!input.mimeType.startsWith("video/")) throw new Error("A video is required.");
  if (!safeFanName(input.fanName)) throw new Error("Add your name so the garden can show it.");
  if (!safeEmail(input.email)) throw new Error("Add an email so we can tell you when it is live.");
}

async function signedUpload(storagePath: string): Promise<{ signedUrl: string } | null> {
  if (!supabaseAdmin) return null;
  const bucket = await mediaBucket();
  const { data, error } = await supabaseAdmin.storage.from(bucket).createSignedUploadUrl(storagePath, { upsert: true });
  if (error || !data?.signedUrl) throw new Error("The video could not be sent. Try again.");
  return { signedUrl: data.signedUrl };
}

export async function prepareSubmission(input: SubmissionInput): Promise<PreparedUpload> {
  assertSubmission(input);
  await migrateOnce();
  return locked(async () => {
    const existing = await findBySubmission(input.submissionId);
    if (existing && existing.teamId !== (teamSlug(input.teamId) || FAN_CHANT_TEAM_ID)) {
      throw new Error("That send belongs to another garden.");
    }
    const chant =
      existing ??
      newChant(
        input,
        false,
        `fan-chant/private/${crypto.randomUUID()}.${videoExtension(input.mimeType)}`
      );
    if (!existing) await writeChantFile(chant);
    const upload = chant.storagePath ? await signedUpload(chant.storagePath) : null;
    return { chantId: chant.id, submissionId: chant.submissionId || input.submissionId, upload };
  });
}

async function objectExists(storagePath: string): Promise<boolean> {
  if (!storagePath) return false;
  if (supabaseAdmin) {
    const parts = storagePath.split("/");
    const name = parts.pop();
    const folder = parts.join("/");
    if (!name || !folder) return false;
    const { data, error } = await supabaseAdmin.storage.from(await mediaBucket()).list(folder, { search: name, limit: 20 });
    if (error || !data) return false;
    return data.some((file) => file.name === name);
  }
  try {
    await readFile(localPath(storagePath));
    return true;
  } catch {
    return false;
  }
}

export async function completeSubmission(id: string): Promise<ReviewChant | null> {
  await migrateOnce();
  return locked(async () => {
    const chant = await readChantFile(id);
    if (!chant) return null;
    if (chant.ready) return reviewOf(chant);
    if (!(await objectExists(filePath(chant)))) {
      throw new Error("The video did not arrive. Your chant is still here. Try again.");
    }
    const next = { ...chant, ready: true };
    await writeChantFile(next);
    return reviewOf(next);
  });
}

export async function addChant(input: SubmissionInput & { bytes: Buffer }): Promise<ReviewChant> {
  assertSubmission(input);
  if (input.bytes.length === 0 || input.bytes.length > MAX_VIDEO_BYTES) {
    throw new Error("That video is empty or too big to keep.");
  }
  await migrateOnce();
  return locked(async () => {
    const existing = input.submissionId ? await findBySubmission(input.submissionId) : null;
    if (existing && existing.teamId !== (teamSlug(input.teamId) || FAN_CHANT_TEAM_ID)) {
      throw new Error("That send belongs to another garden.");
    }
    if (existing?.ready) return reviewOf(existing);
    const chant =
      existing ??
      newChant(input, true, `fan-chant/private/${crypto.randomUUID()}.${videoExtension(input.mimeType)}`);
    const next = { ...chant, ready: true, mimeType: input.mimeType };
    if (supabaseAdmin) {
      const { error } = await supabaseAdmin.storage.from(await mediaBucket()).upload(filePath(next), new Uint8Array(input.bytes), {
        contentType: next.mimeType,
        upsert: true,
        cacheControl: "3600",
      });
      if (error) throw new Error(error.message);
    } else {
      const file = localPath(filePath(next));
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, input.bytes);
    }
    await writeChantFile(next);
    return reviewOf(next);
  });
}

export async function heartChant(id: string, deviceId: string): Promise<PublicChant | null> {
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(deviceId)) throw new Error("This phone needs an id before it can heart a chant.");
  await migrateOnce();
  const chant = await readChantFile(id);
  if (!chant || !isGardenChant(chant)) return null;
  const bucket = await mediaBucket();
  const existing = await heartIds(id, true);
  if (existing.includes(deviceId)) await deleteJson(heartFile(id, deviceId), bucket);
  else await writeJson(heartFile(id, deviceId), {}, bucket);
  const hearts = await heartIds(id, true);
  const next = { ...chant, hearts };
  await writeChantFile(next);
  await upsertFeed(next);
  return project(next, deviceId, await readFeed(next.teamId));
}

export async function forwardChant(id: string): Promise<PublicChant | null> {
  await migrateOnce();
  const chant = await readChantFile(id);
  if (!chant || !isGardenChant(chant)) return null;
  const bucket = await mediaBucket();
  const stamp = `${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}`;
  await writeJson(`fan-chant/forwards/${id}/${stamp}.json`, {}, bucket);
  const forwards = await forwardTotal(id, true);
  const next = { ...chant, forwards };
  await writeChantFile(next);
  await upsertFeed(next);
  const feed = (await readFeed(next.teamId)).map((item) => (item.id === next.id ? next : item));
  return project(next, "", feed);
}

function pacePath(key: string): string {
  return `fan-chant/pace/${key}.json`;
}

async function readPace(key: string): Promise<PaceStamp | null> {
  const raw = await readJson(pacePath(key), await mediaBucket());
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Partial<PaceStamp>;
  return {
    at: typeof row.at === "number" ? row.at : 0,
    submissionId: typeof row.submissionId === "string" ? row.submissionId : "",
    hits: Array.isArray(row.hits) ? row.hits.filter((item): item is number => typeof item === "number") : [],
  };
}

async function claimKind(key: string, allowed: (stamp: PaceStamp | null, now: number) => boolean, now: number): Promise<boolean> {
  const stamp = await readPace(key);
  if (!allowed(stamp, now)) return false;
  await writeJson(pacePath(key), nextStamp(stamp, "", now), await mediaBucket());
  return true;
}

export async function claimHeart(deviceId: string, now = Date.now()): Promise<boolean> {
  return claimKind(`heart-${deviceId}`, allowHeart, now);
}

export async function claimForward(deviceId: string, now = Date.now()): Promise<boolean> {
  return claimKind(`forward-${deviceId}`, allowForward, now);
}

export async function claimSubmit(deviceId: string, ip: string, submissionId: string, now = Date.now()): Promise<boolean> {
  const ipKey = `ip-${createHash("sha256").update(ip || "unknown").digest("hex").slice(0, 24)}`;
  const deviceKey = `submit-${deviceId}`;
  const [deviceStamp, ipStamp] = await Promise.all([readPace(deviceKey), readPace(ipKey)]);
  if (!allowSubmit(deviceStamp, submissionId, now, SUBMIT_HOUR_CAP)) return false;
  if (!allowSubmit(ipStamp, submissionId, now, IP_HOUR_CAP)) return false;
  if (deviceStamp?.submissionId === submissionId && ipStamp?.submissionId === submissionId) return true;
  const bucket = await mediaBucket();
  await writeJson(pacePath(deviceKey), nextStamp(deviceStamp, submissionId, now), bucket);
  await writeJson(pacePath(ipKey), nextStamp(ipStamp, submissionId, now), bucket);
  return true;
}

export async function moderateChant(
  id: string,
  action: "approve" | "reject" | "remove" | "restore" | "feature" | "unfeature",
  reason = ""
): Promise<ReviewChant | null> {
  await migrateOnce();
  return locked(async () => {
    const chant = await readChantFile(id);
    if (!chant) return null;
    const note = reason.trim().slice(0, 280);
    let next = chant;
    if (action === "approve") {
      if (!chant.ready) throw new Error("The video has not arrived yet.");
      next = { ...chant, visibility: "public", featured: chant.featured };
    } else if (action === "reject") {
      next = { ...chant, visibility: "rejected", featured: false, moderationReason: note || "Not for the garden." };
    } else if (action === "remove") {
      next = { ...chant, visibility: "removed", featured: false, moderationReason: note || "Removed from the garden." };
    } else if (action === "restore") {
      next = { ...chant, visibility: "pending", featured: false };
    } else if (action === "feature") {
      if (chant.visibility !== "public") throw new Error("Approve the chant before it can be featured.");
      next = { ...chant, featured: true };
    } else if (action === "unfeature") {
      next = { ...chant, featured: false };
    }
    await writeChantFile(next);
    await upsertFeed(next);
    return reviewOf(next);
  });
}

export async function setCreativeStatus(id: string, creativeStatus: CreativeStatus): Promise<ReviewChant | null> {
  await migrateOnce();
  return locked(async () => {
    const chant = await readChantFile(id);
    if (!chant) return null;
    const next = { ...chant, creativeStatus };
    await writeChantFile(next);
    return reviewOf(next);
  });
}

export async function readVideo(
  id: string,
  options?: { owner?: boolean }
): Promise<{ mimeType: string; signedUrl: string | null; bytes: Buffer | null } | null> {
  await migrateOnce();
  const chant = (await readChantFile(id)) ?? (await readFeed()).find((item) => item.id === id) ?? null;
  if (!chant) return null;
  const allowed = options?.owner || isGardenChant(chant);
  if (!allowed) return null;
  const objectPath = filePath(chant);
  if (supabaseAdmin) {
    const bucket = chant.storagePath ? await mediaBucket() : BUCKET;
    const { data, error } = await supabaseAdmin.storage.from(bucket).createSignedUrl(objectPath, 60 * 60);
    if (error || !data?.signedUrl) return null;
    return { mimeType: chant.mimeType, signedUrl: data.signedUrl, bytes: null };
  }
  try {
    const bytes = await readFile(localPath(objectPath));
    return { mimeType: chant.mimeType, signedUrl: null, bytes };
  } catch {
    return null;
  }
}
