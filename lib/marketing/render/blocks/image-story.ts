import type { EmailSection } from "../../document/types";
import { escapePreservingTokens, safeHref } from "../html";
import { inlineDocumentToHtml, inlineToPlainText, plainTextToHtml, renderRichString } from "../inline";
import { renderAfterText } from "../after-text";
import { storedButtonTextColor } from "../button-color";
import { assembleParts, buttonAfter, editorButton, fieldInner, fieldLook, imageHref, imagePrompt, imageRef, mjImage, photoClass, propString, roleDecor, sectionColors, sectionPadding, textTag, trackingAttr, type RenderedSection, type SectionContext } from "../section";
import { imageWidth } from "../tokens";

export function renderImageStory(section: EmailSection, ctx: SectionContext): RenderedSection {
  const colors = sectionColors(ctx.tokens, section);
  const image = imageRef(section.props);
  const heading = propString(section.props, "heading");
  const text = propString(section.props, "text");
  const bodyHtml = text
    ? renderRichString(text, ctx.tokens.colors.link, ctx.tokens, plainTextToHtml)
    : inlineDocumentToHtml(section.props.body, ctx.tokens.colors.link, ctx.tokens);
  const bodyText = text || inlineToPlainText(section.props.body);
  const photo = imageHref(image, section.props);
  const label = propString(section.props, "ctaLabel");
  const href = safeHref(propString(section.props, "ctaHref"));
  const warnings = colors.warning ? [colors.warning] : [];
  const imageColumn = image
    ? Math.min(imageWidth(ctx.tokens, image.ratio), Math.floor(ctx.tokens.contentWidth * 0.46))
    : 0;
  const textColumn = ctx.tokens.contentWidth - imageColumn;
  const position = section.props.imagePosition === "right" ? "right" : "left";
  const imageMjml = image
    ? `<mj-column width="${imageColumn}px">${mjImage({ src: image.url, alt: image.alt, width: imageColumn, href: photo, cssClass: photoClass(ctx) })}</mj-column>`
    : "";
  const textParts: Array<{ key: string; mjml: string }> = [];
  if (!image) {
    const prompt = imagePrompt(ctx, section.id);
    if (prompt) textParts.push({ key: "image", mjml: prompt });
  }
  if (heading || ctx.editable) {
    const look = fieldLook(section, "heading", ctx.tokens, { font: ctx.tokens.fonts.heading, style: ctx.tokens.type.heading });
    const decor = roleDecor(section, "heading", ctx.tokens, colors.color);
    const headingHtml = heading ? renderRichString(heading, ctx.tokens.colors.link, ctx.tokens, escapePreservingTokens) : "";
    const inner = fieldInner(ctx, section.id, "heading", headingHtml, {
      rich: true,
      placeholder: "Add heading",
      empty: !headingHtml,
    });
    textParts.push({
      key: "heading",
      mjml: textTag(
        `<mj-text font-family="${look.font}" font-size="${look.style.size}px" font-weight="${look.style.weight}" line-height="${look.style.lineHeight}"${trackingAttr(look.style)} color="${decor.color}"${decor.transform} padding="0 0 8px 0">`,
        inner
      ),
    });
  }
  if (bodyHtml || ctx.editable) {
    const look = fieldLook(section, "text", ctx.tokens, { font: ctx.tokens.fonts.body, style: ctx.tokens.type.body });
    const decor = roleDecor(section, "text", ctx.tokens, colors.color);
    const inner = fieldInner(ctx, section.id, "text", bodyHtml, {
      rich: true,
      block: true,
      placeholder: "Add story",
      empty: !bodyHtml,
    });
    textParts.push({
      key: "text",
      mjml: textTag(
        `<mj-text font-family="${look.font}" font-size="${look.style.size}px" line-height="${look.style.lineHeight}" color="${decor.color}"${decor.transform} padding="0">`,
        inner
      ),
    });
  }
  const button = editorButton({
    ctx,
    sectionId: section.id,
    field: "ctaLabel",
    label,
    href,
    align: "left",
    tokens: ctx.tokens,
    padding: "12px 0 0 0",
    textColor: storedButtonTextColor(section.props),
  });
  if (button?.missingHref) warnings.push("image story button href must be http(s) or mailto");
  const after = renderAfterText(section, ctx, "left", colors.color);
  const textMjml = `<mj-column width="${textColumn || ctx.tokens.contentWidth}px">${assembleParts(textParts, button?.mjml ?? "", buttonAfter(section.props))}${after.mjml}</mj-column>`;
  const direction = position === "right" ? "rtl" : "ltr";
  const hidden = section.hideOnMobile ? ' css-class="hide-on-mobile"' : "";
  const mjml = `<mj-section background-color="${colors.background}" padding="${sectionPadding(section, ctx.tokens, ctx)}" direction="${direction}"${hidden}>${imageMjml}${textMjml}</mj-section>`;
  return {
    mjml,
    text: [heading, bodyText, photo, label && href ? `${label}: ${href}` : "", after.text].filter(Boolean).join("\n"),
    links: [...(photo ? [{ url: photo, label: image?.alt || photo }] : []), ...(href && label ? [{ url: href, label }] : [])],
    warnings,
  };
}
