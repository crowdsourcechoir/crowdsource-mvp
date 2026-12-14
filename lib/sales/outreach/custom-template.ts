import { buildConferenceDefaultEmail } from "@/lib/sales/outreach/conference-voice";
import { classifyOutreachPersona, PERSONA_STRATEGIES } from "@/lib/sales/outreach/persona";
import { classifyQueueCategory, type QueueCategoryKey } from "@/lib/sales/queue/category";
import { classifySportsDoorway, sportsDoorwayAsk } from "@/lib/sales/outreach/sports-voice";

function isGenericEventLabel(label: string): boolean {
  return /^(the\s+)?(annual\s+)?(conference|meeting|event|gathering|summit)$/i.test(label.trim());
}

function eventLabel(
  opportunityTitle: string,
  organizationName: string,
  category?: string | null
): string {
  const fromParticipatory = opportunityTitle.match(
    /participatory anthem for\s+(.+?)(?:\s*\([^)]*\))?\s*$/i
  );
  if (fromParticipatory?.[1]) {
    const event = fromParticipatory[1].trim();
    if (event && !isGenericEventLabel(event)) return event;
  }

  // CRM slugs like "Mariners — ballpark ritual / shared-creation anthem"
  if (category === "sports" || (/—/.test(opportunityTitle) && /anthem|ritual|experience|chant|fan/i.test(opportunityTitle))) {
    return organizationName;
  }

  const stripped = opportunityTitle.replace(/\s*\([^)]*\)\s*$/, "").trim();
  if (
    stripped &&
    stripped.length < 70 &&
    !/^crowdsource choir/i.test(stripped) &&
    !/—/.test(stripped) &&
    !/participatory anthem/i.test(stripped) &&
    !isGenericEventLabel(stripped)
  ) {
    return stripped;
  }
  return organizationName;
}

function inTheProgram(event: string): string {
  return /^the\s/i.test(event) ? `${event} program` : `the ${event} program`;
}

function conferenceAsk(roleTitle: string | null, event: string): string {
  const persona = classifyOutreachPersona(roleTitle);
  const title = (roleTitle ?? "").trim();
  if (title && /event|marketing|program|conference|meeting|experience/i.test(title)) {
    return `Given your work as ${title}, I'd love to connect and see whether this belongs in ${inTheProgram(event)} — or whether you can point me to whoever owns that.`;
  }
  return PERSONA_STRATEGIES[persona].cta.replace(/\.$/, "") + ` for ${event}.`;
}

function sportsPossibilities(organizationName: string, isCollege: boolean): string[] {
  const fans = isCollege ? "students and fans" : "fans";
  const venue = isCollege ? "in the arena" : "on game day";
  return [
    `A participatory music experience with the team${isCollege ? " or student-athletes" : ""} to create energy and cohesion`,
    `An original anthem created with ${fans} and brought to life ${venue}`,
    `A season-long pipeline of crowdsourced chants and sounds that gives people new ways to contribute`,
  ];
}

function artsPossibilities(organizationName: string): string[] {
  return [
    `A participatory work created with your audience so they help make the piece, not only receive it`,
    `An original anthem or sung moment that belongs to ${organizationName} and the people in the room`,
    `A format that can return season after season as a living tradition`,
  ];
}

function fundraiserPossibilities(organizationName: string): string[] {
  return [
    `A participatory anthem the room creates and sings together as the emotional center of the night`,
    `A moment donors actually make, instead of another program they sit through`,
    `A piece ${organizationName} can bring back year after year`,
  ];
}

export function buildCustomizedTemplateDraft(input: {
  firstName: string;
  roleTitle?: string | null;
  organizationName: string;
  opportunityTitle: string;
  category?: string | null;
}): { subject: string; body: string } {
  const first = input.firstName.trim() || "there";
  const org = input.organizationName.trim();
  const category =
    (input.category as QueueCategoryKey | undefined) ||
    classifyQueueCategory({
      organizationName: org,
      opportunityTitle: input.opportunityTitle,
    });
  const event = eventLabel(input.opportunityTitle, org, category);

  const isSeahawks = /seahawks/i.test(org);
  const isCollege = /university|athletics|college|state\b/i.test(`${org} ${input.opportunityTitle}`);

  let subject: string;
  let intro: string;
  let possibilities: string[];
  let throughline: string;
  let ask: string;

  if (category === "sports") {
    subject = isCollege ? `Turn ${org.replace(/\s+Athletics$/i, "")} fans into the game-day show` : `Crowdsourcing a ${org} choir`;
    intro = isSeahawks
      ? `I'm Joel DeJong, founder of Crowdsource Choir here in Seattle. I've been a 12 for many years, and I've been thinking about how our work could create a new kind of connection between the team and the 12s.\n\nWe design and deliver participatory music experiences, custom anthems, and crowdsourced chants to create energy, resonance, and cohesion within groups.`
      : `I'm Joel DeJong, founder of Crowdsource Choir here in Seattle. We design and deliver participatory music experiences, custom anthems, and crowdsourced chants to create energy, resonance, and cohesion within groups.`;
    possibilities = sportsPossibilities(org, isCollege);
    throughline = `The throughline is simple: there's already enormous collective energy in the ${org} community. We help harness it into super fun, engaging musical experiences.`;
    ask = isSeahawks
      ? sportsDoorwayAsk(classifySportsDoorway(input.roleTitle))
      : `I'd love to connect, share what we're building, and explore whether there's a fit with ${org} — or be pointed to the right person if that's someone else.`;
  } else if (category === "tech") {
    return buildConferenceDefaultEmail({
      firstName: first,
      event,
      organizationName: org,
    });
  } else if (category === "arts" || category === "entertainment") {
    subject = `Crowdsource Choir + ${org}`;
    intro = `I'm Joel DeJong, founder of Crowdsource Choir. We create participatory music experiences where the audience helps write and then perform an original piece together.`;
    possibilities = artsPossibilities(org);
    throughline = `The throughline is simple: ${org} already knows how to move a room. We help the room make something of its own.`;
    ask = `I'd love to connect and explore whether this belongs in your season — or be pointed to whoever programs live experience.`;
  } else if (category === "fundraisers") {
    subject = `Crowdsource Choir + ${org}`;
    intro = `I'm Joel DeJong, founder of Crowdsource Choir. We create participatory anthems with the people in the room, so a fundraising night has a moment they actually make together.`;
    possibilities = fundraiserPossibilities(org);
    throughline = `The throughline is simple: the generosity is already in the room. We give it a voice people can sing.`;
    ask = conferenceAsk(input.roleTitle ?? null, org);
  } else {
    return buildConferenceDefaultEmail({
      firstName: first,
      event,
      organizationName: org,
    });
  }

  const body = [
    `Hi ${first},`,
    "",
    intro,
    "",
    `With ${event}, I see a few connected possibilities:`,
    "",
    possibilities.map((line) => `- ${line}`).join("\n"),
    "",
    throughline,
    "",
    ask,
    "",
    `There's a little more about Crowdsource Choir here: www.crowdsourcechoir.com`,
    "",
    "Best,",
    "Joel",
  ].join("\n");

  return { subject, body };
}
