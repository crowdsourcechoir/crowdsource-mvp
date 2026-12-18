import type { EmailSection } from "../../document/types";
import { escapeHtml, escapePreservingTokens, safeHref } from "../html";
import { plainTextToHtml, renderRichString } from "../inline";
import { fieldInner, fieldLook, imageHref, imagePrompt, imageRef, mjImage, photoClass, propString, roleDecor, sectionColors, textTag, trackingAttr, wrapSection, type RenderedSection, type SectionContext } from "../section";
import { imageWidth } from "../tokens";

export function renderArtistFeature(section: EmailSection, ctx: SectionContext): RenderedSection {
  const colors = sectionColors(ctx.tokens, section);
  const name = propString(section.props, "name");
  const role = propString(section.props, "role");
  const bio = renderRichString(propString(section.props, "bio"), ctx.tokens.colors.link, ctx.tokens, plainTextToHtml);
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
    const look = fieldLook(section, "name", ctx.tokens, { font: ctx.tokens.fonts.heading, style: ctx.tokens.type.heading });
    const decor = roleDecor(section, "name", ctx.tokens, colors.color);
    parts.push(
      textTag(
        `<mj-text font-family="${look.font}" font-size="${look.style.size}px" font-weight="${look.style.weight}" line-height="${look.style.lineHeight}"${trackingAttr(look.style)} color="${decor.color}"${decor.transform} padding="0">`,
        inner
      )
    );
  }
  if (role || ctx.editable) {
    const inner = fieldInner(ctx, section.id, "role", role ? escapePreservingTokens(role) : "", {
      placeholder: "Add role",
      empty: !role,
    });
    const look = fieldLook(section, "role", ctx.tokens, { font: ctx.tokens.fonts.ui, style: ctx.tokens.type.eyebrow });
    const decor = roleDecor(section, "role", ctx.tokens, ctx.tokens.colors.muted, ` text-transform="uppercase"`);
    parts.push(
      textTag(
        `<mj-text font-family="${look.font}" font-size="${look.style.size}px" font-weight="${look.style.weight}" letter-spacing="${look.style.tracking ?? 3.4}px"${decor.transform} color="${decor.color}" padding="4px 0 8px 0">`,
        inner
      )
    );
  }
  if (bio || ctx.editable) {
    const inner = fieldInner(ctx, section.id, "bio", bio, {
      rich: true,
      block: true,
      placeholder: "Add bio",
      empty: !bio,
    });
    const look = fieldLook(section, "bio", ctx.tokens, { font: ctx.tokens.fonts.body, style: ctx.tokens.type.body });
    const decor = roleDecor(section, "bio", ctx.tokens, colors.color);
    parts.push(
      textTag(
        `<mj-text font-family="${look.font}" font-size="${look.style.size}px" line-height="${look.style.lineHeight}" color="${decor.color}"${decor.transform} padding="0">`,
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
