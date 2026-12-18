import type { EmailSection } from "../../document/types";
import { escapeHtml, escapePreservingTokens, safeHref } from "../html";
import { plainTextToHtml } from "../inline";
import { fieldInner, imageHref, imagePrompt, imageRef, mjImage, photoClass, propString, sectionColors, textTag, trackingAttr, wrapSection, type RenderedSection, type SectionContext } from "../section";
import { imageWidth } from "../tokens";

export function renderArtistFeature(section: EmailSection, ctx: SectionContext): RenderedSection {
  const colors = sectionColors(ctx.tokens, section);
  const name = propString(section.props, "name");
  const role = propString(section.props, "role");
  const bio = plainTextToHtml(propString(section.props, "bio"));
  const href = safeHref(propString(section.props, "href"));
  const image = imageRef(section.props);
  const photo = imageHref(image, section.props);
  const warnings = colors.warning ? [colors.warning] : [];
  const imageColumn = image ? Math.min(imageWidth(ctx.tokens, image.ratio), 200) : 0;
  const textWidth = ctx.tokens.contentWidth - imageColumn;
  const imageMjml = image
    ? `<mj-column width="${imageColumn}px">${mjImage({ src: image.url, alt: image.alt || name, width: imageColumn, href: photo, cssClass: photoClass(ctx) })}</mj-column>`
    : "";
  const parts: string[] = [];
  if (!image) {
    const prompt = imagePrompt(ctx, section.id);
    if (prompt) parts.push(prompt);
  }
  if (name || ctx.editable) {
    const nameHtml = href
      ? `<a href="${escapeHtml(href)}" style="color:${colors.color};text-decoration:none;">${escapePreservingTokens(name)}</a>`
      : escapePreservingTokens(name);
    const inner = fieldInner(ctx, section.id, "name", name ? nameHtml : "", {
      placeholder: "Add name",
      href: href ?? "",
      empty: !name,
    });
    parts.push(
      textTag(
        `<mj-text font-family="${ctx.tokens.fonts.heading}" font-size="${ctx.tokens.type.heading.size}px" font-weight="${ctx.tokens.type.heading.weight}" line-height="${ctx.tokens.type.heading.lineHeight}"${trackingAttr(ctx.tokens.type.heading)} color="${colors.color}" padding="0">`,
        inner
      )
    );
  }
  if (role || ctx.editable) {
    const inner = fieldInner(ctx, section.id, "role", role ? escapePreservingTokens(role) : "", {
      placeholder: "Add role",
      empty: !role,
    });
    parts.push(
      textTag(
        `<mj-text font-family="${ctx.tokens.fonts.ui}" font-size="${ctx.tokens.type.eyebrow.size}px" font-weight="${ctx.tokens.type.eyebrow.weight}" letter-spacing="${ctx.tokens.type.eyebrow.tracking ?? 3.4}px" text-transform="uppercase" color="${ctx.tokens.colors.muted}" padding="4px 0 8px 0">`,
        inner
      )
    );
  }
  if (bio || ctx.editable) {
    const inner = fieldInner(ctx, section.id, "bio", bio, {
      block: true,
      placeholder: "Add bio",
      empty: !bio,
    });
    parts.push(
      textTag(
        `<mj-text font-family="${ctx.tokens.fonts.body}" font-size="${ctx.tokens.type.body.size}px" line-height="${ctx.tokens.type.body.lineHeight}" color="${colors.color}" padding="0">`,
        inner
      )
    );
  }
  const links = [
    ...(photo ? [{ url: photo, label: image?.alt || name || photo }] : []),
    ...(href && name ? [{ url: href, label: name }] : []),
  ];
  return {
    mjml: wrapSection(section, ctx.tokens, `${imageMjml}<mj-column width="${textWidth}px">${parts.join("")}</mj-column>`, colors),
    text: [name, role, propString(section.props, "bio"), photo, href].filter(Boolean).join("\n"),
    links,
    warnings,
  };
}
