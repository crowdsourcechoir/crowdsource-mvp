import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { supabaseAdmin } from "@/lib/supabase-server";
import {
  CONSENT_TEXT,
  DEFAULT_FAN_CHANT_SHARE,
  DEFAULT_FAN_CHANT_TIMING,
  fanChantShareFrom,
  fanChantTimingFrom,
  MAX_VIDEO_BYTES,
  noteForward,
  orderedChants,
  publicChants,
  safeLabel,
  toPublicChant,
  toggleHeart,
  videoExtension,
  type FanChant,
  type FanChantTiming,
  type PublicChant,
} from "./logic";

const BUCKET = process.env.SUPABASE_MEDIA_BUCKET || "agent-media";
const STATE_PATH = "fan-chant/state.json";

type FanChantState = {
  passwordHash: string | null;
  chants: FanChant[];
  timing: FanChantTiming;
  shareText: string;
};

const EMPTY: FanChantState = {
  passwordHash: null,
  chants: [],
  timing: DEFAULT_FAN_CHANT_TIMING,
  shareText: DEFAULT_FAN_CHANT_SHARE,
};

function localDir(): string {
  return path.join(process.cwd(), ".data", "fan-chant");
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

async function readState(): Promise<FanChantState> {
  if (supabaseAdmin) {
    const { data, error } = await supabaseAdmin.storage.from(BUCKET).download(STATE_PATH);
    if (error || !data) return { ...EMPTY };
    try {
      return normalize(JSON.parse(await data.text()));
    } catch {
      return { ...EMPTY };
    }
  }
  try {
    const raw = await readFile(path.join(localDir(), "state.json"), "utf8");
    return normalize(JSON.parse(raw));
  } catch {
    return { ...EMPTY };
  }
}

async function writeState(state: FanChantState): Promise<void> {
  const body = JSON.stringify(state);
  if (supabaseAdmin) {
    const { error } = await supabaseAdmin.storage.from(BUCKET).upload(STATE_PATH, new Blob([body], { type: "application/json" }), {
      upsert: true,
      contentType: "application/json",
      cacheControl: "0",
    });
    if (error) throw new Error(error.message);
    return;
  }
  const dir = localDir();
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, "state.json"), body);
}

function normalize(raw: unknown): FanChantState {
  const source = (raw ?? {}) as { passwordHash?: unknown; chants?: unknown; timing?: unknown; shareText?: unknown };
  const passwordHash = typeof source.passwordHash === "string" && source.passwordHash.includes(":") ? source.passwordHash : null;
  const chants = Array.isArray(source.chants) ? source.chants.map(normalizeChant).filter((item): item is FanChant => Boolean(item)) : [];
  return { passwordHash, chants, timing: fanChantTimingFrom(source.timing), shareText: fanChantShareFrom(source.shareText) };
}

function normalizeChant(raw: unknown): FanChant | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Partial<FanChant>;
  if (!row.id || !row.createdAt || !row.mimeType) return null;
  return {
    id: String(row.id),
    createdAt: String(row.createdAt),
    deviceId: String(row.deviceId ?? ""),
    label: safeLabel(row.label),
    mimeType: String(row.mimeType),
    hearts: Array.isArray(row.hearts) ? row.hearts.map(String) : [],
    forwards: Number.isFinite(Number(row.forwards)) ? Math.max(0, Math.round(Number(row.forwards))) : 0,
    consentText: String(row.consentText ?? CONSENT_TEXT),
    consentAt: String(row.consentAt ?? row.createdAt),
  };
}

function videoPath(id: string, mimeType: string): string {
  return `fan-chant/video/${id}.${videoExtension(mimeType)}`;
}

export async function readPasswordHash(): Promise<string | null> {
  return (await readState()).passwordHash;
}

export async function writePasswordHash(passwordHash: string | null): Promise<void> {
  await locked(async () => {
    const state = await readState();
    state.passwordHash = passwordHash;
    await writeState(state);
  });
}

export async function readTiming(): Promise<FanChantTiming> {
  return (await readState()).timing;
}

export async function readShareText(): Promise<string> {
  return (await readState()).shareText;
}

export async function writeShareText(shareText: string): Promise<string> {
  const next = fanChantShareFrom(shareText);
  await locked(async () => {
    const state = await readState();
    state.shareText = next;
    await writeState(state);
  });
  return next;
}

export async function writeTiming(timing: FanChantTiming): Promise<FanChantTiming> {
  const next = fanChantTimingFrom(timing);
  await locked(async () => {
    const state = await readState();
    state.timing = next;
    await writeState(state);
  });
  return next;
}

export async function listPublicChants(deviceId: string): Promise<PublicChant[]> {
  const state = await readState();
  return publicChants(state.chants, deviceId);
}

export async function addChant(input: {
  deviceId: string;
  label: string;
  mimeType: string;
  bytes: Buffer;
  consent: boolean;
}): Promise<PublicChant> {
  if (!input.consent) throw new Error("Agree before the video can be watched.");
  if (!input.mimeType.startsWith("video/")) throw new Error("A video is required.");
  if (input.bytes.length === 0 || input.bytes.length > MAX_VIDEO_BYTES) {
    throw new Error("That video is empty or too long to keep.");
  }
  const chant: FanChant = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    deviceId: input.deviceId,
    label: safeLabel(input.label),
    mimeType: input.mimeType,
    hearts: [],
    forwards: 0,
    consentText: CONSENT_TEXT,
    consentAt: new Date().toISOString(),
  };
  await locked(async () => {
    if (supabaseAdmin) {
      const { error } = await supabaseAdmin.storage.from(BUCKET).upload(videoPath(chant.id, chant.mimeType), new Uint8Array(input.bytes), {
        contentType: chant.mimeType,
        upsert: false,
        cacheControl: "3600",
      });
      if (error) throw new Error(error.message);
    } else {
      const dir = path.join(localDir(), "video");
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, `${chant.id}.${videoExtension(chant.mimeType)}`), input.bytes);
    }
    const state = await readState();
    state.chants.push(chant);
    await writeState(state);
  });
  return publicChants([chant], input.deviceId)[0];
}

export async function heartChant(id: string, deviceId: string): Promise<PublicChant | null> {
  if (!deviceId) throw new Error("This phone needs an id before it can heart a chant.");
  return locked(async () => {
    const state = await readState();
    const index = state.chants.findIndex((chant) => chant.id === id);
    if (index < 0) return null;
    state.chants[index] = toggleHeart(state.chants[index], deviceId);
    await writeState(state);
    const ordered = orderedChants(state.chants);
    const top = ordered[0]?.hearts.length ?? 0;
    const next = ordered.find((chant) => chant.id === id);
    return next ? toPublicChant(next, deviceId, top) : null;
  });
}

export async function forwardChant(id: string): Promise<PublicChant | null> {
  return locked(async () => {
    const state = await readState();
    const index = state.chants.findIndex((chant) => chant.id === id);
    if (index < 0) return null;
    state.chants[index] = noteForward(state.chants[index]);
    await writeState(state);
    const ordered = orderedChants(state.chants);
    const top = ordered[0]?.hearts.length ?? 0;
    const next = ordered.find((chant) => chant.id === id);
    return next ? toPublicChant(next, "", top) : null;
  });
}

export async function readVideo(id: string): Promise<{ bytes: Buffer; mimeType: string } | null> {
  const state = await readState();
  const chant = state.chants.find((item) => item.id === id);
  if (!chant) return null;
  if (supabaseAdmin) {
    const { data, error } = await supabaseAdmin.storage.from(BUCKET).download(videoPath(chant.id, chant.mimeType));
    if (error || !data) return null;
    return { bytes: Buffer.from(await data.arrayBuffer()), mimeType: chant.mimeType };
  }
  try {
    const bytes = await readFile(path.join(localDir(), "video", `${chant.id}.${videoExtension(chant.mimeType)}`));
    return { bytes, mimeType: chant.mimeType };
  } catch {
    return null;
  }
}
