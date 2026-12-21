import type { EmailSection } from "../../document/types";
import { escapePreservingTokens, safeHref } from "../html";
import { renderRichString } from "../inline";
import { renderAfterText } from "../after-text";
import { storedButtonTextColor } from "../button-color";
import { assembleParts, buttonAfter, editorButton, fieldInner, fieldLook, fieldRole, imageHref, imagePrompt, imageRef, mjImage, photoClass, propString, roleDecor, sectionColors, textTag, trackingAttr, wrapSection, type RenderedSection, type SectionContext } from "../section";
import { imageWidth } from "../tokens";

function pick(override: string, fallback: string | null | undefined): string {
  return override.trim() || fallback || "";
}

export function renderEvent(section: EmailSection, ctx: SectionContext): RenderedSection {
  const colors = sectionColors(ctx.tokens, section);
  const resolved = ctx.event;
  const title = pick(propString(section.props, "title"), resolved?.title) || "Event";
  const description = pick(propString(section.props, "description"), resolved?.description);
  const venue = pick(propString(section.props, "venue"), resolved?.venue);
  const date = pick(propString(section.props, "date"), resolved?.date);
  const href = safeHref(pick(propString(section.props, "href"), resolved?.url));
  const label = pick(propString(section.props, "ctaLabel"), resolved?.ctaText) || "Open event";
  const image = imageRef(section.props) ?? (resolved?.heroImage ? { assetId: null, url: resolved.heroImage, alt: title, ratio: "landscape" as const } : null);
  const photo = imageHref(image, section.props);
  const warnings = colors.warning ? [colors.warning] : [];
  const parts: Array<{ key: string; mjml: string }> = [];
  const rich = (value: string) => renderRichString(value, ctx.tokens.colors.link, ctx.tokens, escapePreservingTokens);
  if (image) {
    const width = Math.min(imageWidth(ctx.tokens, image.ratio), ctx.tokens.contentWidth);
    parts.push({ key: "image", mjml: mjImage({ src: image.url, alt: image.alt, width, href: photo, padding: "0 0 12px 0", cssClass: photoClass(ctx) }) });
  } else {
    const prompt = imagePrompt(ctx, section.id);
    if (prompt) parts.push({ key: "image", mjml: prompt });
  }
  parts.push({
    key: "bloom",
    mjml: `<mj-text font-family="${ctx.tokens.fonts.ui}" font-size="${ctx.tokens.type.eyebrow.size}px" font-weight="${ctx.tokens.type.eyebrow.weight}" letter-spacing="${ctx.tokens.type.eyebrow.tracking ?? 3.4}px" text-transform="uppercase" color="${ctx.tokens.colors.brand}" padding="0 0 8px 0">Bloom</mj-text>`,
  });
  const titleHtml = rich(title);
  const titleInner = fieldInner(ctx, section.id, "title", titleHtml, { rich: true, placeholder: "Add title", empty: !title.trim() });
  const titleLook = fieldLook(section, "title", ctx.tokens, { font: ctx.tokens.fonts.heading, style: ctx.tokens.type.heading });
  const titleDecor = roleDecor(section, "title", ctx.tokens, colors.color);
  parts.push({
    key: "title",
    mjml: textTag(
      `<mj-text font-family="${titleLook.font}" font-size="${titleLook.style.size}px" font-weight="${titleLook.style.weight}" line-height="${titleLook.style.lineHeight}"${trackingAttr(titleLook.style)} color="${titleDecor.color}"${titleDecor.transform} padding="0">`,
      titleInner
    ),
  });
  const meta = [date, venue].filter(Boolean).join(" · ");
  if (!ctx.editable) {
    if (meta) {
      parts.push({
        key: "date",
        mjml: `<mj-text font-size="${ctx.tokens.type.small.size}px" color="${ctx.tokens.colors.muted}" padding="6px 0 0 0">${escapePreservingTokens(meta)}</mj-text>`,
      });
    }
  } else {
    if (date || ctx.editable) {
      const inner = fieldInner(ctx, section.id, "date", date ? escapePreservingTokens(date) : "", { placeholder: "Add date", empty: !date });
      parts.push({ key: "date", mjml: textTag(`<mj-text font-size="${ctx.tokens.type.small.size}px" color="${ctx.tokens.colors.muted}" padding="6px 0 0 0">`, inner) });
    }
    if (venue || ctx.editable) {
      const inner = fieldInner(ctx, section.id, "venue", venue ? escapePreservingTokens(venue) : "", { placeholder: "Add venue", empty: !venue });
      parts.push({ key: "venue", mjml: textTag(`<mj-text font-size="${ctx.tokens.type.small.size}px" color="${ctx.tokens.colors.muted}" padding="2px 0 0 0">`, inner) });
    }
  }
  if (description || ctx.editable) {
    const descriptionHtml = description ? rich(description) : "";
    const inner = fieldInner(ctx, section.id, "description", descriptionHtml, {
      rich: true,
      block: true,
      placeholder: "Add description",
      empty: !descriptionHtml,
    });
    const role = fieldRole(section, "description");
    const look = fieldLook(section, "description", ctx.tokens, { font: ctx.tokens.fonts.body, style: ctx.tokens.type.body });
    const decor = roleDecor(section, "description", ctx.tokens, colors.color);
    const family = role ? `font-family="${look.font}" ` : "";
    parts.push({
      key: "description",
      mjml: textTag(
        `<mj-text ${family}font-size="${look.style.size}px" line-height="${look.style.lineHeight}" color="${decor.color}"${decor.transform} padding="10px 0 0 0">`,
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
    padding: "16px 0 0 0",
    textColor: storedButtonTextColor(section.props),
  });
  if (!href || button?.missingHref) warnings.push("event href must be http(s) or mailto");
  const after = renderAfterText(section, ctx, "left", colors.color);
  return {
    mjml: wrapSection(
      section,
      ctx.tokens,
      `<mj-column width="${ctx.tokens.contentWidth}px">${assembleParts(parts, button?.mjml ?? "", buttonAfter(section.props))}${after.mjml}</mj-column>`,
      colors,
      ctx
    ),
    text: [title, meta, description, photo, href ? `${label}: ${href}` : "", after.text].filter(Boolean).join("\n"),
    links: [...(photo ? [{ url: photo, label: image?.alt || photo }] : []), ...(href ? [{ url: href, label }] : [])],
    warnings,
  };
}
