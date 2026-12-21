type Mark =
  | { type: "bold" | "italic" | "underline" }
  | { type: "link"; attrs: { href: string } }
  | { type: "color"; attrs: { color: string; pin?: boolean } };

const PALETTE = ["#ffffff", "#a1a1aa", "#CFFF81", "#6D28D9", "#FF4FA3", "#000000"];

/** Keep the email text colors. Anything else is dropped. */
export function normalizeColor(value: string): string {
  const raw = value.trim().toLowerCase().replace(/\s+/g, " ");
  const compact = raw.replace(/\s+/g, "");
  let hex = compact;
  const rgb =
    /^rgba?\((\d{1,3}),(\d{1,3}),(\d{1,3})(?:,[\d.]+)?\)$/.exec(compact) ??
    /^rgba?\((\d{1,3}) (\d{1,3}) (\d{1,3})(?: \/ [\d.%]+)?\)$/.exec(raw);
  if (rgb) {
    hex =
      "#" +
      [rgb[1], rgb[2], rgb[3]]
        .map((part) => Math.max(0, Math.min(255, Number(part))).toString(16).padStart(2, "0"))
        .join("");
  } else if (compact === "white") hex = "#ffffff";
  if (/^#[0-9a-f]{3}$/.test(hex)) hex = "#" + hex.slice(1).split("").map((char) => char + char).join("");
  return PALETTE.find((color) => color.toLowerCase() === hex) ?? "";
}

function pinAttrs(tag: string, color: string): { color: string; pin?: boolean } {
  return /data-csc-pin=/i.test(tag) ? { color, pin: true } : { color };
}

function colorFromAttrs(attrs: string): string {
  const marked = /data-csc-color="([^"]*)"/i.exec(attrs)?.[1] ?? "";
  const styled = /(?:^|[^-a-z])color\s*:\s*([^;"']+)/i.exec(attrs)?.[1] ?? "";
  const font = /color="([^"]*)"/i.exec(attrs)?.[1] ?? "";
  return normalizeColor(marked || styled || font);
}

/** Drop browser formatting that is not bold, italic, underline, link, or a design-system color. */
function unwrapUnknown(html: string): string {
  let current = html.replace(/<font\b([^>]*)>([\s\S]*?)<\/font>/gi, (_full, attrs: string, inner: string) => {
    const color = colorFromAttrs(attrs);
    const pin = /data-csc-pin=/i.test(attrs) ? ' data-csc-pin="1"' : "";
    return color ? `<span data-csc-color="${color}"${pin}>${inner}</span>` : inner;
  });
  for (let pass = 0; pass < 6; pass += 1) {
    const next = current.replace(/<span\b([^>]*)>([\s\S]*?)<\/span>/gi, (_full, attrs: string, inner: string) => {
      const color = colorFromAttrs(attrs);
      const pin = /data-csc-pin=/i.test(attrs) ? ' data-csc-pin="1"' : "";
      return color ? `<span data-csc-color="${color}"${pin}>${inner}</span>` : inner;
    });
    if (next === current) break;
    current = next;
  }
  current = current.replace(/<span\b(?![^>]*data-csc-color)[^>]*>/gi, "");
  current = current.replace(/<(?!\/?(?:strong|b|em|i|u|a|span|br|p|ul|ol|li|div|h[1-6])\b)[^>]*>/gi, "");
  return current;
}

/** Repair copy where a browser span was saved as visible text. Real tags are left for the parser. */
export function stripEditorLeak(value: string): string {
  if (!/(^|[^<])c?span\s+style\s*=/.test(value)) return value;
  return value
    .replace(/(^|[^<])c?span\s+style\s*=\s*["'][^"']*["']\s*>/gi, "$1")
    .replace(/<\/span>/gi, "")
    .replace(/\/span>/gi, "")
    .replace(/[ \t]{2,}/g, " ");
}

type TextNode = { type: "text"; text: string; marks?: Mark[] };
type Paragraph = { type: "paragraph"; attrs?: { style: string }; content?: TextNode[] };
type ListItem = { type: "listItem"; content: Paragraph[] };
type Block =
  | Paragraph
  | { type: "bulletList"; content: ListItem[] }
  | { type: "orderedList"; content: ListItem[] };

function decode(value: string): string {
  return value
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function marksFor(tags: string[]): Mark[] {
  const marks: Mark[] = [];
  for (const tag of tags) {
    const name = tag.toLowerCase();
    if (name === "strong" || name === "b") marks.push({ type: "bold" });
    else if (name === "em" || name === "i") marks.push({ type: "italic" });
    else if (name === "u") marks.push({ type: "underline" });
    else if (name.startsWith("a ")) {
      const href = /href="([^"]*)"/i.exec(tag)?.[1] ?? "";
      if (href) marks.push({ type: "link", attrs: { href: decode(href) } });
      const color = colorFromAttrs(tag);
      if (color) marks.push({ type: "color", attrs: pinAttrs(tag, color) });
    } else if (name.startsWith("span")) {
      const color = colorFromAttrs(tag);
      if (color) marks.push({ type: "color", attrs: pinAttrs(tag, color) });
    }
  }
  return marks;
}

function textNodes(html: string, inherited: string[] = []): TextNode[] {
  const nodes: TextNode[] = [];
  const pattern = /<(\/?)(strong|b|em|i|u|a|span)([^>]*)>|([^<]+)/gi;
  const stack = [...inherited];
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html))) {
    if (match[4]) {
      const text = decode(match[4]).replace(/\s+/g, " ");
      if (!text) continue;
      const marks = marksFor(stack);
      nodes.push(marks.length ? { type: "text", text, marks } : { type: "text", text });
      continue;
    }
    const closing = Boolean(match[1]);
    const tag = `${match[2]}${match[3] ?? ""}`;
    if (closing) stack.pop();
    else stack.push(tag);
  }
  return nodes;
}

function paragraph(html: string, role?: string, blockAttrs?: string): Paragraph {
  let content = textNodes(unwrapUnknown(html).replace(/<br\s*\/?>/gi, " "));
  const style = role && /^(title|heading2?|heading3|kicker|line|paragraph|body|small)$/.test(role) ? role : "";
  const blockColor = style ? "" : colorFromAttrs(blockAttrs ?? "");
  if (blockColor) {
    content = content.map((node) => {
      if (node.marks?.some((mark) => mark.type === "color")) return node;
      return { ...node, marks: [...(node.marks ?? []), { type: "color", attrs: pinAttrs(blockAttrs ?? "", blockColor) }] };
    });
  }
  if (!style) return content.length ? { type: "paragraph", content } : { type: "paragraph" };
  return content.length ? { type: "paragraph", attrs: { style }, content } : { type: "paragraph", attrs: { style } };
}

function styleRole(attrs: string): string {
  return /data-csc-style="([a-z0-9]+)"/i.exec(attrs)?.[1] ?? "";
}

function blocksFrom(html: string): Block[] {
  const source = unwrapUnknown(stripEditorLeak(html)).replace(/\r/g, "").trim();
  if (!source) return [];
  const blocks: Block[] = [];
  const pattern = /<(p|ul|ol|div|h[1-6])([^>]*)>([\s\S]*?)<\/\1>/gi;
  let match: RegExpExecArray | null;
  let cursor = 0;
  let found = false;
  while ((match = pattern.exec(source))) {
    found = true;
    const before = source.slice(cursor, match.index);
    if (before.replace(/<[^>]+>/g, "").trim()) blocks.push(paragraph(before));
    const tag = match[1]!.toLowerCase();
    const inner = match[3] ?? "";
    const attrs = match[2] ?? "";
    if (tag === "ul" || tag === "ol") {
      const items: { type: "listItem"; content: ReturnType<typeof paragraph>[] }[] = [];
      const itemPattern = /<li[^>]*>([\s\S]*?)<\/li>/gi;
      let item: RegExpExecArray | null;
      while ((item = itemPattern.exec(inner))) {
        items.push({ type: "listItem", content: [paragraph(item[1] ?? "")] });
      }
      if (items.length) blocks.push({ type: tag === "ol" ? "orderedList" : "bulletList", content: items });
    } else {
      const role = styleRole(attrs);
      blocks.push(paragraph(inner, role, role ? "" : attrs));
    }
    cursor = match.index + match[0].length;
  }
  if (!found) return [paragraph(source)];
  const rest = source.slice(cursor);
  if (rest.replace(/<[^>]+>/g, "").trim()) blocks.push(paragraph(rest));
  return blocks;
}

export function htmlToInlineDoc(html: string): { type: "doc"; content: Block[] } {
  const content = blocksFrom(html);
  return { type: "doc", content: content.length ? content : [{ type: "paragraph" }] };
}

export function htmlToPlain(html: string): string {
  return decode(
    stripEditorLeak(html)
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n\n")
      .replace(/<\/div>/gi, "\n")
      .replace(/<[^>]+>/g, "")
  )
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
