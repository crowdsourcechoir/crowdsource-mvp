import type { EmailSection } from "../../document/types";
import { escapePreservingTokens } from "../html";
import { renderRichString } from "../inline";
import { fieldInner, fieldLook, propString, roleDecor, sectionColors, textTag, trackingAttr, wrapSection, type RenderedSection, type SectionContext } from "../section";

export function renderLargeStatement(section: EmailSection, ctx: SectionContext): RenderedSection {
  const colors = sectionColors(ctx.tokens, section);
  const align = section.align === "center" ? "center" : "left";
  const eyebrow = propString(section.props, "eyebrow");
  const text = propString(section.props, "text");
  const type = ctx.tokens.type;
  const parts: string[] = [];
  if (eyebrow || ctx.editable) {
    const look = fieldLook(section, "eyebrow", ctx.tokens, { font: ctx.tokens.fonts.ui, style: type.eyebrow });
    const decor = roleDecor(section, "eyebrow", ctx.tokens, ctx.tokens.colors.brand, ` text-transform="uppercase"`);
    const eyebrowHtml = eyebrow ? renderRichString(eyebrow, ctx.tokens.colors.link, ctx.tokens, escapePreservingTokens) : "";
    const inner = fieldInner(ctx, section.id, "eyebrow", eyebrowHtml, {
      rich: true,
      placeholder: "Add eyebrow",
      empty: !eyebrowHtml,
    });
    parts.push(
      textTag(
        `<mj-text align="${align}" font-family="${look.font}" font-size="${look.style.size}px" font-weight="${look.style.weight}" letter-spacing="${look.style.tracking ?? 1.4}px"${decor.transform} color="${decor.color}" padding="0 0 12px 0">`,
        inner
      )
    );
  }
  if (text || ctx.editable) {
    const look = fieldLook(section, "text", ctx.tokens, { font: ctx.tokens.fonts.heading, style: type.statement });
    const decor = roleDecor(section, "text", ctx.tokens, colors.color);
    const textHtml = text ? renderRichString(text, ctx.tokens.colors.link, ctx.tokens, escapePreservingTokens) : "";
    const inner = fieldInner(ctx, section.id, "text", textHtml, {
      rich: true,
      placeholder: "Add statement",
      empty: !textHtml,
    });
    parts.push(
      textTag(
        `<mj-text align="${align}" font-family="${look.font}" font-size="${look.style.size}px" font-weight="${look.style.weight}" line-height="${look.style.lineHeight}"${trackingAttr(look.style)} color="${decor.color}"${decor.transform} padding="0">`,
        inner
      )
    );
  }
  return {
    mjml: wrapSection(section, ctx.tokens, `<mj-column width="${ctx.tokens.contentWidth}px">${parts.join("")}</mj-column>`, colors),
    text: [eyebrow, text].filter(Boolean).join("\n"),
    links: [],
    warnings: colors.warning ? [colors.warning] : [],
  };
}
