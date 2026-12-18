import type { EmailSection } from "../../document/types";
import { escapePreservingTokens } from "../html";
import { plainTextToHtml, renderRichString } from "../inline";
import { fieldInner, fieldLook, propString, roleDecor, sectionColors, textTag, trackingAttr, wrapSection, type RenderedSection, type SectionContext } from "../section";

function column(
  section: EmailSection,
  heading: string,
  text: string,
  width: number,
  ctx: SectionContext,
  color: string,
  sectionId: string,
  headingField: string,
  textField: string
): string {
  const parts: string[] = [];
  if (heading || ctx.editable) {
    const look = fieldLook(section, headingField, ctx.tokens, { font: ctx.tokens.fonts.heading, style: ctx.tokens.type.heading });
    const decor = roleDecor(section, headingField, ctx.tokens, color);
    const headingHtml = heading ? renderRichString(heading, ctx.tokens.colors.link, ctx.tokens, escapePreservingTokens) : "";
    const inner = fieldInner(ctx, sectionId, headingField, headingHtml, {
      rich: true,
      placeholder: "Add heading",
      empty: !headingHtml,
    });
    parts.push(
      textTag(
        `<mj-text font-family="${look.font}" font-size="${look.style.size}px" font-weight="${look.style.weight}" line-height="${look.style.lineHeight}"${trackingAttr(look.style)} color="${decor.color}"${decor.transform} padding="0 0 8px 0">`,
        inner
      )
    );
  }
  const html = renderRichString(text, ctx.tokens.colors.link, ctx.tokens, plainTextToHtml);
  if (html || ctx.editable) {
    const look = fieldLook(section, textField, ctx.tokens, { font: ctx.tokens.fonts.body, style: ctx.tokens.type.body });
    const decor = roleDecor(section, textField, ctx.tokens, color);
    const inner = fieldInner(ctx, sectionId, textField, html, {
      rich: true,
      block: true,
      placeholder: "Add text",
      empty: !html,
    });
    parts.push(
      textTag(
        `<mj-text font-family="${look.font}" font-size="${look.style.size}px" line-height="${look.style.lineHeight}" color="${decor.color}"${decor.transform} padding="0">`,
        inner
      )
    );
  }
  return `<mj-column width="${width}px">${parts.join("")}</mj-column>`;
}

export function renderTwoColumn(section: EmailSection, ctx: SectionContext): RenderedSection {
  const colors = sectionColors(ctx.tokens, section);
  const width = Math.floor(ctx.tokens.contentWidth / 2);
  const leftHeading = propString(section.props, "leftHeading");
  const leftText = propString(section.props, "leftText");
  const rightHeading = propString(section.props, "rightHeading");
  const rightText = propString(section.props, "rightText");
  return {
    mjml: wrapSection(
      section,
      ctx.tokens,
      `${column(section, leftHeading, leftText, width, ctx, colors.color, section.id, "leftHeading", "leftText")}${column(section, rightHeading, rightText, width, ctx, colors.color, section.id, "rightHeading", "rightText")}`,
      colors
    ),
    text: [leftHeading, leftText, rightHeading, rightText].filter(Boolean).join("\n"),
    links: [],
    warnings: colors.warning ? [colors.warning] : [],
  };
}
