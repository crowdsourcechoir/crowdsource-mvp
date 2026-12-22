import { normalizeMarketingEmail } from "../ids";

export function marketingKillSwitch(): string | null {
  if (process.env.MARKETING_SENDS_ENABLED === "false") {
    return "Marketing sends are off (MARKETING_SENDS_ENABLED=false). Nothing was mailed.";
  }
  return null;
}

export function checkTestSend(input: {
  to: string;
  fromEmail: string;
  resendConfigured: boolean;
}): { ok: true; to: string } | { ok: false; error: string } {
  const killed = marketingKillSwitch();
  if (killed) return { ok: false, error: killed };
  if (!input.resendConfigured) {
    return { ok: false, error: "RESEND_API_KEY is missing. Nothing was mailed." };
  }
  const to = normalizeMarketingEmail(input.to);
  if (!to) return { ok: false, error: "Enter a real address in Test send to." };
  if (!input.fromEmail.trim()) {
    return { ok: false, error: "Set a from address in Settings → Marketing. Nothing was mailed." };
  }
  return { ok: true, to };
}

/** Resend when marketing delivery is ready. Otherwise the connected Google account, when that sending switch is on. */
export function chooseTestTransport(input: {
  to: string;
  fromEmail: string;
  resendConfigured: boolean;
  gmailSendsEnabled: boolean;
}): { ok: true; to: string; transport: "resend" | "gmail" } | { ok: false; error: string } {
  const to = normalizeMarketingEmail(input.to);
  if (!to) return { ok: false, error: "Enter a real address in Test send to." };
  const killed = marketingKillSwitch();
  if (!killed && input.resendConfigured && input.fromEmail.trim()) {
    return { ok: true, to, transport: "resend" };
  }
  if (input.gmailSendsEnabled) return { ok: true, to, transport: "gmail" };
  if (killed) return { ok: false, error: killed };
  if (!input.resendConfigured) {
    return {
      ok: false,
      error: "RESEND_API_KEY is missing, and sending is off in Settings → Google connections. Nothing was mailed.",
    };
  }
  return {
    ok: false,
    error: "Set a from address in Settings → Marketing, or turn sending on in Settings → Google connections. Nothing was mailed.",
  };
}

export function checkListSend(input: {
  confirmPhrase: string;
  sendsEnabled: boolean;
  fromEmail: string;
  physicalAddress: string;
  companyName: string;
  segmentId: string | null;
  resendConfigured: boolean;
  unsubscribeSecret: string;
}): { ok: true } | { ok: false; error: string } {
  const killed = marketingKillSwitch();
  if (killed) return { ok: false, error: killed };
  if (input.confirmPhrase.trim().toUpperCase() !== "SEND") {
    return { ok: false, error: "Type SEND to mail the list. Nothing was mailed." };
  }
  if (!input.sendsEnabled) {
    return { ok: false, error: "Sends are paused in Settings → Marketing. Nothing was mailed." };
  }
  if (!input.resendConfigured) {
    return { ok: false, error: "RESEND_API_KEY is missing. Nothing was mailed." };
  }
  if (!input.unsubscribeSecret.trim()) {
    return { ok: false, error: "Set MARKETING_UNSUBSCRIBE_SECRET before mailing the list. Nothing was mailed." };
  }
  const fromProblem = listFromProblem(input.fromEmail, null);
  if (fromProblem) return { ok: false, error: fromProblem };
  if (!input.physicalAddress.trim() || !input.companyName.trim()) {
    return { ok: false, error: "Add a company name and physical address in Settings → Marketing. Nothing was mailed." };
  }
  if (!input.segmentId) {
    return { ok: false, error: "Choose a segment before mailing the list. Nothing was mailed." };
  }
  return { ok: true };
}

/** A list send needs a real From address. Reply-to may be empty; a non-empty one must also be an address. */
export function listFromProblem(fromEmail: string, replyTo: string | null | undefined): string | null {
  if (!normalizeMarketingEmail(fromEmail)) {
    return "From email must be a full address, like hello@crowdsourcechoir.com. Nothing was mailed.";
  }
  const reply = replyTo?.trim() ?? "";
  if (reply && !normalizeMarketingEmail(reply)) {
    return "Reply-to must be a full email address. Nothing was mailed.";
  }
  return null;
}

/** Resend rejected the sender itself, so retrying the rest of the list will not help. */
export function blocksWholeSend(error: string | null | undefined): boolean {
  if (!error) return false;
  return /from address|invalid `?from|not a valid email|sender domain|domain is not verified|not verified|reply-to|reply_to/i.test(error);
}

/**
 * Domain-not-verified notices saved before sends recorded lastErrorAt.
 * Those are the failure from before crowdsourcechoir.com verified.
 * A later failure includes lastErrorAt and stays visible.
 */
export function staleDomainError(stats: { lastError?: unknown; lastErrorAt?: unknown } | null | undefined): boolean {
  if (!stats || typeof stats.lastError !== "string") return false;
  if (typeof stats.lastErrorAt === "string" && stats.lastErrorAt.trim()) return false;
  return /domain\s+\S+\s+is not verified/i.test(stats.lastError);
}

/** A failure that can be tried again without burning the rest of the list. */
export function transientSendError(error: string | null | undefined): boolean {
  if (!error) return false;
  return /429|rate limit|too many requests|timeout|temporar|quota|rejected the message|rejected the batch|network|econnreset|fetch failed|\b50[023]\b|try again/i.test(
    error
  );
}

/** Resend will not accept more mail until the quota window resets. */
export function quotaExceeded(error: string | null | undefined): boolean {
  if (!error) return false;
  return /quota|daily limit|monthly limit|daily_quota|monthly_quota/i.test(error);
}

/** A failed row can be mailed again. A bad address or a missing subscription stays failed. */
export function retryableFailure(error: string | null | undefined): boolean {
  if (!error?.trim()) return true;
  if (/missing subscription|unresolved personalization|invalid.*(?:email|to)|not a valid|suppress|unsubscribed|bounced|complaint/i.test(error)) return false;
  return true;
}

/** Resend accepted the request, then failed the message. Those people did not get the email. */
export function resendEventFailed(lastEvent: string | null | undefined): boolean {
  return lastEvent === "failed";
}

/** A later Resend event means this address already left Resend for this campaign. */
export function resendEventMailed(lastEvent: string | null | undefined): boolean {
  return lastEvent === "sent" || lastEvent === "delivered" || lastEvent === "opened" || lastEvent === "clicked" || lastEvent === "delivery_delayed" || lastEvent === "bounced" || lastEvent === "complained";
}

export function auditSendableHtml(html: string): string | null {
  if (/src=["']http:\/\//i.test(html)) {
    return "An image uses http://. Use an https image. Nothing was mailed.";
  }
  return null;
}
