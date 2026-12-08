import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  DEFAULT_FAN_CHANT_PASSWORD,
  demoCookieOptions,
  expectedDemoToken,
  hashFanChantPassword,
  passwordMatches,
} from "@/lib/fan-chant/access";
import { readPasswordHash, writePasswordHash } from "@/lib/fan-chant/store";
import { signedInOwner } from "@/lib/operators/current";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await signedInOwner())) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  const hash = await readPasswordHash();
  return NextResponse.json(
    { protected: true, custom: Boolean(hash), starter: hash ? null : DEFAULT_FAN_CHANT_PASSWORD },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PATCH(request: Request) {
  if (!(await signedInOwner())) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as { password?: unknown; clear?: boolean };
  if (body.clear) {
    await writePasswordHash(null);
    return NextResponse.json({ custom: false });
  }
  const password = typeof body.password === "string" ? body.password.trim() : "";
  if (password.length < 4) {
    return NextResponse.json({ error: "Use at least 4 characters." }, { status: 400 });
  }
  await writePasswordHash(hashFanChantPassword(password));
  return NextResponse.json({ custom: true });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { password?: unknown };
  const password = typeof body.password === "string" ? body.password : "";
  if (!(await passwordMatches(password))) {
    return NextResponse.json({ error: "That password did not match." }, { status: 401 });
  }
  const cookie = demoCookieOptions(await expectedDemoToken());
  (await cookies()).set(cookie.name, cookie.value, cookie.options);
  return NextResponse.json({ ok: true });
}
