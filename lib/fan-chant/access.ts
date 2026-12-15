import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { signedInOwner } from "@/lib/operators/current";
import { FAN_CHANT_TEAM_ID, teamSlug } from "./logic";
import { readTeam } from "./teams";

export const FAN_CHANT_COOKIE = "fan_chant_demo";
export const DEFAULT_FAN_CHANT_PASSWORD = "fan-chant";

export function fanChantCookieName(teamId: string): string {
  const slug = teamSlug(teamId) || FAN_CHANT_TEAM_ID;
  if (slug === FAN_CHANT_TEAM_ID) return FAN_CHANT_COOKIE;
  return `fan_chant_${slug.replace(/-/g, "_")}`;
}

export function hashFanChantPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyFanChantPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const next = scryptSync(password, salt, 32);
  const prev = Buffer.from(hash, "hex");
  if (next.length !== prev.length) return false;
  return timingSafeEqual(next, prev);
}

function tokenFor(secret: string, teamId: string): string {
  const message = teamId === FAN_CHANT_TEAM_ID ? "fan-chant-demo" : `fan-chant-demo:${teamId}`;
  return createHmac("sha256", secret).update(message).digest("hex");
}

/** A password is for a protected demo. A garden with no password opens on the video. */
export async function gardenHasPassword(teamId = FAN_CHANT_TEAM_ID): Promise<boolean> {
  const slug = teamSlug(teamId) || FAN_CHANT_TEAM_ID;
  const team = await readTeam(slug);
  if (!team) return true;
  if (team.passwordHash) return true;
  return slug === FAN_CHANT_TEAM_ID;
}

export async function expectedDemoToken(teamId = FAN_CHANT_TEAM_ID): Promise<string | null> {
  const slug = teamSlug(teamId) || FAN_CHANT_TEAM_ID;
  const team = await readTeam(slug);
  if (!team) return null;
  const secret = team.passwordHash ?? (slug === FAN_CHANT_TEAM_ID ? DEFAULT_FAN_CHANT_PASSWORD : null);
  if (!secret) return null;
  return tokenFor(secret, slug);
}

export async function passwordMatches(password: string, teamId = FAN_CHANT_TEAM_ID): Promise<boolean> {
  const team = await readTeam(teamId);
  if (!team) return false;
  if (team.passwordHash) return verifyFanChantPassword(password, team.passwordHash);
  if (team.id === FAN_CHANT_TEAM_ID) return password === DEFAULT_FAN_CHANT_PASSWORD;
  return false;
}

export async function gardenOpen(teamId = FAN_CHANT_TEAM_ID): Promise<boolean> {
  return (await signedInOwner()) || (await demoUnlocked(teamId));
}

export function gardenLocked() {
  return NextResponse.json({ error: "This garden is locked." }, { status: 401 });
}

export async function demoUnlocked(teamId = FAN_CHANT_TEAM_ID): Promise<boolean> {
  const slug = teamSlug(teamId) || FAN_CHANT_TEAM_ID;
  if (!(await gardenHasPassword(slug))) return true;
  const token = (await cookies()).get(fanChantCookieName(slug))?.value;
  const expected = await expectedDemoToken(slug);
  if (!token || !expected) return false;
  return token === expected;
}

export function demoCookieOptions(token: string, teamId = FAN_CHANT_TEAM_ID) {
  return {
    name: fanChantCookieName(teamId),
    value: token,
    options: {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    },
  };
}
