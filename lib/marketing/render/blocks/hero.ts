import type { EmailSection } from "../../document/types";
import { escapeHtml, escapePreservingTokens, safeHref } from "../html";
import { editorButton, fieldInner, imageHref, imagePrompt, imageRef, mjImage, photoClass, propString, sectionColors, textTag, trackingAttr, wrapSection, type RenderedSection, type SectionContext } from "../section";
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
    const inner = fieldInner(ctx, section.id, "eyebrow", eyebrow ? escapePreservingTokens(eyebrow) : "", {
      placeholder: "Add eyebrow",
      empty: !eyebrow,
    });
    parts.push(
      textTag(
        `<mj-text align="${align}" font-family="${escapeHtml(ctx.tokens.fonts.ui)}" font-size="${type.eyebrow.size}px" font-weight="${type.eyebrow.weight}" line-height="${type.eyebrow.lineHeight}" letter-spacing="${type.eyebrow.tracking ?? 1.4}px" text-transform="uppercase" color="${escapeHtml(ctx.tokens.colors.brand)}" padding="0 0 8px 0">`,
        inner
      )
    );
  }
  if (title || ctx.editable) {
    const inner = fieldInner(ctx, section.id, "title", title ? escapePreservingTokens(title) : "", {
      placeholder: "Add title",
      empty: !title,
    });
    parts.push(
      textTag(
        `<mj-text align="${align}" font-family="${escapeHtml(ctx.tokens.fonts.heading)}" font-size="${type.title.size}px" font-weight="${type.title.weight}" line-height="${type.title.lineHeight}"${trackingAttr(type.title)} color="${escapeHtml(colors.color)}" padding="0">`,
        inner
      )
    );
  }
  if (subtitle || ctx.editable) {
    const inner = fieldInner(ctx, section.id, "subtitle", subtitle ? escapePreservingTokens(subtitle) : "", {
      placeholder: "Add subtitle",
      empty: !subtitle,
    });
    parts.push(
      textTag(
        `<mj-text align="${align}" font-family="${escapeHtml(ctx.tokens.fonts.body)}" font-size="${type.body.size}px" line-height="${type.body.lineHeight}" color="${escapeHtml(ctx.tokens.colors.muted)}" padding="10px 0 0 0">`,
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
