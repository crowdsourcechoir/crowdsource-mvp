import { contactGreetingName } from "@/lib/sales/dedupe";
import type { Contact } from "@/lib/sales/types";

/** LinkedIn caps a connection-request note at 300 characters. */
export const LINKEDIN_CONNECTION_NOTE_MAX = 300;

type NoteContact = Pick<Contact, "fullName" | "email" | "roleTitle">;

function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastBreak = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(", "), cut.lastIndexOf(" "));
  return `${(lastBreak > max * 0.6 ? cut.slice(0, lastBreak) : cut).replace(/[\s,;]+$/, "")}…`;
}

function greeting(contact: NoteContact): string {
  const first = contactGreetingName(contact as Contact);
  return first === "there" ? "Hi there" : `Hi ${first}`;
}

/**
 * Short, human-sent connection note. Deterministic on purpose: Joel copies it into LinkedIn
 * himself, so there is no model call and no automation on his account.
 */
export function buildLinkedinConnectionNote(contact: NoteContact, orgName: string): string {
  const org = orgName.trim() || "your events";
  const note = `${greeting(contact)}, I'm Joel DeJong, founder of Crowdsource Choir in Seattle. We turn audiences into the choir with participatory music for events. I'd love to connect and explore a fit with ${org}. Joel`;
  return clip(note, LINKEDIN_CONNECTION_NOTE_MAX);
}

/** Longer message for someone Joel is already connected to (no 300 character limit). */
export function buildLinkedinDirectMessage(contact: NoteContact, orgName: string): string {
  const org = orgName.trim() || "your events";
  return [
    `${greeting(contact)},`,
    "",
    "I'm Joel DeJong, founder of Crowdsource Choir in Seattle. We design participatory music experiences where the audience becomes the choir, from custom anthems to crowdsourced chants.",
    "",
    `I think there could be a natural fit with ${org}. I'd love to share what we're building and hear how you think about crowd participation. If someone else is the right person, I'd appreciate a pointer.`,
    "",
    "www.crowdsourcechoir.com",
    "",
    "Best,",
    "Joel",
  ].join("\n");
}
