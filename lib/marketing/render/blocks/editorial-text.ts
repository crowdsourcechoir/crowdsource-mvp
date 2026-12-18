import type { EmailSection } from "../../document/types";
import { escapePreservingTokens } from "../html";
import { inlineDocumentToHtml, inlineToPlainText, plainTextToHtml } from "../inline";
import { fieldInner, fieldLook, propString, roleDecor, sectionColors, textTag, trackingAttr, wrapSection, type RenderedSection, type SectionContext } from "../section";

export function renderEditorialText(section: EmailSection, ctx: SectionContext): RenderedSection {
  const colors = sectionColors(ctx.tokens, section);
  const align = section.align === "center" ? "center" : "left";
  const heading = propString(section.props, "heading");
  const text = propString(section.props, "text");
  const bodyHtml = text
    ? plainTextToHtml(text)
    : inlineDocumentToHtml(section.props.body, ctx.tokens.colors.link, ctx.tokens);
  const bodyText = text || inlineToPlainText(section.props.body);
  const type = ctx.tokens.type;
  const parts: string[] = [];
  if (heading || ctx.editable) {
    const look = fieldLook(section, "heading", ctx.tokens, { font: ctx.tokens.fonts.heading, style: type.heading });
    const decor = roleDecor(section, "heading", ctx.tokens, colors.color);
    const inner = fieldInner(ctx, section.id, "heading", heading ? escapePreservingTokens(heading) : "", {
      placeholder: "Add heading",
      empty: !heading,
    });
    parts.push(
      textTag(
        `<mj-text align="${align}" font-family="${look.font}" font-size="${look.style.size}px" font-weight="${look.style.weight}" line-height="${look.style.lineHeight}"${trackingAttr(look.style)} color="${decor.color}"${decor.transform} padding="0 0 8px 0">`,
        inner
      )
    );
  }
  if (bodyHtml || ctx.editable) {
    const look = fieldLook(section, "body", ctx.tokens, { font: ctx.tokens.fonts.body, style: type.body });
    const decor = roleDecor(section, "body", ctx.tokens, colors.color);
    const inner = fieldInner(ctx, section.id, "body", bodyHtml, {
      rich: true,
      block: true,
      placeholder: "Write your story here.",
      empty: !bodyHtml,
    });
    parts.push(
      textTag(
        `<mj-text align="${align}" font-family="${look.font}" font-size="${look.style.size}px" font-weight="${look.style.weight}" line-height="${look.style.lineHeight}" color="${decor.color}"${decor.transform} padding="0">`,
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
