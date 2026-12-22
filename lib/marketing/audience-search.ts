import { normalizeMarketingEmail } from "./ids";

/** Turn a search box into an exact email, when it is one, and an escaped ilike pattern. */
export function audienceSearch(raw: string): { exactEmail: string | null; pattern: string } {
  const term = raw.trim().toLowerCase();
  const escaped = term.replace(/[\\%_]/g, (char) => `\\${char}`);
  return { exactEmail: normalizeMarketingEmail(term), pattern: `%${escaped}%` };
}
