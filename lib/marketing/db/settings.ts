import { mergeMarketingSettings } from "../settings-identity";
import { DEFAULT_MARKETING_SETTINGS, type MarketingSettings } from "../types";
import { marketingDb } from "./client";
import { MarketingDbError, raiseDb } from "./errors";

type SettingsRow = {
  sends_enabled: boolean;
  from_name: string;
  from_email: string;
  reply_to: string | null;
  physical_address: string;
  company_name: string;
  ingest_secret: string | null;
};

function rowToSettings(row: SettingsRow): MarketingSettings {
  return {
    sendsEnabled: row.sends_enabled,
    fromName: row.from_name || DEFAULT_MARKETING_SETTINGS.fromName,
    fromEmail: row.from_email ?? "",
    replyTo: row.reply_to,
    physicalAddress: row.physical_address ?? "",
    companyName: row.company_name || DEFAULT_MARKETING_SETTINGS.companyName,
    ingestSecret: row.ingest_secret,
  };
}

export async function getMarketingSettings(): Promise<MarketingSettings> {
  const db = marketingDb();
  const { data, error } = await db.from("marketing_settings").select("*").eq("singleton", true).maybeSingle();
  raiseDb(error);
  if (!data) {
    const { data: created, error: insertError } = await db
      .from("marketing_settings")
      .insert({
        singleton: true,
        sends_enabled: false,
        from_name: DEFAULT_MARKETING_SETTINGS.fromName,
        from_email: "",
        company_name: DEFAULT_MARKETING_SETTINGS.companyName,
        physical_address: "",
      })
      .select("*")
      .single();
    raiseDb(insertError);
    return rowToSettings(created as SettingsRow);
  }
  return rowToSettings(data as SettingsRow);
}

async function fillEmptyDraftIdentity(settings: MarketingSettings): Promise<void> {
  const db = marketingDb();
  const { data, error } = await db
    .from("campaign_sends")
    .select("id, from_name, from_email, reply_to, status")
    .in("status", ["draft", "ready"]);
  raiseDb(error);
  for (const row of (data ?? []) as Array<{
    id: string;
    from_name: string | null;
    from_email: string | null;
    reply_to: string | null;
  }>) {
    const patch: Record<string, unknown> = {};
    if (!(row.from_email ?? "").trim() && settings.fromEmail.trim()) patch.from_email = settings.fromEmail.trim();
    if (!(row.from_name ?? "").trim() && settings.fromName.trim()) patch.from_name = settings.fromName.trim();
    if (!(row.reply_to ?? "").trim() && settings.replyTo) patch.reply_to = settings.replyTo;
    if (!Object.keys(patch).length) continue;
    patch.updated_at = new Date().toISOString();
    const { error: updateError } = await db.from("campaign_sends").update(patch).eq("id", row.id);
    raiseDb(updateError);
  }
}

export async function updateMarketingSettings(patch: Partial<MarketingSettings>): Promise<MarketingSettings> {
  const current = await getMarketingSettings();
  const next = mergeMarketingSettings(current, patch);
  const db = marketingDb();
  const { data, error } = await db
    .from("marketing_settings")
    .update({
      sends_enabled: next.sendsEnabled,
      from_name: next.fromName,
      from_email: next.fromEmail,
      reply_to: next.replyTo,
      physical_address: next.physicalAddress,
      company_name: next.companyName,
      ingest_secret: next.ingestSecret,
      updated_at: new Date().toISOString(),
    })
    .eq("singleton", true)
    .select("*")
    .maybeSingle();
  raiseDb(error);
  if (!data) throw new MarketingDbError("Marketing settings were not saved.", 500);
  const saved = rowToSettings(data as SettingsRow);
  await fillEmptyDraftIdentity(saved);
  return saved;
}
