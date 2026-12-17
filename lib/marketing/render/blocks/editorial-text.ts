import type { EmailSection } from "../../document/types";
import { escapePreservingTokens } from "../html";
import { inlineDocumentToHtml, inlineToPlainText, plainTextToHtml } from "../inline";
import { fieldInner, propString, sectionColors, textTag, trackingAttr, wrapSection, type RenderedSection, type SectionContext } from "../section";

export function renderEditorialText(section: EmailSection, ctx: SectionContext): RenderedSection {
  const colors = sectionColors(ctx.tokens, section);
  const align = section.align === "center" ? "center" : "left";
  const heading = propString(section.props, "heading");
  const text = propString(section.props, "text");
  const bodyHtml = text
    ? plainTextToHtml(text)
    : inlineDocumentToHtml(section.props.body, ctx.tokens.colors.link);
  const bodyText = text || inlineToPlainText(section.props.body);
  const type = ctx.tokens.type;
  const parts: string[] = [];
  if (heading || ctx.editable) {
    const inner = fieldInner(ctx, section.id, "heading", heading ? escapePreservingTokens(heading) : "", {
      placeholder: "Add heading",
      empty: !heading,
    });
    parts.push(
      textTag(
        `<mj-text align="${align}" font-family="${ctx.tokens.fonts.heading}" font-size="${type.heading.size}px" font-weight="${type.heading.weight}" line-height="${type.heading.lineHeight}"${trackingAttr(type.heading)} color="${colors.color}" padding="0 0 8px 0">`,
        inner
      )
    );
  }
  if (bodyHtml || ctx.editable) {
    const inner = fieldInner(ctx, section.id, "body", bodyHtml, {
      rich: true,
      block: true,
      placeholder: "Write your story here.",
      empty: !bodyHtml,
    });
    parts.push(
      textTag(
        `<mj-text align="${align}" font-family="${ctx.tokens.fonts.body}" font-size="${type.body.size}px" font-weight="${type.body.weight}" line-height="${type.body.lineHeight}" color="${colors.color}" padding="0">`,
        inner
      )
    );
  }
  return {
    mjml: wrapSection(
      section,
      ctx.tokens,
      `<mj-column width="${ctx.tokens.contentWidth}px">${parts.join("")}</mj-column>`,
      colors
    ),
    text: [heading, bodyText].filter(Boolean).join("\n"),
    links: [],
    warnings: colors.warning ? [colors.warning] : [],
  };
}
