const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

/** A direct file, or a YouTube or Vimeo link rewritten to its embed player. */
export function videoEmbedUrl(raw: string): string | null {
  const url = directVideoUrl(raw);
  if (!url || url.startsWith("/")) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const host = parsed.hostname.replace(/^www\./, "").replace(/^m\./, "");
  if (host === "youtu.be" || host === "youtube.com" || host === "youtube-nocookie.com") {
    const parts = parsed.pathname.split("/").filter(Boolean);
    const fromQuery = parsed.searchParams.get("v") ?? "";
    const id =
      host === "youtu.be"
        ? parts[0] ?? ""
        : YOUTUBE_ID.test(fromQuery)
          ? fromQuery
          : parts[0] === "embed" || parts[0] === "shorts" || parts[0] === "live"
            ? parts[1] ?? ""
            : "";
    return YOUTUBE_ID.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = parsed.pathname.split("/").filter(Boolean).find((part) => /^\d{6,12}$/.test(part));
    return id ? `https://player.vimeo.com/video/${id}` : null;
  }
  return null;
}

/** https video file, site path, or a share link the inset can play. Blank and other schemes are refused. */
export function directVideoUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const url = raw.trim();
  if (!url) return null;
  if (url.startsWith("/") && !url.startsWith("//") && !url.includes("..")) return url;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:") return url;
  } catch {
    return null;
  }
  return null;
}
