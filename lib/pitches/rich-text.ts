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

const AUTO_LINK =
  /([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})|((?:https?:\/\/|www\.)[^\s<>"']+)|(\b(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?:\/[^\s<>"']*)?)/gi;

function splitTrail(raw: string): { core: string; trail: string } {
  const match = /^(.*?)([.,;:!?)]*)$/.exec(raw);
  return { core: match?.[1] || raw, trail: match?.[2] || "" };
}

function autoHref(raw: string): string | null {
  if (raw.includes("@") && !raw.includes("/")) return safePitchHref(`mailto:${raw}`);
  if (/^https:\/\//i.test(raw)) return safePitchHref(raw);
  if (/^http:\/\//i.test(raw)) return safePitchHref(`https://${raw.slice("http://".length)}`);
  if (/^www\./i.test(raw)) return safePitchHref(`https://${raw}`);
  return safePitchHref(`https://${raw}`);
}

/** Turn a bare email or web address into a link. Marked links are left alone. */
function autolinkPart(part: PitchTextPart): PitchTextPart[] {
  if (part.href || !part.text) return [part];
  const parts: PitchTextPart[] = [];
  let last = 0;
  AUTO_LINK.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = AUTO_LINK.exec(part.text))) {
    const raw = match[0] ?? "";
    const { core, trail } = splitTrail(raw);
    const href = autoHref(core);
    if (!href || !core) continue;
    if (match.index > last) parts.push({ bold: part.bold, text: part.text.slice(last, match.index) });
    parts.push({ bold: part.bold, text: core, href });
    if (trail) parts.push({ bold: part.bold, text: trail });
    last = match.index + raw.length;
  }
  if (last === 0) return [part];
  if (last < part.text.length) parts.push({ bold: part.bold, text: part.text.slice(last) });
  return parts;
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
  if (last === 0) return splitBoldRuns(text).flatMap(autolinkPart);
  if (last < text.length) parts.push(...splitBoldRuns(text.slice(last)));
  return parts.flatMap(autolinkPart);
}

export function plainPitchText(text: string): string {
  return pitchTextParts(text)
    .map((part) => part.text)
    .join("");
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeAttr(text: string): string {
  return escapeHtml(text).replace(/"/g, "&quot;");
}

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&amp;/g, "&");
}

/** Render stored pitch markers as the HTML the stage editor shows. */
export function pitchTextToHtml(text: string): string {
  const parts = pitchTextParts(text);
  let html = "";
  let index = 0;
  while (index < parts.length) {
    const href = parts[index]?.href;
    let end = index + 1;
    while (end < parts.length && parts[end]?.href === href) end += 1;
    let inner = "";
    for (let cursor = index; cursor < end; cursor += 1) {
      const part = parts[cursor];
      if (!part) continue;
      let piece = escapeHtml(part.text).replace(/\n/g, "<br>");
      if (part.bold) piece = `<strong>${piece}</strong>`;
      inner += piece;
    }
    html += href ? `<a href="${escapeAttr(href)}">${inner}</a>` : inner;
    index = end;
  }
  return html;
}

function findClose(html: string, from: number, name: string): { start: number; end: number } {
  const re = new RegExp(`<(/?)\\s*${name}\\b[^>]*>`, "gi");
  re.lastIndex = from;
  let depth = 1;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    depth += match[1] ? -1 : 1;
    if (depth === 0) return { start: match.index, end: match.index + match[0].length };
  }
  return { start: html.length, end: html.length };
}

function wrapBold(text: string): string {
  if (!text || text === "**") return "";
  if (text.startsWith("**") && text.endsWith("**") && text.length >= 4) return text;
  return `**${text}**`;
}

function convertHtml(html: string, bold = false): string {
  let out = "";
  let index = 0;
  while (index < html.length) {
    if (html[index] !== "<") {
      const next = html.indexOf("<", index);
      const chunk = html.slice(index, next === -1 ? html.length : next);
      out += decodeEntities(chunk.replace(/\u00a0/g, " "));
      index = next === -1 ? html.length : next;
      continue;
    }
    const end = html.indexOf(">", index);
    if (end < 0) break;
    const tag = html.slice(index, end + 1);
    const name = /^<\/?\s*([a-z0-9]+)/i.exec(tag)?.[1]?.toLowerCase() ?? "";
    const closing = /^<\s*\//.test(tag);
    index = end + 1;
    if (closing || !name) continue;
    if (name === "br") {
      out += "\n";
      continue;
    }
    const close = findClose(html, index, name);
    const innerHtml = html.slice(index, close.start);
    index = close.end;
    if (name === "div" || name === "p") {
      const inner = convertHtml(innerHtml, bold);
      if (out && inner && !out.endsWith("\n")) out += "\n";
      out += inner;
      continue;
    }
    if (name === "strong" || name === "b" || (name === "span" && /font-weight:\s*(bold|[6-9]00)/i.test(tag))) {
      const inner = convertHtml(innerHtml, true);
      out += bold ? inner : wrapBold(inner);
      continue;
    }
    if (name === "a") {
      const hrefRaw =
        /href\s*=\s*"([^"]*)"/i.exec(tag)?.[1] ?? /href\s*=\s*'([^']*)'/i.exec(tag)?.[1] ?? "";
      const label = convertHtml(innerHtml, bold);
      const href = safePitchHref(decodeEntities(hrefRaw));
      out += href && label.trim() ? `[${label}](${href})` : label;
      continue;
    }
    out += convertHtml(innerHtml, bold);
  }
  return out;
}

/** Turn stage-editor HTML back into stored pitch markers. */
export function htmlToPitchText(html: string): string {
  return convertHtml(html)
    .replace(/\n+$/g, "")
    .replace(/^\n+/g, "");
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
