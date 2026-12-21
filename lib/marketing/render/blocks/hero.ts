import type { EmailSection } from "../../document/types";
import { escapeHtml, escapePreservingTokens, safeHref } from "../html";
import { renderRichString } from "../inline";
import { renderAfterText } from "../after-text";
import { storedButtonTextColor } from "../button-color";
import { assembleParts, buttonAfter, editorButton, fieldInner, fieldLook, imageHref, imagePrompt, imageRef, mjImage, photoClass, propString, roleDecor, sectionColors, textTag, trackingAttr, wrapSection, type RenderedSection, type SectionContext } from "../section";
import { imageWidth } from "../tokens";

export function renderHero(section: EmailSection, ctx: SectionContext): RenderedSection {
  const colors = sectionColors(ctx.tokens, section);
  const align = section.align === "center" ? "center" : "left";
  const eyebrow = propString(section.props, "eyebrow");
  const title = propString(section.props, "title");
  const subtitle = propString(section.props, "subtitle");
  const image = imageRef(section.props);
  const photo = imageHref(image, section.props);
  const label = propString(section.props, "ctaLabel");
  const href = safeHref(propString(section.props, "ctaHref"));
  const warnings = colors.warning ? [colors.warning] : [];
  const links = [
    ...(photo ? [{ url: photo, label: image?.alt || photo }] : []),
    ...(href && label ? [{ url: href, label }] : []),
  ];
  const type = ctx.tokens.type;
  const parts: Array<{ key: string; mjml: string }> = [];
  const rich = (value: string) => renderRichString(value, ctx.tokens.colors.link, ctx.tokens, escapePreservingTokens);
  if (image) {
    const width = Math.min(imageWidth(ctx.tokens, image.ratio), ctx.tokens.contentWidth);
    parts.push({ key: "image", mjml: mjImage({ src: image.url, alt: image.alt, width, href: photo, align, padding: "0 0 16px 0", cssClass: photoClass(ctx) }) });
  } else {
    const prompt = imagePrompt(ctx, section.id);
    if (prompt) parts.push({ key: "image", mjml: prompt });
  }
  if (eyebrow || ctx.editable) {
    const look = fieldLook(section, "eyebrow", ctx.tokens, { font: ctx.tokens.fonts.ui, style: type.eyebrow });
    const decor = roleDecor(section, "eyebrow", ctx.tokens, ctx.tokens.colors.brand, ` text-transform="uppercase"`);
    const html = eyebrow ? rich(eyebrow) : "";
    const inner = fieldInner(ctx, section.id, "eyebrow", html, {
      rich: true,
      placeholder: "Add eyebrow",
      empty: !html,
    });
    parts.push({
      key: "eyebrow",
      mjml: textTag(
        `<mj-text align="${align}" font-family="${escapeHtml(look.font)}" font-size="${look.style.size}px" font-weight="${look.style.weight}" line-height="${look.style.lineHeight}" letter-spacing="${look.style.tracking ?? 1.4}px"${decor.transform} color="${escapeHtml(decor.color)}" padding="0 0 8px 0">`,
        inner
      ),
    });
  }
  if (title || ctx.editable) {
    const look = fieldLook(section, "title", ctx.tokens, { font: ctx.tokens.fonts.heading, style: type.title });
    const decor = roleDecor(section, "title", ctx.tokens, colors.color);
    const html = title ? rich(title) : "";
    const inner = fieldInner(ctx, section.id, "title", html, {
      rich: true,
      placeholder: "Add title",
      empty: !html,
    });
    parts.push({
      key: "title",
      mjml: textTag(
        `<mj-text align="${align}" font-family="${escapeHtml(look.font)}" font-size="${look.style.size}px" font-weight="${look.style.weight}" line-height="${look.style.lineHeight}"${trackingAttr(look.style)} color="${escapeHtml(decor.color)}"${decor.transform} padding="0">`,
        inner
      ),
    });
  }
  if (subtitle || ctx.editable) {
    const look = fieldLook(section, "subtitle", ctx.tokens, { font: ctx.tokens.fonts.body, style: type.body });
    const decor = roleDecor(section, "subtitle", ctx.tokens, ctx.tokens.colors.muted);
    const html = subtitle ? rich(subtitle) : "";
    const inner = fieldInner(ctx, section.id, "subtitle", html, {
      rich: true,
      block: true,
      placeholder: "Add subtitle",
      empty: !html,
    });
    parts.push({
      key: "subtitle",
      mjml: textTag(
        `<mj-text align="${align}" font-family="${escapeHtml(look.font)}" font-size="${look.style.size}px" line-height="${look.style.lineHeight}" color="${escapeHtml(decor.color)}"${decor.transform} padding="10px 0 0 0">`,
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
  if (button?.missingHref) warnings.push("hero button href must be http(s) or mailto");
  const after = renderAfterText(section, ctx, align, colors.color);
  const mjml = wrapSection(
    section,
    ctx.tokens,
    `<mj-column width="${ctx.tokens.contentWidth}px">${assembleParts(parts, button?.mjml ?? "", buttonAfter(section.props))}${after.mjml}</mj-column>`,
    colors,
    ctx
  );
  return {
    mjml,
    text: [eyebrow, title, subtitle, photo, label && href ? `${label}: ${href}` : "", after.text].filter(Boolean).join("\n"),
    links,
    warnings,
  };
}
