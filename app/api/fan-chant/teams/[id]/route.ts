import { NextResponse } from "next/server";
import { hashFanChantPassword } from "@/lib/fan-chant/access";
import { FAN_CHANT_TEAM_ID, fanChantTimingFrom, teamSlug } from "@/lib/fan-chant/logic";
import { writePasswordHash, writeShareText, writeTiming } from "@/lib/fan-chant/store";
import { readTeam, saveTeam, teamForAdmin } from "@/lib/fan-chant/teams";
import { signedInOwner } from "@/lib/operators/current";

export const dynamic = "force-dynamic";

function text(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export async function PATCH(request: Request, context: { params: { id: string } }) {
  if (!(await signedInOwner())) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const id = teamSlug(context.params.id);
  const current = await readTeam(id);
  if (!current) return NextResponse.json({ error: "That team does not exist." }, { status: 404 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const password = text(body.password)?.trim();
  if (password !== undefined && password.length > 0 && password.length < 4) {
    return NextResponse.json({ error: "A team password needs at least 4 characters." }, { status: 400 });
  }
  const timing =
    body.countdownSeconds != null || body.recordSeconds != null
      ? fanChantTimingFrom({
          countdownSeconds: body.countdownSeconds ?? current.timing.countdownSeconds,
          recordSeconds: body.recordSeconds ?? current.timing.recordSeconds,
        })
      : undefined;
  try {
    const clearPassword = body.clearPassword === true;
    if (id === FAN_CHANT_TEAM_ID) {
      if (password) await writePasswordHash(hashFanChantPassword(password));
      else if (clearPassword) await writePasswordHash(null);
      if (timing) await writeTiming(timing);
      if (typeof body.shareText === "string") await writeShareText(body.shareText);
    }
    const team = await saveTeam(
      {
        ...current,
        name: text(body.name) ?? current.name,
        headline: text(body.headline) ?? current.headline,
        prompt: text(body.prompt) ?? current.prompt,
        permissionText: text(body.permissionText) ?? current.permissionText,
        consentText: text(body.consentText) ?? current.consentText,
        primaryColor: text(body.primaryColor) ?? current.primaryColor,
        secondaryColor: text(body.secondaryColor) ?? current.secondaryColor,
        stadiumImage: text(body.stadiumImage) ?? current.stadiumImage,
        jumbotronImage: text(body.jumbotronImage) ?? current.jumbotronImage,
        logoImage: text(body.logoImage) ?? current.logoImage,
        recordLabel: text(body.recordLabel) ?? current.recordLabel,
        sponsorName: text(body.sponsorName) ?? current.sponsorName,
        sponsorMark: text(body.sponsorMark) ?? current.sponsorMark,
        confirmation: text(body.confirmation) ?? current.confirmation,
        shareText: text(body.shareText) ?? current.shareText,
        timing: timing ?? current.timing,
        id,
      },
      clearPassword && id !== FAN_CHANT_TEAM_ID ? null : password && id !== FAN_CHANT_TEAM_ID ? hashFanChantPassword(password) : undefined
    );
    return NextResponse.json({ team: teamForAdmin(team) });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not save that team.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
