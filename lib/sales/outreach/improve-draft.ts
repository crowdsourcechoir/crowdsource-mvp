import { z } from "zod";
import { callStructured } from "@/lib/sales/openai/client";
import { CONFERENCE_SENT_EXAMPLE } from "@/lib/sales/outreach/conference-voice";
import { SPORTS_VOICE_REFERENCE_EMAILS } from "@/lib/sales/outreach/sports-voice";
import { stripEmailSignature } from "@/lib/sales/outreach/signature";

const ImproveDraftSchema = z.object({
  subject: z.string(),
  body: z.string(),
});

const CONFERENCE_VOICE = `--- CONFERENCE EXAMPLE (sent) ---\n${CONFERENCE_SENT_EXAMPLE}`;

/**
 * Rewrite a queue draft in Joel's sent-email voice. Does not send.
 */
export async function improveOutreachDraft(input: {
  subject: string;
  body: string;
  contactFirstName: string;
  contactRoleTitle: string | null;
  organizationName: string;
  opportunityTitle: string;
  initiativeHint?: "sports" | "conference" | "unknown";
}): Promise<{ subject: string; body: string }> {
  const hint =
    input.initiativeHint === "sports"
      ? "This is sports / fan-culture outreach. Prefer the SPORTS examples (belonging, game-day, season-long participation)."
      : input.initiativeHint === "conference"
        ? "This is conference / association outreach. Follow the conference example: Boston proof, singing clip, and the same closing ask. Change the name, the event, and the two middle paragraphs."
        : "Infer sports vs conference from the organization and opportunity.";

  const result = await callStructured({
    schema: ImproveDraftSchema,
    schemaName: "improve_draft",
    systemPrompt: `You rewrite cold outreach emails for Joel DeJong / Crowdsource Choir so they match the voice of emails he has actually sent. Return only subject + body.

Voice rules from Joel's real sends:
- First person, plain, warm, not salesy. No "synergies", "excited to connect", "leverage", "game-changer".
- Open with Hi {first name}. Do not invent personal facts.
- For sports: follow the SPORTS EXAMPLES (three possibilities, throughline, role-specific ask, website line, Best / Joel). Do not add the Boston story.
- For conferences: follow the CONFERENCE EXAMPLE. Keep the Boston proof, the video link, and "Are you the right person to connect with about this?" Swap the event and the two middle paragraphs.
- Never include the American Songwriter signature block. Do not add attachments or pricing.

${hint}

${SPORTS_VOICE_REFERENCE_EMAILS}

${CONFERENCE_VOICE}`,
    userContent: [
      `Organization: ${input.organizationName}`,
      `Opportunity: ${input.opportunityTitle}`,
      `Contact first name: ${input.contactFirstName}`,
      `Contact role: ${input.contactRoleTitle ?? "unknown"}`,
      `Current subject:\n${input.subject}`,
      `Current body:\n${stripEmailSignature(input.body)}`,
    ].join("\n\n"),
  });

  return {
    subject: result.parsed.subject.trim(),
    body: stripEmailSignature(result.parsed.body.trim()),
  };
}
