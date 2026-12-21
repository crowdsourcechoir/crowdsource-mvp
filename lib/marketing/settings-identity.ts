import type { MarketingEmail, MarketingSettings } from "./types";

function trimmed(value: string | null | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Apply a settings patch, trimming the From identity fields the operator types. */
export function mergeMarketingSettings(
  current: MarketingSettings,
  patch: Partial<MarketingSettings>
): MarketingSettings {
  const replyTo = patch.replyTo !== undefined ? trimmed(patch.replyTo) : current.replyTo;
  const ingestSecret = patch.ingestSecret !== undefined ? trimmed(patch.ingestSecret) : current.ingestSecret;
  return {
    sendsEnabled: typeof patch.sendsEnabled === "boolean" ? patch.sendsEnabled : current.sendsEnabled,
    fromName: patch.fromName !== undefined ? patch.fromName.trim() : current.fromName,
    fromEmail: patch.fromEmail !== undefined ? patch.fromEmail.trim() : current.fromEmail,
    replyTo: replyTo || null,
    physicalAddress: patch.physicalAddress !== undefined ? patch.physicalAddress.trim() : current.physicalAddress,
    companyName: patch.companyName !== undefined ? patch.companyName.trim() : current.companyName,
    ingestSecret: ingestSecret || null,
  };
}

/** Campaign From fields win when set; otherwise use Settings → Marketing. */
export function withSettingsIdentity<T extends Pick<MarketingEmail, "fromName" | "fromEmail" | "replyTo">>(
  email: T,
  settings: Pick<MarketingSettings, "fromName" | "fromEmail" | "replyTo"> | null | undefined
): T {
  if (!settings) return email;
  return {
    ...email,
    fromName: trimmed(email.fromName) || settings.fromName,
    fromEmail: trimmed(email.fromEmail) || settings.fromEmail,
    replyTo: trimmed(email.replyTo) || settings.replyTo,
  };
}
