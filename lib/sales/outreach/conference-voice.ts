/**
 * Conference cold email, taken from the ANA Creator Marketing note Joel sent.
 * The Boston proof, the singing clip, and the closing ask stay fixed.
 * A new draft fills the event, the community, and the two middle paragraphs.
 * After a send, other people at that organization do not get this default —
 * they get that sent email with only the greeting name changed.
 */

export const BOSTON_PROOF =
  "I just got back from Boston, where we brought this experience to a conference of 2,000+ educators, creating an hour-long show with four original songs, culminating in the world premiere of their crowdsourced anthem.";

export const SINGING_CLIP_MARKDOWN =
  "[Here's a 30-second clip of everyone singing it.](https://youtube.com/shorts/xihYC2S7Fp0?feature=share)";

export const CONFERENCE_ASK = "Are you the right person to connect with about this?";

export const CONFERENCE_BODY_TEMPLATE = `Hi {{contact_first_name}},

I'm reaching out to explore bringing [Crowdsource Choir](https://www.crowdsourcechoir.com/) to {{event_phrase}}.

{{opening_reason}}

{{fit_reason}}

${BOSTON_PROOF}

${SINGING_CLIP_MARKDOWN}

I'd love to explore how we might create an undeniable moment of collective creativity for {{community_phrase}}, potentially as a closing experience for the conference.

${CONFERENCE_ASK}

Best,

Joel`;

/** Real send, used as the voice example for conference rewrites. */
export const CONFERENCE_SENT_EXAMPLE = `Subject: Crowdsource Choir + ANA Creator Marketing Conference

Hi Leah,

I'm reaching out to explore bringing [Crowdsource Choir](https://www.crowdsourcechoir.com/) to the ANA Creator Marketing Conference in Las Vegas this March.

So much of our work is about turning audiences into creators, which feels particularly relevant to the conversations you'll be having at this year's conference.

Imagine inviting attendees to share their ideas, perspectives, and predictions about the future of creator marketing through an online Creator Marketing Song Garden in advance of the conference. We'd turn those contributions into an original anthem that everyone sings together in a signature live experience.

${BOSTON_PROOF}

${SINGING_CLIP_MARKDOWN}

I'd love to explore how we might create an undeniable moment of collective creativity for the ANA community, potentially as a closing experience for the conference.

${CONFERENCE_ASK}

Best,

Joel`;

export const CONFERENCE_FILL_PROMPT = `You fill in three fields (subject, openingReason, fitReason) inside a fixed conference email. You do not write the greeting, the Boston story, the video link, the closing ask, or the sign-off.

Match this sent email. Only the greeting name, the event, and the two middle paragraphs change from one conference to the next:

${CONFERENCE_SENT_EXAMPLE}

--- YOUR THREE FIELDS ---
- subject: "Crowdsource Choir + {Event Name}" (plus sign, not "for the"). Never a question mark or exclamation point.
- openingReason: the paragraph right after the "I'm reaching out" line. One or two sentences on why this work belongs at THIS conference. Name the event. Do not introduce Joel. Do not say "I hope you're doing well."
- fitReason: the "Imagine inviting attendees..." paragraph. A Song Garden before the conference, contributions turned into an original anthem everyone sings in a signature live experience. Use the conference's theme only when the findings state it. One paragraph.

Rules:
- Do not repeat the Boston story, the video, or "Are you the right person."
- Do not invent attendance, dates, or themes the findings do not state.
- No "synergies", "excited to connect", "leverage", "game-changer", or "I'd love to schedule a quick call."
- Never write citation markers inside openingReason or fitReason.`;

export function eventPhrase(event: string): string {
  const trimmed = event.trim();
  if (!trimmed) return "this conference";
  return /^the\s/i.test(trimmed) ? trimmed : `the ${trimmed}`;
}

export function communityPhrase(organizationName: string): string {
  const org = organizationName.trim();
  if (!org) return "this community";
  return /^the\s/i.test(org) ? `${org} community` : `the ${org} community`;
}

export function isConferenceOutreach(input: {
  title?: string | null;
  eventOrInitiativeName?: string | null;
}): boolean {
  const text = `${input.title ?? ""} ${input.eventOrInitiativeName ?? ""}`;
  if (/\b(seahawks|sounders|kraken|mariners|athletics|gala|fundrais)\b/i.test(text)) return false;
  return /\b(conference|summit|convention|congress|symposium)\b/i.test(text);
}

export function buildConferenceDefaultEmail(input: {
  firstName: string;
  event: string;
  organizationName: string;
  openingReason?: string | null;
  fitReason?: string | null;
}): { subject: string; body: string } {
  const first = input.firstName.trim() || "there";
  const event = input.event.trim() || input.organizationName.trim() || "this conference";
  const phrase = eventPhrase(event);
  const opening =
    input.openingReason?.trim() ||
    `So much of our work is about turning audiences into creators, which feels particularly relevant to the conversations you'll be having at ${phrase}.`;
  const fit =
    input.fitReason?.trim() ||
    "Imagine inviting attendees to share their ideas, perspectives, and predictions through an online Song Garden in advance of the conference. We'd turn those contributions into an original anthem that everyone sings together in a signature live experience.";
  const body = CONFERENCE_BODY_TEMPLATE.replaceAll("{{contact_first_name}}", first)
    .replaceAll("{{event_phrase}}", phrase)
    .replaceAll("{{community_phrase}}", communityPhrase(input.organizationName))
    .replaceAll("{{opening_reason}}", opening)
    .replaceAll("{{fit_reason}}", fit);
  return { subject: `Crowdsource Choir + ${event}`, body };
}
