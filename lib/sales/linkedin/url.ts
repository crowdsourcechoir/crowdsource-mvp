const PROFILE_PATH_RE = /^\/(?:in|pub)\/([^/?#]+)/i;

/**
 * Canonical `https://www.linkedin.com/in/<handle>` for a pasted profile link, or null when the
 * text is not a personal profile (company pages, posts, search URLs are rejected on purpose).
 * Accepts `linkedin.com/in/x`, `www.`/locale subdomains, `@`-less handles are not guessed.
 */
export function normalizeLinkedinProfileUrl(raw: string | null | undefined): string | null {
  const text = (raw ?? "").trim().replace(/^<|>$/g, "");
  if (!text || !/linkedin\.com/i.test(text)) return null;
  const withScheme = /^https?:\/\//i.test(text) ? text : `https://${text.replace(/^\/+/, "")}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (host !== "linkedin.com" && !host.endsWith(".linkedin.com")) return null;
  const match = PROFILE_PATH_RE.exec(url.pathname);
  if (!match) return null;
  let handle: string;
  try {
    handle = decodeURIComponent(match[1] ?? "").trim();
  } catch {
    return null;
  }
  if (!handle) return null;
  return `https://www.linkedin.com/in/${encodeURIComponent(handle)}`;
}

export function linkedinHandle(url: string | null | undefined): string | null {
  const normalized = normalizeLinkedinProfileUrl(url);
  if (!normalized) return null;
  const tail = normalized.split("/in/")[1];
  return tail ? decodeURIComponent(tail) : null;
}

/** True when the whole string is (or contains only) a LinkedIn profile link. */
export function looksLikeLinkedinProfileUrl(raw: string | null | undefined): boolean {
  return normalizeLinkedinProfileUrl(raw) !== null;
}

/**
 * Best-effort person name from a handle like `austin-beaver-64a21a14`. Returns null when the
 * handle does not split into two plain words (e.g. `jodyneran`), so callers ask for the name
 * instead of inventing one.
 */
export function guessNameFromLinkedinUrl(url: string | null | undefined): string | null {
  const handle = linkedinHandle(url);
  if (!handle) return null;
  const parts = handle
    .toLowerCase()
    .split("-")
    .filter(Boolean)
    .filter((part, index, all) => !(index === all.length - 1 && /\d/.test(part) && part.length >= 5));
  if (parts.length < 2 || parts.length > 4) return null;
  if (!parts.every((part) => /^[a-z\u00c0-\u024f'.]{2,}$/.test(part))) return null;
  return parts.map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}
