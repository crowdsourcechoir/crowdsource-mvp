import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  DEFAULT_FAN_CHANT_PASSWORD,
  demoCookieOptions,
  expectedDemoToken,
  hashFanChantPassword,
  passwordMatches,
} from "@/lib/fan-chant/access";
import { FAN_CHANT_TEAM_ID, fanChantShareFrom, fanChantTimingFrom, teamSlug } from "@/lib/fan-chant/logic";
import { readPasswordHash, readShareText, readTiming, writePasswordHash, writeShareText, writeTiming } from "@/lib/fan-chant/store";
import { signedInOwner } from "@/lib/operators/current";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await signedInOwner())) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  const hash = await readPasswordHash();
  const timing = await readTiming();
  const shareText = await readShareText();
  return NextResponse.json(
    { protected: true, custom: Boolean(hash), starter: hash ? null : DEFAULT_FAN_CHANT_PASSWORD, timing, shareText },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PATCH(request: Request) {
  if (!(await signedInOwner())) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as {
    password?: unknown;
    clear?: boolean;
    timing?: unknown;
    shareText?: unknown;
  };
  const timing = body.timing ? await writeTiming(fanChantTimingFrom(body.timing)) : undefined;
  const shareText = "shareText" in body ? await writeShareText(fanChantShareFrom(body.shareText)) : undefined;
  if (body.clear) {
    await writePasswordHash(null);
    return NextResponse.json({ custom: false, timing: timing ?? (await readTiming()), shareText: shareText ?? (await readShareText()) });
  }
  const password = typeof body.password === "string" ? body.password.trim() : "";
  if (password) {
    if (password.length < 4) {
      return NextResponse.json({ error: "Use at least 4 characters." }, { status: 400 });
    }
    await writePasswordHash(hashFanChantPassword(password));
    return NextResponse.json({ custom: true, timing: timing ?? (await readTiming()), shareText: shareText ?? (await readShareText()) });
  }
  if (timing || shareText) return NextResponse.json({ timing: timing ?? (await readTiming()), shareText: shareText ?? (await readShareText()) });
  return NextResponse.json({ error: "Use at least 4 characters." }, { status: 400 });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { password?: unknown; team?: unknown };
  const team = teamSlug(body.team) || FAN_CHANT_TEAM_ID;
  const password = typeof body.password === "string" ? body.password.trim() : "";
  if (!(await passwordMatches(password, team))) {
    return NextResponse.json({ error: "That password did not match." }, { status: 401 });
  }
  const token = await expectedDemoToken(team);
  if (!token) return NextResponse.json({ error: "That password did not match." }, { status: 401 });
  const cookie = demoCookieOptions(token, team);
  (await cookies()).set(cookie.name, cookie.value, cookie.options);
  return NextResponse.json({ ok: true });
}
