import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { readPasswordHash } from "./store";

export const FAN_CHANT_COOKIE = "fan_chant_demo";
export const DEFAULT_FAN_CHANT_PASSWORD = "fan-chant";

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

function tokenFor(secret: string): string {
  return createHmac("sha256", secret).update("fan-chant-demo").digest("hex");
}

export async function expectedDemoToken(): Promise<string> {
  const hash = await readPasswordHash();
  return tokenFor(hash ?? DEFAULT_FAN_CHANT_PASSWORD);
}

export async function passwordMatches(password: string): Promise<boolean> {
  const hash = await readPasswordHash();
  if (hash) return verifyFanChantPassword(password, hash);
  return password === DEFAULT_FAN_CHANT_PASSWORD;
}

export async function demoUnlocked(): Promise<boolean> {
  const token = (await cookies()).get(FAN_CHANT_COOKIE)?.value;
  if (!token) return false;
  return token === (await expectedDemoToken());
}

export function demoCookieOptions(token: string) {
  return {
    name: FAN_CHANT_COOKIE,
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
