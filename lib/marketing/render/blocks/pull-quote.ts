import type { EmailSection } from "../../document/types";
import { escapePreservingTokens } from "../html";
import { renderRichString } from "../inline";
import { fieldInner, fieldLook, propString, roleDecor, sectionColors, textTag, trackingAttr, wrapSection, type RenderedSection, type SectionContext } from "../section";

export function renderPullQuote(section: EmailSection, ctx: SectionContext): RenderedSection {
  const colors = sectionColors(ctx.tokens, section);
  const align = section.align === "center" ? "center" : "left";
  const quote = propString(section.props, "quote");
  const attribution = propString(section.props, "attribution");
  const type = ctx.tokens.type;
  const quoteColor = section.background === "brand" ? colors.color : ctx.tokens.colors.brand;
  const parts: string[] = [];
  if (quote || ctx.editable) {
    const look = fieldLook(section, "quote", ctx.tokens, { font: ctx.tokens.fonts.heading, style: type.statement });
    const decor = roleDecor(section, "quote", ctx.tokens, quoteColor);
    const quoteHtml = quote ? renderRichString(quote, ctx.tokens.colors.link, ctx.tokens, escapePreservingTokens) : "";
    const inner = fieldInner(ctx, section.id, "quote", quoteHtml, {
      rich: true,
      block: true,
      placeholder: "Add quote",
      empty: !quoteHtml,
    });
    parts.push(
      textTag(
        `<mj-text align="${align}" font-family="${look.font}" font-size="${look.style.size}px" font-weight="${look.style.weight}" line-height="${look.style.lineHeight}"${trackingAttr(look.style)} color="${decor.color}"${decor.transform} padding="0">`,
        inner
      )
    );
  }
  if (attribution || ctx.editable) {
    const look = fieldLook(section, "attribution", ctx.tokens, { font: ctx.tokens.fonts.ui, style: type.eyebrow });
    const decor = roleDecor(section, "attribution", ctx.tokens, ctx.tokens.colors.muted, ` text-transform="uppercase"`);
    const attributionHtml = attribution ? renderRichString(attribution, ctx.tokens.colors.link, ctx.tokens, escapePreservingTokens) : "";
    const inner = fieldInner(ctx, section.id, "attribution", attributionHtml, {
      rich: true,
      placeholder: "Add attribution",
      empty: !attributionHtml,
    });
    parts.push(
      textTag(
        `<mj-text align="${align}" font-family="${look.font}" font-size="${look.style.size}px" font-weight="${look.style.weight}" letter-spacing="${look.style.tracking ?? 3.4}px"${decor.transform} line-height="${type.small.lineHeight}" color="${decor.color}" padding="12px 0 0 0">`,
        inner
      )
    );
  }
  return {
    mjml: wrapSection(section, ctx.tokens, `<mj-column width="${ctx.tokens.contentWidth}px">${parts.join("")}</mj-column>`, colors),
    text: [quote, attribution].filter(Boolean).join("\n"),
    links: [],
    warnings: colors.warning ? [colors.warning] : [],
  };
}
