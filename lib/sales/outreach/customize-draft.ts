import { z } from "zod";
import { callStructured } from "@/lib/sales/openai/client";
import { CONFERENCE_SENT_EXAMPLE } from "@/lib/sales/outreach/conference-voice";
import { SPORTS_VOICE_REFERENCE_EMAILS } from "@/lib/sales/outreach/sports-voice";
import { contactGreetingName } from "@/lib/sales/dedupe";
import { stripEmailSignature } from "@/lib/sales/outreach/signature";
import { draftToPlainText, coalesceDraftBody, coalesceDraftSubject } from "@/lib/sales/outreach/email-body-format";
import { contactRoleDescription, fallbackRoleDescription } from "@/lib/sales/contacts/role-description";
import type { QueueItemDetail } from "@/lib/sales/types";

const CustomizeDraftSchema = z.object({
  subject: z.string(),
  body: z.string(),
});

const CONFERENCE_VOICE = `--- CONFERENCE EXAMPLE (sent) ---\n${CONFERENCE_SENT_EXAMPLE}`;

export function looksLikeGenericTemplateDraft(body: string): boolean {
  const plain = draftToPlainText(body);
  return (
    /I thought it might be a unique fit for/i.test(plain) ||
    /opening session, closing experience, or interactive general session/i.test(plain) ||
    /a participatory musical experience where the audience becomes the choir/i.test(plain)
  );
}

export function draftNamesWrongOrganization(body: string, organizationName: string): boolean {
  const plain = draftToPlainText(body);
  if (!plain.trim()) return false;
  const org = organizationName.trim();
  if (!org) return false;
  if (new RegExp(org.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").test(plain)) return false;
  return /With (Pacific Northwest Ballet|the Seahawks|ETHDenver|NAHQ)/i.test(plain);
}

/** First-pass templates that still leak CRM slugs or doubled articles. */
export function draftNeedsTemplateRedraft(body: string, subject: string): boolean {
  const plain = draftToPlainText(body);
  const sub = subject || "";
  return (
    /^With .+\s+—\s+/m.test(plain) ||
    /so the the /i.test(plain) ||
    /Crowdsource Choir \+ the annual /i.test(sub) ||
    /for the annual conference/i.test(plain) ||
    /ballpark ritual|shared-creation anthem/i.test(plain)
  );
}

/**
 * Full rewrite in Joel's sent-mail voice, customized to this org + contact + event.
 * Saves as edited copy later — this function does not send or write to the DB.
 */
export async function customizeOutreachDraft(input: {
  detail: QueueItemDetail;
  sentExamples: string;
}): Promise<{ subject: string; body: string }> {
  const { detail, sentExamples } = input;
  const contact = detail.contact;
  const firstName = contactGreetingName(contact);
  const roleTitle = contact?.roleTitle ?? null;
  const roleBlurb = contactRoleDescription(contact) ?? fallbackRoleDescription(roleTitle, contact?.email);
  const currentSubject = coalesceDraftSubject(detail.draft?.editedSubject, detail.draft?.aiSubject);
  const currentBody = draftToPlainText(
    coalesceDraftBody(detail.draft?.editedBody, detail.draft?.aiBody)
  );
  const findings = (detail.findings ?? [])
    .slice(0, 8)
    .map((f) => `- ${f.claimType}: ${f.claimText}`)
    .join("\n");
  const brief = detail.brief?.summary?.trim() || "";

  const result = await callStructured({
    schema: CustomizeDraftSchema,
    schemaName: "customize_draft",
    systemPrompt: `You rewrite cold outreach for Joel DeJong / Crowdsource Choir so each email is specific to THIS organization, THIS event, and THIS person's role. Return only subject + body. Never send.

Voice — copy the SENT EMAILS and examples below, not the older "I hope you're doing well" template.
- Sports / teams: follow the SPORTS EXAMPLES. Do not use the Boston conference story.
- Conferences and other client gatherings: follow the CONFERENCE EXAMPLE. Keep the Boston proof, the 30-second clip, and "Are you the right person to connect with about this?" Change the greeting name, the event, and the two middle paragraphs so they belong to THIS conference. Do not invent dates, attendance, or themes the findings do not state.
- Open with Hi {first name}, or Hi there for a general inbox.
- Do not include the American Songwriter signature. Do not mention attachments or pricing.
- No "synergies", "excited to connect", "leverage", "game-changer", or "schedule a quick call."

${sentExamples ? `REAL SENT EMAILS (prefer this voice when it conflicts with older templates):\n${sentExamples}\n` : ""}
${SPORTS_VOICE_REFERENCE_EMAILS}

${CONFERENCE_VOICE}`,
    userContent: [
      `Organization: ${detail.organization.name}`,
      `Opportunity / event: ${detail.opportunity.title}`,
      `Contact: ${firstName === "there" ? "general inbox" : firstName} — ${roleTitle ?? "unknown role"}`,
      `What this person does: ${roleBlurb}`,
      brief ? `Brief:\n${brief}` : "Brief: (none)",
      findings ? `Findings (only use what's here):\n${findings}` : "Findings: (none)",
      `Current subject:\n${currentSubject}`,
      `Current body:\n${stripEmailSignature(currentBody)}`,
    ].join("\n\n"),
  });

  return {
    subject: result.parsed.subject.trim(),
    body: stripEmailSignature(result.parsed.body.trim()),
  };
}
