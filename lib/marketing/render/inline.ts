import { htmlToInlineDoc, stripEditorLeak } from "../editor/inline-html";
import { escapePreservingTokens, safeHref } from "./html";
import { escapeHtml } from "./html";
import { textRoleCss } from "./section";
import type { EmailDesignTokens } from "./tokens";

type InlineMark =
  | { type: "bold" | "italic" | "underline" }
  | { type: "link"; attrs?: { href?: string } }
  | { type: "color"; attrs?: { color?: string; pin?: boolean } };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function renderNodes(nodes: unknown, linkColor: string, tokens?: EmailDesignTokens): string {
  if (!Array.isArray(nodes)) return "";
  return nodes.map((node) => renderNode(node, linkColor, tokens)).join("");
}

function renderNode(node: unknown, linkColor: string, tokens?: EmailDesignTokens): string {
  if (!isRecord(node) || typeof node.type !== "string") return "";
  if (node.type === "text") {
    let html = escapePreservingTokens(typeof node.text === "string" ? node.text : "");
    const marks = Array.isArray(node.marks) ? (node.marks as InlineMark[]) : [];
    let paint = "";
    let pinned = false;
    for (let index = marks.length - 1; index >= 0; index -= 1) {
      const mark = marks[index];
      if (mark?.type === "color" && mark.attrs?.color) {
        paint = mark.attrs.color;
        pinned = mark.attrs.pin === true;
        break;
      }
    }
    const pin = pinned ? ' data-csc-pin="1"' : "";
    for (const mark of marks) {
      if (!mark || typeof mark !== "object") continue;
      if (mark.type === "bold") html = `<strong>${html}</strong>`;
      else if (mark.type === "italic") html = `<em>${html}</em>`;
      else if (mark.type === "underline") html = `<u>${html}</u>`;
      else if (mark.type === "link") {
        const href = safeHref(mark.attrs?.href ?? "");
        const ink = paint || linkColor;
        html = href
          ? `<a href="${escapeHtml(href)}"${paint ? ` data-csc-color="${escapeHtml(paint)}"${pin}` : ""} style="color:${escapeHtml(ink)};text-decoration:underline;">${html}</a>`
          : html;
      } else if (mark.type === "color" && paint && !marks.some((item) => item?.type === "link")) {
        html = `<span data-csc-color="${escapeHtml(paint)}"${pin} style="color:${escapeHtml(paint)}">${html}</span>`;
      }
    }
    return html;
  }
  if (node.type === "personalization") {
    const attrs = isRecord(node.attrs) ? node.attrs : {};
    const token = attrs.token;
    if (token === "first_name" || token === "display_name" || token === "city" || token === "email") {
      return `{{${token}}}`;
    }
    return "";
  }
  if (node.type === "paragraph") {
    const inner = renderNodes(node.content, linkColor, tokens);
    const role = isRecord(node.attrs) && typeof node.attrs.style === "string" ? node.attrs.style : "";
    const css = role && tokens ? textRoleCss(role, tokens) : "";
    if (!css) return `<p>${inner || "&nbsp;"}</p>`;
    return `<p data-csc-style="${escapeHtml(role)}" style="${escapeHtml(css)}">${inner || "&nbsp;"}</p>`;
  }
  if (node.type === "bulletList") return `<ul>${renderNodes(node.content, linkColor, tokens)}</ul>`;
  if (node.type === "orderedList") return `<ol>${renderNodes(node.content, linkColor, tokens)}</ol>`;
  if (node.type === "listItem") return `<li>${renderNodes(node.content, linkColor, tokens)}</li>`;
  return "";
}

export function plainTextToHtml(text: string): string {
  if (!text.trim()) return "";
  return text
    .split(/\n\n+/)
    .map((paragraph) => `<p>${escapePreservingTokens(paragraph).replace(/\n/g, "<br/>")}</p>`)
    .join("");
}

export function inlineDocumentToHtml(raw: unknown, linkColor: string, tokens?: EmailDesignTokens): string {
  if (!isRecord(raw) || raw.type !== "doc") return "";
  return renderNodes(raw.content, linkColor, tokens);
}

/** Marks for a field that already lives in one text block. A single paragraph stays unwrapped. */
export function inlineMarksToHtml(raw: unknown, linkColor: string, tokens?: EmailDesignTokens): string {
  if (!isRecord(raw) || raw.type !== "doc" || !Array.isArray(raw.content)) return "";
  if (raw.content.length === 1 && isRecord(raw.content[0]) && raw.content[0].type === "paragraph") {
    return renderNodes(raw.content[0].content, linkColor, tokens);
  }
  return renderNodes(raw.content, linkColor, tokens);
}

const MARKUP = /<(a|strong|b|em|i|u|span|ul|ol|p|br)\b/i;

/** Plain copy stays on the caller's existing path. Links and color render as email HTML. */
export function renderRichString(
  value: string,
  linkColor: string,
  tokens: EmailDesignTokens | undefined,
  plain: (value: string) => string
): string {
  const cleaned = stripEditorLeak(value);
  if (!MARKUP.test(cleaned)) return plain(cleaned);
  return inlineMarksToHtml(htmlToInlineDoc(cleaned), linkColor, tokens);
}

export function inlineToPlainText(raw: unknown): string {
  if (typeof raw === "string") return raw;
  if (!isRecord(raw)) return "";
  if (raw.type === "text" && typeof raw.text === "string") return raw.text;
  if (raw.type === "personalization" && isRecord(raw.attrs) && typeof raw.attrs.token === "string") {
    return `{{${raw.attrs.token}}}`;
  }
  if (!Array.isArray(raw.content)) return "";
  const parts = raw.content.map((child) => inlineToPlainText(child)).filter(Boolean);
  if (raw.type === "paragraph" || raw.type === "listItem") return parts.join("");
  return parts.join("\n");
}
