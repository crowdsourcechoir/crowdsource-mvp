import { mkdir, readFile, readdir, writeFile } from "fs/promises";
import path from "path";
import { supabaseAdmin } from "@/lib/supabase-server";
import {
  DEFAULT_FAN_CHANT_ACTION,
  DEFAULT_FAN_CHANT_SHARE,
  DEFAULT_FAN_CHANT_TIMING,
  DEFAULT_TEAM_LOOK,
  FAN_CHANT_TEAM_ID,
  type FanChantCampaign,
  type FanChantTeam,
  type FanChantTiming,
  type PublicGarden,
  campaignIsOpen,
  fanChantShareFrom,
  fanChantTimingFrom,
  hexColor,
  publicGarden,
  safeAsset,
  teamSlug,
} from "./logic";

const BUCKET = process.env.SUPABASE_MEDIA_BUCKET || "agent-media";
const STATE_PATH = "fan-chant/state.json";
const TEAM_DIR = "fan-chant/teams";
const CAMPAIGN_DIR = "fan-chant/campaigns";

function localPath(objectPath: string): string {
  return path.join(process.cwd(), ".data", objectPath);
}

function storageMissing(status: number, body: string): boolean {
  if (status === 404) return true;
  const lower = body.toLowerCase();
  return lower.includes("not found") || lower.includes("not_found");
}

/** Null only when the object is absent. A failed read throws so a garden is never replaced by the seed. */
async function readJson(objectPath: string): Promise<unknown | null> {
  if (supabaseAdmin) {
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") ?? "";
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
    const encoded = objectPath.split("/").map(encodeURIComponent).join("/");
    const headers = { Authorization: `Bearer ${key}`, apikey: key, "cache-control": "no-cache" };
    // A unique query skips a cached copy of the previous save. Storage ignores the query itself.
    let res = await fetch(`${base}/storage/v1/object/${BUCKET}/${encoded}?cb=${Date.now()}`, { headers, cache: "no-store" });
    if (res.status === 400) {
      const probe = await res.clone().text();
      if (!storageMissing(res.status, probe)) {
        res = await fetch(`${base}/storage/v1/object/${BUCKET}/${encoded}`, { headers, cache: "no-store" });
      }
    }
    const body = await res.text();
    if (!res.ok) {
      if (storageMissing(res.status, body)) return null;
      throw new Error("Could not read that garden.");
    }
    try {
      return JSON.parse(body);
    } catch {
      throw new Error("That garden file could not be read.");
    }
  }
  try {
    return JSON.parse(await readFile(localPath(objectPath), "utf8"));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
}

async function writeJson(objectPath: string, value: unknown): Promise<void> {
  const body = JSON.stringify(value);
  if (supabaseAdmin) {
    const { error } = await supabaseAdmin.storage.from(BUCKET).upload(objectPath, new Blob([body], { type: "application/json" }), {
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

async function listIds(dir: string): Promise<string[]> {
  if (supabaseAdmin) {
    const ids: string[] = [];
    let offset = 0;
    for (;;) {
      const { data, error } = await supabaseAdmin.storage.from(BUCKET).list(dir, { limit: 100, offset });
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

function text(raw: unknown, max: number): string {
  const value = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  return value.slice(0, max);
}

function normalizeTeam(raw: unknown, id: string): FanChantTeam | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Partial<FanChantTeam>;
  const slug = teamSlug(row.id || id);
  if (!slug) return null;
  const passwordHash = typeof row.passwordHash === "string" && row.passwordHash.includes(":") ? row.passwordHash : null;
  return {
    id: slug,
    name: text(row.name, 60) || DEFAULT_TEAM_LOOK.name,
    headline: text(row.headline, 80),
    prompt: text(row.prompt, 140),
    permissionText: text(row.permissionText, 400),
    consentText: text(row.consentText, 400),
    primaryColor: hexColor(row.primaryColor),
    secondaryColor: hexColor(row.secondaryColor),
    stadiumImage: safeAsset(row.stadiumImage, DEFAULT_TEAM_LOOK.stadiumImage),
    jumbotronImage: safeAsset(row.jumbotronImage, DEFAULT_TEAM_LOOK.jumbotronImage),
    crowdImage: safeAsset(row.crowdImage, DEFAULT_TEAM_LOOK.crowdImage),
    logoImage: safeAsset(row.logoImage, DEFAULT_TEAM_LOOK.logoImage),
    recordLabel: text(row.recordLabel, 40) || DEFAULT_TEAM_LOOK.recordLabel,
    sponsorName: text(row.sponsorName, 40),
    sponsorMark: safeAsset(row.sponsorMark, ""),
    confirmation: typeof row.confirmation === "string" && row.confirmation.trim() ? row.confirmation.trim().slice(0, 240) : DEFAULT_TEAM_LOOK.confirmation,
    shareText: fanChantShareFrom(row.shareText),
    passwordHash,
    keepsPassword: row.keepsPassword === true,
    updatedAt: typeof row.updatedAt === "string" && Number.isFinite(Date.parse(row.updatedAt)) ? new Date(row.updatedAt).toISOString() : "",
    timing: fanChantTimingFrom(row.timing),
  };
}

function normalizeCampaign(raw: unknown): FanChantCampaign | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Partial<FanChantCampaign>;
  const id = typeof row.id === "string" ? row.id.trim() : "";
  const teamId = teamSlug(row.teamId);
  const slug = teamSlug(row.slug);
  if (!id || !teamId || !slug) return null;
  const seconds =
    row.recordSeconds == null ? null : fanChantTimingFrom({ recordSeconds: row.recordSeconds }).recordSeconds;
  return {
    id: id.slice(0, 80),
    teamId,
    slug,
    name: text(row.name, 60) || slug,
    prompt: text(row.prompt, 140),
    challenge: text(row.challenge, 80),
    recordSeconds: seconds,
    startsAt: typeof row.startsAt === "string" && Number.isFinite(Date.parse(row.startsAt)) ? new Date(row.startsAt).toISOString() : "",
    endsAt: typeof row.endsAt === "string" && Number.isFinite(Date.parse(row.endsAt)) ? new Date(row.endsAt).toISOString() : "",
    active: row.active !== false,
  };
}

async function readStateBits(): Promise<{ passwordHash: string | null; timing: FanChantTiming; shareText: string }> {
  const raw = (await readJson(STATE_PATH)) as { passwordHash?: unknown; timing?: unknown; shareText?: unknown } | null;
  const passwordHash = typeof raw?.passwordHash === "string" && raw.passwordHash.includes(":") ? raw.passwordHash : null;
  return {
    passwordHash,
    timing: fanChantTimingFrom(raw?.timing ?? DEFAULT_FAN_CHANT_TIMING),
    shareText: fanChantShareFrom(raw?.shareText ?? DEFAULT_FAN_CHANT_SHARE),
  };
}

export function teamForAdmin(team: FanChantTeam): Omit<FanChantTeam, "passwordHash"> & { customPassword: boolean } {
  const { passwordHash, ...rest } = team;
  return { ...rest, customPassword: Boolean(passwordHash) };
}

const BOSTON_RED_SOX: FanChantTeam = {
  id: "boston-red-sox",
  ...DEFAULT_TEAM_LOOK,
  name: "Boston Red Sox",
  prompt: DEFAULT_FAN_CHANT_ACTION,
  primaryColor: "#ff2b2b",
  secondaryColor: "#001544",
  logoImage: "/brand/fan-chant/boston-red-sox.png",
  stadiumImage: "/fan-chant/red-sox-stands.jpg",
  jumbotronImage: "/fan-chant/red-sox-jumbotron.jpg",
  crowdImage: "/fan-chant/red-sox-hands.png",
  recordLabel: "Chant for the Sox",
  shareText: "Watch this Red Sox chant.",
  passwordHash: null,
  keepsPassword: true,
  timing: DEFAULT_FAN_CHANT_TIMING,
};

async function withBallpark(team: FanChantTeam): Promise<FanChantTeam> {
  if (team.id !== BOSTON_RED_SOX.id) return team;
  const retiredPrompt =
    team.prompt === "Let's go Red Sox" ||
    team.prompt === "Submit your chant idea for the upcoming Yankees rivalry. Chant, sing, or say it.";
  const next = {
    ...team,
    prompt: retiredPrompt ? DEFAULT_FAN_CHANT_ACTION : team.prompt,
    stadiumImage: team.stadiumImage === DEFAULT_TEAM_LOOK.stadiumImage ? BOSTON_RED_SOX.stadiumImage : team.stadiumImage,
    jumbotronImage: team.jumbotronImage === DEFAULT_TEAM_LOOK.jumbotronImage ? BOSTON_RED_SOX.jumbotronImage : team.jumbotronImage,
    crowdImage: team.crowdImage === DEFAULT_TEAM_LOOK.crowdImage ? BOSTON_RED_SOX.crowdImage : team.crowdImage,
    primaryColor: team.primaryColor === "#d53a36" ? BOSTON_RED_SOX.primaryColor : team.primaryColor,
    passwordHash: team.keepsPassword ? team.passwordHash : null,
    keepsPassword: true,
  };
  if (
    next.prompt !== team.prompt ||
    next.stadiumImage !== team.stadiumImage ||
    next.jumbotronImage !== team.jumbotronImage ||
    next.crowdImage !== team.crowdImage ||
    next.primaryColor !== team.primaryColor ||
    next.passwordHash !== team.passwordHash ||
    next.keepsPassword !== team.keepsPassword
  ) {
    await writeJson(`${TEAM_DIR}/${next.id}.json`, next);
  }
  return next;
}

export async function readTeam(id: string): Promise<FanChantTeam | null> {
  const slug = teamSlug(id);
  if (!slug) return null;
  const saved = normalizeTeam(await readJson(`${TEAM_DIR}/${slug}.json`), slug);
  if (saved) return withBallpark(saved);
  if (slug === BOSTON_RED_SOX.id) {
    await writeJson(`${TEAM_DIR}/${slug}.json`, BOSTON_RED_SOX);
    return BOSTON_RED_SOX;
  }
  if (slug !== FAN_CHANT_TEAM_ID) return null;
  const state = await readStateBits();
  const team: FanChantTeam = {
    id: FAN_CHANT_TEAM_ID,
    ...DEFAULT_TEAM_LOOK,
    shareText: state.shareText,
    passwordHash: state.passwordHash,
    timing: state.timing,
  };
  await writeJson(`${TEAM_DIR}/${team.id}.json`, team);
  return team;
}

export async function listTeams(): Promise<FanChantTeam[]> {
  await readTeam(FAN_CHANT_TEAM_ID);
  await readTeam(BOSTON_RED_SOX.id);
  const ids = await listIds(TEAM_DIR);
  const teams = await Promise.all(ids.map((id) => readTeam(id)));
  return teams
    .filter((team): team is FanChantTeam => Boolean(team))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function saveTeam(input: Partial<FanChantTeam> & { id: string }, passwordHash?: string | null): Promise<FanChantTeam> {
  const id = teamSlug(input.id);
  if (!id) throw new Error("A team needs a short link, like mariners.");
  const current = (await readTeam(id)) ?? {
    id,
    ...DEFAULT_TEAM_LOOK,
    name: text(input.name, 60) || id,
    shareText: DEFAULT_FAN_CHANT_SHARE,
    permissionText: "",
    consentText: "",
    passwordHash: null,
    timing: DEFAULT_FAN_CHANT_TIMING,
  };
  const next = normalizeTeam(
    { ...current, ...input, id, updatedAt: new Date().toISOString(), passwordHash: passwordHash === undefined ? current.passwordHash : passwordHash },
    id
  );
  if (!next) throw new Error("That team could not be saved.");
  await writeJson(`${TEAM_DIR}/${next.id}.json`, next);
  return next;
}

export async function listCampaigns(teamId: string): Promise<FanChantCampaign[]> {
  const team = teamSlug(teamId);
  const ids = await listIds(CAMPAIGN_DIR);
  const rows = await Promise.all(ids.map(async (id) => normalizeCampaign(await readJson(`${CAMPAIGN_DIR}/${id}.json`))));
  return rows
    .filter((item): item is FanChantCampaign => Boolean(item && item.teamId === team))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function readCampaign(id: string): Promise<FanChantCampaign | null> {
  const key = typeof id === "string" ? id.trim() : "";
  if (!key) return null;
  return normalizeCampaign(await readJson(`${CAMPAIGN_DIR}/${key}.json`));
}

export async function saveCampaign(input: Partial<FanChantCampaign> & { teamId: string; name: string }): Promise<FanChantCampaign> {
  const teamId = teamSlug(input.teamId);
  const team = await readTeam(teamId);
  if (!team) throw new Error("That team does not exist.");
  const slug = teamSlug(input.slug || input.name);
  if (!slug) throw new Error("A campaign needs a short link.");
  const existing = input.id ? await readCampaign(input.id) : null;
  if (existing && existing.teamId !== teamId) throw new Error("That campaign belongs to another team.");
  const siblings = await listCampaigns(teamId);
  if (siblings.some((item) => item.slug === slug && item.id !== existing?.id)) {
    throw new Error("This team already has a campaign with that link.");
  }
  const campaign = normalizeCampaign({
    ...existing,
    ...input,
    id: existing?.id ?? crypto.randomUUID(),
    teamId,
    slug,
  });
  if (!campaign) throw new Error("That campaign could not be saved.");
  await writeJson(`${CAMPAIGN_DIR}/${campaign.id}.json`, campaign);
  return campaign;
}

export async function resolveGarden(teamId: string, campaignKey = ""): Promise<{
  team: FanChantTeam;
  campaign: FanChantCampaign | null;
  garden: PublicGarden;
  timing: FanChantTiming;
  shareText: string;
} | null> {
  const team = await readTeam(teamId);
  if (!team) return null;
  let campaign: FanChantCampaign | null = null;
  const key = campaignKey.trim();
  if (key) {
    const byId = await readCampaign(key);
    if (byId && byId.teamId === team.id) campaign = byId;
    else {
      const matches = await listCampaigns(team.id);
      campaign = matches.find((item) => item.slug === teamSlug(key) || item.id === key) ?? null;
    }
  }
  const timing = {
    ...team.timing,
    recordSeconds: campaign?.recordSeconds ?? team.timing.recordSeconds,
  };
  return {
    team,
    campaign,
    garden: publicGarden(team, campaign),
    timing,
    shareText: team.shareText,
  };
}

export function submissionAllowed(campaign: FanChantCampaign | null, now = Date.now()): boolean {
  if (!campaign) return true;
  return campaignIsOpen(campaign, now);
}
