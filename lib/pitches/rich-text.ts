export type PitchTextPart = { bold: boolean; text: string; href?: string };

function safePitchHref(raw: string): string | null {
  const url = raw.trim();
  if (!url) return null;
  if (url.startsWith("mailto:") && /^mailto:[^\s<>"]+$/i.test(url)) return url;
  if (url.startsWith("/") && !url.startsWith("//") && !url.includes("..")) return url;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:") return url;
  } catch {
    return null;
  }
  return null;
}

function splitBoldRuns(text: string, href?: string): PitchTextPart[] {
  const parts: PitchTextPart[] = [];
  const pattern = /\*\*([^*]+)\*\*/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    const index = match.index;
    if (index > last) {
      parts.push(href ? { bold: false, text: text.slice(last, index), href } : { bold: false, text: text.slice(last, index) });
    }
    parts.push(href ? { bold: true, text: match[1] ?? "", href } : { bold: true, text: match[1] ?? "" });
    last = index + match[0].length;
  }
  if (last < text.length || parts.length === 0) {
    parts.push(href ? { bold: false, text: text.slice(last), href } : { bold: false, text: text.slice(last) });
  }
  return parts;
}

/**
 * Split **marked** words and [linked](https://...) / [linked](mailto:...) spans out of a pitch line.
 * Markers stay in the stored text.
 */
export function pitchTextParts(text: string): PitchTextPart[] {
  const linkPattern = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  const parts: PitchTextPart[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = linkPattern.exec(text))) {
    const index = match.index;
    const label = match[1] ?? "";
    const href = safePitchHref(match[2] ?? "");
    if (!href) continue;
    if (index > last) parts.push(...splitBoldRuns(text.slice(last, index)));
    parts.push(...splitBoldRuns(label, href));
    last = index + match[0].length;
  }
  if (last === 0) return splitBoldRuns(text);
  if (last < text.length) parts.push(...splitBoldRuns(text.slice(last)));
  return parts;
}

export function plainPitchText(text: string): string {
  return pitchTextParts(text)
    .map((part) => part.text)
    .join("");
}

/** Bold or unbold the selected slice. An empty selection is left unchanged. */
export function toggleBoldMarkup(
  value: string,
  start: number,
  end: number
): { value: string; start: number; end: number } {
  if (start < 0 || end > value.length || start >= end) return { value, start, end };
  const selected = value.slice(start, end);
  if (selected.startsWith("**") && selected.endsWith("**") && selected.length >= 4) {
    const inner = selected.slice(2, -2);
    return { value: value.slice(0, start) + inner + value.slice(end), start, end: start + inner.length };
  }
  if (value.slice(start - 2, start) === "**" && value.slice(end, end + 2) === "**") {
    return {
      value: value.slice(0, start - 2) + selected + value.slice(end + 2),
      start: start - 2,
      end: end - 2,
    };
  }
  const wrapped = `**${selected}**`;
  return { value: value.slice(0, start) + wrapped + value.slice(end), start, end: start + wrapped.length };
}
