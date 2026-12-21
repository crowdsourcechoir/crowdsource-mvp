import type { EmailSection } from "../../document/types";
import { escapePreservingTokens, safeHref } from "../html";
import { plainTextToHtml, renderRichString } from "../inline";
import { renderAfterText } from "../after-text";
import { storedButtonTextColor } from "../button-color";
import { assembleParts, buttonAfter, editorButton, fieldInner, fieldLook, imageHref, imagePrompt, imageRef, mjImage, photoClass, propString, roleDecor, sectionColors, textTag, trackingAttr, wrapSection, type RenderedSection, type SectionContext } from "../section";
import { imageWidth } from "../tokens";

export function renderSongGardenInvitation(section: EmailSection, ctx: SectionContext): RenderedSection {
  const colors = sectionColors(ctx.tokens, section);
  const align = section.align === "center" ? "center" : "left";
  const heading = propString(section.props, "heading");
  const text = propString(section.props, "text");
  const label = propString(section.props, "ctaLabel");
  const href = safeHref(propString(section.props, "ctaHref"));
  const image = imageRef(section.props);
  const photo = imageHref(image, section.props);
  const warnings = colors.warning ? [colors.warning] : [];
  const parts: Array<{ key: string; mjml: string }> = [];
  if (image) {
    const width = Math.min(imageWidth(ctx.tokens, image.ratio), ctx.tokens.contentWidth);
    parts.push({ key: "image", mjml: mjImage({ src: image.url, alt: image.alt, width, href: photo, align, padding: "0 0 16px 0", cssClass: photoClass(ctx) }) });
  } else {
    const prompt = imagePrompt(ctx, section.id);
    if (prompt) parts.push({ key: "image", mjml: prompt });
  }
  if (heading || ctx.editable) {
    const look = fieldLook(section, "heading", ctx.tokens, { font: ctx.tokens.fonts.heading, style: ctx.tokens.type.title });
    const decor = roleDecor(section, "heading", ctx.tokens, colors.color);
    const headingHtml = heading ? renderRichString(heading, ctx.tokens.colors.link, ctx.tokens, escapePreservingTokens) : "";
    const inner = fieldInner(ctx, section.id, "heading", headingHtml, {
      rich: true,
      placeholder: "Add heading",
      empty: !headingHtml,
    });
    parts.push({
      key: "heading",
      mjml: textTag(
        `<mj-text align="${align}" font-family="${look.font}" font-size="${look.style.size}px" font-weight="${look.style.weight}" line-height="${look.style.lineHeight}"${trackingAttr(look.style)} color="${decor.color}"${decor.transform} padding="0">`,
        inner
      ),
    });
  }
  const body = renderRichString(text, ctx.tokens.colors.link, ctx.tokens, plainTextToHtml);
  if (body || ctx.editable) {
    const look = fieldLook(section, "text", ctx.tokens, { font: ctx.tokens.fonts.body, style: ctx.tokens.type.body });
    const decor = roleDecor(section, "text", ctx.tokens, colors.color);
    const inner = fieldInner(ctx, section.id, "text", body, {
      rich: true,
      block: true,
      placeholder: "Add invitation",
      empty: !body,
    });
    parts.push({
      key: "text",
      mjml: textTag(
        `<mj-text align="${align}" font-family="${look.font}" font-size="${look.style.size}px" line-height="${look.style.lineHeight}" color="${decor.color}"${decor.transform} padding="10px 0 0 0">`,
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
    align,
    tokens: ctx.tokens,
    padding: "16px 0 0 0",
    textColor: storedButtonTextColor(section.props),
  });
  if (button?.missingHref) warnings.push("song garden button href must be http(s) or mailto");
  const after = renderAfterText(section, ctx, align, colors.color);
  const links = [
    ...(photo ? [{ url: photo, label: image?.alt || photo }] : []),
    ...(href && label ? [{ url: href, label }] : []),
  ];
  return {
    mjml: wrapSection(
      section,
      ctx.tokens,
      `<mj-column width="${ctx.tokens.contentWidth}px">${assembleParts(parts, button?.mjml ?? "", buttonAfter(section.props))}${after.mjml}</mj-column>`,
      colors,
      ctx
    ),
    text: [heading, text, photo, label && href ? `${label}: ${href}` : "", after.text].filter(Boolean).join("\n"),
    links,
    warnings,
  };
}
