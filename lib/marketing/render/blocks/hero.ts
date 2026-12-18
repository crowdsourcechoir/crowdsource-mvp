import type { EmailSection } from "../../document/types";
import { escapeHtml, escapePreservingTokens, safeHref } from "../html";
import { editorButton, fieldInner, fieldLook, imageHref, imagePrompt, imageRef, mjImage, photoClass, propString, roleDecor, sectionColors, textTag, trackingAttr, wrapSection, type RenderedSection, type SectionContext } from "../section";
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
  const parts: string[] = [];
  if (image) {
    const width = Math.min(imageWidth(ctx.tokens, image.ratio), ctx.tokens.contentWidth);
    parts.push(mjImage({ src: image.url, alt: image.alt, width, href: photo, align, padding: "0 0 16px 0", cssClass: photoClass(ctx) }));
  } else {
    const prompt = imagePrompt(ctx, section.id);
    if (prompt) parts.push(prompt);
  }
  if (eyebrow || ctx.editable) {
    const look = fieldLook(section, "eyebrow", ctx.tokens, { font: ctx.tokens.fonts.ui, style: type.eyebrow });
    const decor = roleDecor(section, "eyebrow", ctx.tokens, ctx.tokens.colors.brand, ` text-transform="uppercase"`);
    const inner = fieldInner(ctx, section.id, "eyebrow", eyebrow ? escapePreservingTokens(eyebrow) : "", {
      placeholder: "Add eyebrow",
      empty: !eyebrow,
    });
    parts.push(
      textTag(
        `<mj-text align="${align}" font-family="${escapeHtml(look.font)}" font-size="${look.style.size}px" font-weight="${look.style.weight}" line-height="${look.style.lineHeight}" letter-spacing="${look.style.tracking ?? 1.4}px"${decor.transform} color="${escapeHtml(decor.color)}" padding="0 0 8px 0">`,
        inner
      )
    );
  }
  if (title || ctx.editable) {
    const look = fieldLook(section, "title", ctx.tokens, { font: ctx.tokens.fonts.heading, style: type.title });
    const decor = roleDecor(section, "title", ctx.tokens, colors.color);
    const inner = fieldInner(ctx, section.id, "title", title ? escapePreservingTokens(title) : "", {
      placeholder: "Add title",
      empty: !title,
    });
    parts.push(
      textTag(
        `<mj-text align="${align}" font-family="${escapeHtml(look.font)}" font-size="${look.style.size}px" font-weight="${look.style.weight}" line-height="${look.style.lineHeight}"${trackingAttr(look.style)} color="${escapeHtml(decor.color)}"${decor.transform} padding="0">`,
        inner
      )
    );
  }
  if (subtitle || ctx.editable) {
    const look = fieldLook(section, "subtitle", ctx.tokens, { font: ctx.tokens.fonts.body, style: type.body });
    const decor = roleDecor(section, "subtitle", ctx.tokens, ctx.tokens.colors.muted);
    const inner = fieldInner(ctx, section.id, "subtitle", subtitle ? escapePreservingTokens(subtitle) : "", {
      placeholder: "Add subtitle",
      empty: !subtitle,
    });
    parts.push(
      textTag(
        `<mj-text align="${align}" font-family="${escapeHtml(look.font)}" font-size="${look.style.size}px" line-height="${look.style.lineHeight}" color="${escapeHtml(decor.color)}"${decor.transform} padding="10px 0 0 0">`,
        inner
      )
    );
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
  });
  if (button?.mjml) parts.push(button.mjml);
  if (button?.missingHref) warnings.push("hero button href must be http(s) or mailto");
  const mjml = wrapSection(
    section,
    ctx.tokens,
    `<mj-column width="${ctx.tokens.contentWidth}px">${parts.join("")}</mj-column>`,
    colors
  );
  return {
    mjml,
    text: [eyebrow, title, subtitle, photo, label && href ? `${label}: ${href}` : ""].filter(Boolean).join("\n"),
    links,
    warnings,
  };
}
