import type { EmailSection } from "../../document/types";
import { escapePreservingTokens } from "../html";
import { fieldInner, propString, sectionColors, textTag, trackingAttr, wrapSection, type RenderedSection, type SectionContext } from "../section";

export function renderPullQuote(section: EmailSection, ctx: SectionContext): RenderedSection {
  const colors = sectionColors(ctx.tokens, section);
  const align = section.align === "center" ? "center" : "left";
  const quote = propString(section.props, "quote");
  const attribution = propString(section.props, "attribution");
  const type = ctx.tokens.type;
  const quoteColor = section.background === "brand" ? colors.color : ctx.tokens.colors.brand;
  const parts: string[] = [];
  if (quote || ctx.editable) {
    const inner = fieldInner(ctx, section.id, "quote", quote ? escapePreservingTokens(quote) : "", {
      placeholder: "Add quote",
      empty: !quote,
    });
    parts.push(
      textTag(
        `<mj-text align="${align}" font-family="${ctx.tokens.fonts.heading}" font-size="${type.statement.size}px" font-weight="${type.statement.weight}" line-height="${type.statement.lineHeight}"${trackingAttr(type.statement)} color="${quoteColor}" padding="0">`,
        inner
      )
    );
  }
  if (attribution || ctx.editable) {
    const inner = fieldInner(ctx, section.id, "attribution", attribution ? escapePreservingTokens(attribution) : "", {
      placeholder: "Add attribution",
      empty: !attribution,
    });
    parts.push(
      textTag(
        `<mj-text align="${align}" font-family="${ctx.tokens.fonts.ui}" font-size="${type.eyebrow.size}px" font-weight="${type.eyebrow.weight}" letter-spacing="${type.eyebrow.tracking ?? 3.4}px" text-transform="uppercase" line-height="${type.small.lineHeight}" color="${ctx.tokens.colors.muted}" padding="12px 0 0 0">`,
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
