import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { sessionSecret } from "@/lib/operators/session";

export const FAN_CHANT_DEVICE_COOKIE = "fan_chant_phone";

function deviceSecret(): string {
  return sessionSecret() || "fan-chant-phone";
}

export function signFanDevice(id: string): string {
  const mac = createHmac("sha256", deviceSecret()).update(id).digest("hex");
  return `${id}.${mac}`;
}

export function readFanDevice(token: string | undefined): string {
  if (!token) return "";
  const dot = token.lastIndexOf(".");
  if (dot < 0) return "";
  const id = token.slice(0, dot);
  const mac = token.slice(dot + 1);
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(id) || !/^[a-f0-9]{64}$/.test(mac)) return "";
  const expected = createHmac("sha256", deviceSecret()).update(id).digest("hex");
  const left = Buffer.from(mac);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return "";
  return id;
}

export function mintFanDevice(): string {
  return signFanDevice(`ph${randomBytes(8).toString("hex")}`);
}

/** The phone id behind a heart. A request cannot supply a different one. */
export async function ensureFanDevice(): Promise<string> {
  const jar = await cookies();
  const current = readFanDevice(jar.get(FAN_CHANT_DEVICE_COOKIE)?.value);
  if (current) return current;
  const token = mintFanDevice();
  jar.set(FAN_CHANT_DEVICE_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return readFanDevice(token);
}
