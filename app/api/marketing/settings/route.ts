import { NextResponse } from "next/server";
import { withMarketingAuth } from "@/lib/marketing/auth";
import { audienceTotals } from "@/lib/marketing/db/people";
import { listCampaignsWithEmails } from "@/lib/marketing/db/campaigns";
import { getMarketingSettings, updateMarketingSettings } from "@/lib/marketing/db/settings";
import { resendHoursOf } from "@/lib/marketing/send/non-openers";
import type { MarketingSettings } from "@/lib/marketing/types";
import { readWorkspaceSettings, writeWorkspaceSettings } from "@/lib/settings/store";

export const dynamic = "force-dynamic";

const NO_STORE = { headers: { "Cache-Control": "private, no-store" } };

export async function GET() {
  return withMarketingAuth(async () => {
    const [settings, totals, campaigns, workspace] = await Promise.all([
      getMarketingSettings(),
      audienceTotals(),
      listCampaignsWithEmails(),
      readWorkspaceSettings(),
    ]);
    return NextResponse.json({
      settings,
      resendHours: resendHoursOf(workspace.settings.marketingResendHours),
      resendConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
      envSendsEnabled: process.env.MARKETING_SENDS_ENABLED !== "false",
      error: null,
      totals: {
        people: totals.all,
        subscribed: totals.subscribed,
        campaigns: campaigns.campaigns.length,
        emailsSent: campaigns.emails.filter((email) => email.status === "sent").length,
      },
    }, NO_STORE);
  });
}

export async function PATCH(request: Request) {
  return withMarketingAuth(async () => {
    const body = (await request.json().catch(() => null)) as (Partial<MarketingSettings> & { resendHours?: unknown }) | null;
    if (!body) return NextResponse.json({ error: "Invalid body" }, { status: 400, ...NO_STORE });
    const settings = await updateMarketingSettings(body);
    let resendHours = resendHoursOf((await readWorkspaceSettings()).settings.marketingResendHours);
    let warning: string | null = null;
    if (body.resendHours === null || body.resendHours === 24 || body.resendHours === 48 || body.resendHours === 72) {
      const written = await writeWorkspaceSettings({ marketingResendHours: body.resendHours });
      if (!written.persisted) {
        warning = written.error ?? "From identity saved. The resend delay could not be saved.";
      } else {
        resendHours = resendHoursOf(written.settings.marketingResendHours);
      }
    }
    return NextResponse.json({ settings, resendHours, warning }, NO_STORE);
  });
}
