import type { EmailSection } from "../../document/types";
import { escapePreservingTokens, safeHref } from "../html";
import { plainTextToHtml } from "../inline";
import { editorButton, fieldInner, imageHref, imagePrompt, imageRef, mjImage, photoClass, propString, sectionColors, textTag, trackingAttr, wrapSection, type RenderedSection, type SectionContext } from "../section";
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
  const parts: string[] = [];
  if (image) {
    const width = Math.min(imageWidth(ctx.tokens, image.ratio), ctx.tokens.contentWidth);
    parts.push(mjImage({ src: image.url, alt: image.alt, width, href: photo, align, padding: "0 0 16px 0", cssClass: photoClass(ctx) }));
  } else {
    const prompt = imagePrompt(ctx, section.id);
    if (prompt) parts.push(prompt);
  }
  if (heading || ctx.editable) {
    const inner = fieldInner(ctx, section.id, "heading", heading ? escapePreservingTokens(heading) : "", {
      placeholder: "Add heading",
      empty: !heading,
    });
    parts.push(
      textTag(
        `<mj-text align="${align}" font-family="${ctx.tokens.fonts.heading}" font-size="${ctx.tokens.type.title.size}px" font-weight="${ctx.tokens.type.title.weight}" line-height="${ctx.tokens.type.title.lineHeight}"${trackingAttr(ctx.tokens.type.title)} color="${colors.color}" padding="0">`,
        inner
      )
    );
  }
  const body = plainTextToHtml(text);
  if (body || ctx.editable) {
    const inner = fieldInner(ctx, section.id, "text", body, {
      block: true,
      placeholder: "Add invitation",
      empty: !body,
    });
    parts.push(
      textTag(
        `<mj-text align="${align}" font-family="${ctx.tokens.fonts.body}" font-size="${ctx.tokens.type.body.size}px" line-height="${ctx.tokens.type.body.lineHeight}" color="${colors.color}" padding="10px 0 0 0">`,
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
  if (button?.missingHref) warnings.push("song garden button href must be http(s) or mailto");
  const links = [
    ...(photo ? [{ url: photo, label: image?.alt || photo }] : []),
    ...(href && label ? [{ url: href, label }] : []),
  ];
  return {
    mjml: wrapSection(section, ctx.tokens, `<mj-column width="${ctx.tokens.contentWidth}px">${parts.join("")}</mj-column>`, colors),
    text: [heading, text, photo, label && href ? `${label}: ${href}` : ""].filter(Boolean).join("\n"),
    links,
    warnings,
  };
}
