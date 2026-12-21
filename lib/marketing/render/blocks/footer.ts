import type { EmailSection } from "../../document/types";
import { htmlToInlineDoc, htmlToPlain } from "../../editor/inline-html";
import { escapeHtml, escapePreservingTokens } from "../html";
import { renderRichString } from "../inline";
import { fieldInner, propString, sectionColors, wrapSection, type RenderedSection, type SectionContext } from "../section";

const MARKUP = /<(a|strong|b|em|i|u|span)\b/i;

type TextNode = { type?: string; text?: string; marks?: { type?: string; attrs?: { color?: string; pin?: boolean } }[]; content?: TextNode[] };

function walkText(nodes: unknown, into: TextNode[]) {
  if (!Array.isArray(nodes)) return;
  for (const node of nodes) {
    if (!node || typeof node !== "object") continue;
    const item = node as TextNode;
    if (item.type === "text" && item.text) into.push(item);
    else walkText(item.content, into);
  }
}

/** One color across the whole unsubscribe label can sit on the link itself. */
function uniformInk(value: string): { color: string; pin: boolean } | null {
  if (!MARKUP.test(value)) return null;
  const texts: TextNode[] = [];
  walkText(htmlToInlineDoc(value).content, texts);
  if (!texts.length) return null;
  const first = texts[0]?.marks?.find((mark) => mark.type === "color");
  const color = first?.attrs?.color ?? "";
  if (!color) return null;
  const pin = first?.attrs?.pin === true;
  const same = texts.every((node) => {
    const mark = node.marks?.find((item) => item.type === "color");
    return mark?.attrs?.color === color && (mark.attrs?.pin === true) === pin;
  });
  return same ? { color, pin } : null;
}

function unsubscribeHtml(section: EmailSection, ctx: SectionContext): { html: string; text: string } {
  const stored = propString(section.props, "unsubscribeLabel").trim();
  const label = stored || "Unsubscribe";
  const text = htmlToPlain(label) || "Unsubscribe";
  const ink = uniformInk(label);
  const color = ink?.color || ctx.tokens.colors.link;
  const pin = ink?.pin ? ' data-csc-pin="1"' : "";
  const mark = ink ? ` data-csc-color="${escapeHtml(ink.color)}"${pin}` : "";
  const inner = ink || !MARKUP.test(label)
    ? escapePreservingTokens(text)
    : renderRichString(label, ctx.tokens.colors.link, ctx.tokens, escapePreservingTokens);
  const marked = fieldInner(ctx, section.id, "unsubscribeLabel", ink ? escapePreservingTokens(text) : inner, {
    rich: true,
    placeholder: "Unsubscribe",
    empty: false,
  });
  const body = ctx.editable ? marked.html : ink || !MARKUP.test(label) ? escapePreservingTokens(text) : inner;
  return {
    html: `<a href="{{unsubscribe_url}}"${mark} style="color:${escapeHtml(color)};text-decoration:underline;">${body}</a>`,
    text,
  };
}

export function renderFooter(section: EmailSection, ctx: SectionContext): RenderedSection | { error: string } {
  if (section.props.showUnsubscribe === false) {
    return { error: "footer must include an unsubscribe link" };
  }
  const colors = sectionColors(ctx.tokens, section);
  const company = propString(section.props, "companyName") || ctx.companyName;
  const address = propString(section.props, "physicalAddress") || ctx.physicalAddress;
  const companyText = htmlToPlain(company);
  const addressText = htmlToPlain(address);
  const companyHtml = companyText.trim() ? renderRichString(company, ctx.tokens.colors.link, ctx.tokens, escapePreservingTokens) : "";
  const addressHtml = addressText.trim() ? renderRichString(address, ctx.tokens.colors.link, ctx.tokens, escapePreservingTokens) : "";
  const warnings = colors.warning ? [colors.warning] : [];
  if (!addressText.trim()) warnings.push("physical address is empty");
  const small = ctx.tokens.type.small;
  const eyebrow = ctx.tokens.type.eyebrow;
  const companyMarked = fieldInner(ctx, section.id, "companyName", companyHtml, {
    rich: true,
    placeholder: "Add company",
    empty: !companyHtml,
  });
  const addressMarked = fieldInner(ctx, section.id, "physicalAddress", addressHtml, {
    rich: true,
    placeholder: "Add physical address",
    empty: !addressHtml,
  });
  const companyLine = !ctx.editable
    ? companyHtml
      ? `<div style="font-size:${eyebrow.size}px;font-weight:${eyebrow.weight};letter-spacing:${eyebrow.tracking ?? 3.4}px;text-transform:uppercase;">${companyHtml}</div>`
      : ""
    : `<div style="font-size:${eyebrow.size}px;font-weight:${eyebrow.weight};letter-spacing:${eyebrow.tracking ?? 3.4}px;text-transform:uppercase;">${companyMarked.html}</div>`;
  const addressLine = !ctx.editable
    ? addressHtml
      ? `<div style="margin-top:8px;font-size:${small.size}px;font-weight:400;letter-spacing:0;text-transform:none;">${addressHtml}</div>`
      : ""
    : `<div style="margin-top:8px;font-size:${small.size}px;font-weight:400;letter-spacing:0;text-transform:none;">${addressMarked.html}</div>`;
  const unsubscribe = unsubscribeHtml(section, ctx);
  const inner = `<mj-divider border-color="${ctx.tokens.colors.brand}" border-width="1px" padding="0 0 16px 0" /><mj-text align="left" font-family="${ctx.tokens.fonts.ui}" font-size="${small.size}px" line-height="${small.lineHeight}" color="${ctx.tokens.colors.muted}" padding="0">${companyLine}${addressLine}<div style="margin-top:10px;">${unsubscribe.html}</div></mj-text>`;
  return {
    mjml: wrapSection(section, ctx.tokens, `<mj-column width="${ctx.tokens.contentWidth}px">${inner}</mj-column>`, colors),
    text: [companyText, addressText, `${unsubscribe.text}: {{unsubscribe_url}}`].filter(Boolean).join("\n"),
    links: [{ url: "{{unsubscribe_url}}", label: unsubscribe.text }],
    warnings,
  };
}
