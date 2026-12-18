type Mark = { type: "bold" | "italic" | "underline" } | { type: "link"; attrs: { href: string } };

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
    }
  }
  return marks;
}

function textNodes(html: string, inherited: string[] = []): TextNode[] {
  const nodes: TextNode[] = [];
  const pattern = /<(\/?)(strong|b|em|i|u|a)([^>]*)>|([^<]+)/gi;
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

function paragraph(html: string, role?: string): Paragraph {
  const content = textNodes(html.replace(/<br\s*\/?>/gi, " "));
  const style = role && /^(title|heading2?|heading3|kicker|line|paragraph|body|small)$/.test(role) ? role : "";
  if (!style) return content.length ? { type: "paragraph", content } : { type: "paragraph" };
  return content.length ? { type: "paragraph", attrs: { style }, content } : { type: "paragraph", attrs: { style } };
}

function styleRole(attrs: string): string {
  return /data-csc-style="([a-z0-9]+)"/i.exec(attrs)?.[1] ?? "";
}

function blocksFrom(html: string): Block[] {
  const source = html.replace(/\r/g, "").trim();
  if (!source) return [];
  const blocks: Block[] = [];
  const pattern = /<(p|ul|ol|div|h[1-6])([^>]*)>([\s\S]*?)<\/\1>/gi;
  let match: RegExpExecArray | null;
  let cursor = 0;
  let found = false;
  while ((match = pattern.exec(source))) {
    found = true;
    const before = source.slice(cursor, match.index).replace(/<[^>]+>/g, "").trim();
    if (before) blocks.push(paragraph(before));
    const tag = match[1]!.toLowerCase();
    const inner = match[3] ?? "";
    if (tag === "ul" || tag === "ol") {
      const items: { type: "listItem"; content: ReturnType<typeof paragraph>[] }[] = [];
      const itemPattern = /<li[^>]*>([\s\S]*?)<\/li>/gi;
      let item: RegExpExecArray | null;
      while ((item = itemPattern.exec(inner))) {
        items.push({ type: "listItem", content: [paragraph(item[1] ?? "")] });
      }
      if (items.length) blocks.push({ type: tag === "ol" ? "orderedList" : "bulletList", content: items });
    } else {
      blocks.push(paragraph(inner, styleRole(match[2] ?? "")));
    }
    cursor = match.index + match[0].length;
  }
  if (!found) return [paragraph(source.replace(/<[^>]+>/g, " "))];
  const rest = source.slice(cursor).replace(/<[^>]+>/g, "").trim();
  if (rest) blocks.push(paragraph(rest));
  return blocks;
}

export function htmlToInlineDoc(html: string): { type: "doc"; content: Block[] } {
  const content = blocksFrom(html);
  return { type: "doc", content: content.length ? content : [{ type: "paragraph" }] };
}

export function htmlToPlain(html: string): string {
  return decode(
    html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n\n")
      .replace(/<\/div>/gi, "\n")
      .replace(/<[^>]+>/g, "")
  )
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
