import type { EmailSection, ImageRatio, ImageRef } from "../document/types";
import { escapeHtml, escapePreservingTokens, safeHref } from "./html";
import type { EventBlockData } from "./event-data";
import { normalizeButtonTextColor } from "./button-color";
import type { EmailDesignTokens, EmailTypeStyle } from "./tokens";

export type EmailLink = { url: string; label: string };

export type RenderedSection = {
  mjml: string;
  text: string;
  links: EmailLink[];
  warnings: string[];
};

export type SectionContext = {
  tokens: EmailDesignTokens;
  companyName: string;
  physicalAddress: string;
  event?: EventBlockData | null;
  /** Editor preview only. Sends leave this unset so empty fields stay out of the email. */
  editable?: boolean;
  /** Pull this section closer to a button above it. */
  tightTop?: boolean;
  /** Pull the next headingless text section closer to a button. */
  tightBottom?: boolean;
};

export function propString(props: Record<string, unknown>, key: string): string {
  const value = props[key];
  return typeof value === "string" ? value : "";
}

export function imageRef(props: Record<string, unknown>, key = "image"): ImageRef | null {
  const image = props[key];
  if (!image || typeof image !== "object") return null;
  const record = image as { url?: unknown; alt?: unknown; ratio?: unknown; href?: unknown };
  if (typeof record.url !== "string" || !record.url.trim()) return null;
  const ratio: ImageRatio =
    record.ratio === "portrait" || record.ratio === "square" || record.ratio === "landscape" ? record.ratio : "landscape";
  const href = typeof record.href === "string" && record.href.trim() ? record.href.trim() : null;
  return {
    assetId: null,
    url: record.url.trim(),
    alt: typeof record.alt === "string" ? record.alt : "",
    ratio,
    ...(href ? { href } : {}),
  };
}

/** Photo click-through. An image href wins, then photoHref, then a legacy section href when asked. */
export function imageHref(
  image: { href?: string | null } | null,
  props: Record<string, unknown>,
  legacyProp?: "href"
): string | null {
  const direct = typeof image?.href === "string" ? safeHref(image.href) : null;
  if (direct) return direct;
  const photo = safeHref(propString(props, "photoHref"));
  if (photo) return photo;
  if (legacyProp) return safeHref(propString(props, legacyProp));
  return null;
}

/** Uploaded files land with the filename as alt. Inbox previews print that name, so leave it out of the email. */
export function inboxImageAlt(alt: string, src: string): string {
  const trimmed = alt.trim();
  if (!trimmed) return "";
  if (/\.(avif|gif|jpe?g|png|svg|webp)$/i.test(trimmed)) return "";
  if (/-\d+$/.test(trimmed)) return "";
  const path = src.split("?")[0] ?? "";
  let file = path.split("/").pop() ?? "";
  try {
    file = decodeURIComponent(file);
  } catch {
    file = path.split("/").pop() ?? "";
  }
  const stem = file.replace(/\.[^.]+$/, "");
  if (stem && stem.toLowerCase() === trimmed.toLowerCase()) return "";
  return trimmed;
}

export function mjImage(input: {
  src: string;
  alt: string;
  width: number;
  href?: string | null;
  align?: "left" | "center";
  padding?: string;
  cssClass?: string;
}): string {
  const href = input.href ? ` href="${escapeHtml(input.href)}"` : "";
  const align = input.align ? ` align="${input.align}"` : "";
  const css = input.cssClass ? ` css-class="${escapeHtml(input.cssClass)}"` : "";
  const alt = inboxImageAlt(input.alt, input.src);
  return `<mj-image src="${escapeHtml(input.src)}" alt="${escapeHtml(alt)}" width="${input.width}px" fluid-on-mobile="true"${href} padding="${input.padding ?? "0"}"${align}${css} />`;
}

export function photoClass(ctx: SectionContext, index?: number): string | undefined {
  if (!ctx.editable) return undefined;
  return index == null ? "csc-photo" : `csc-photo csc-photo-${index}`;
}

function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const channel = (value: number) => {
    const s = value / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const r = channel((n >> 16) & 255);
  const g = channel((n >> 8) & 255);
  const b = channel(n & 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function sectionColors(
  tokens: EmailDesignTokens,
  section: EmailSection
): { background: string; color: string; warning?: string } {
  if (section.background === "surface") return { background: tokens.colors.surface, color: tokens.colors.ink };
  if (section.background === "brand") return { background: tokens.colors.brand, color: tokens.colors.brandInk };
  if (section.background === "ink") return { background: tokens.colors.ink, color: tokens.colors.canvas };
  if (section.background === "custom") {
    const hex = section.customBackground ?? "";
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) {
      return { background: tokens.colors.canvas, color: tokens.colors.ink, warning: "custom background must be #rrggbb" };
    }
    const light = luminance(hex);
    const color = light > 0.45 ? tokens.colors.canvas : tokens.colors.ink;
    const warning = light > 0.25 && light < 0.75 ? "custom background may be low contrast" : undefined;
    return { background: hex, color, warning };
  }
  return { background: tokens.colors.canvas, color: tokens.colors.ink };
}

export function trackingAttr(style: Pick<EmailTypeStyle, "tracking">): string {
  return style.tracking ? ` letter-spacing="${style.tracking}px"` : "";
}

/** Same choices as the pitch editor, mapped onto the email type scale and brand fonts. */
export const TEXT_STYLE_ROLES = ["title", "heading", "heading2", "heading3", "kicker", "line", "paragraph"] as const;
export type TextStyleRole = (typeof TEXT_STYLE_ROLES)[number];

export function isTextStyleRole(value: string): value is TextStyleRole {
  return (TEXT_STYLE_ROLES as readonly string[]).includes(value);
}

type TextLook = { font: string; style: EmailTypeStyle; transform?: "uppercase"; color?: string };

/** Email-safe sizes. Heading 2 and Heading 3 sit between the heading and body tokens. */
export function textRoleLook(role: string, tokens: EmailDesignTokens): TextLook | null {
  const type = tokens.type;
  if (role === "title") return { font: tokens.fonts.heading, style: type.title, transform: "uppercase" };
  if (role === "heading") return { font: tokens.fonts.heading, style: type.heading, transform: "uppercase" };
  if (role === "heading2") return { font: tokens.fonts.heading, style: { size: 22, lineHeight: 1.05, weight: 400, tracking: 0.3 } };
  if (role === "heading3") return { font: tokens.fonts.heading, style: { size: 18, lineHeight: 1.15, weight: 400 } };
  if (role === "kicker") return { font: tokens.fonts.ui, style: type.eyebrow, transform: "uppercase", color: tokens.colors.brand };
  if (role === "line") {
    return { font: tokens.fonts.heading, style: { size: 22, lineHeight: 1, weight: 400, tracking: 0.4 }, transform: "uppercase", color: tokens.colors.brand };
  }
  if (role === "paragraph" || role === "body") return { font: tokens.fonts.body, style: type.body };
  if (role === "small") return { font: tokens.fonts.ui, style: type.small };
  return null;
}

export function textRoleCss(role: string, tokens: EmailDesignTokens): string {
  const look = textRoleLook(role, tokens);
  if (!look) return "";
  const parts = [
    `font-family:${look.font}`,
    `font-size:${look.style.size}px`,
    `line-height:${look.style.lineHeight}`,
    `font-weight:${look.style.weight}`,
  ];
  if (look.style.tracking) parts.push(`letter-spacing:${look.style.tracking}px`);
  if (look.transform) parts.push(`text-transform:${look.transform}`);
  if (look.color) parts.push(`color:${look.color}`);
  parts.push("margin:0");
  return parts.join(";");
}

export function fieldRole(section: EmailSection, field: string): string {
  const styles = section.props.fieldStyles;
  if (!styles || typeof styles !== "object" || Array.isArray(styles)) return "";
  const role = (styles as Record<string, unknown>)[field];
  return typeof role === "string" ? role : "";
}

/** Per-field style chosen in the editor. Absent values keep the block's original type. */
export function fieldLook(
  section: EmailSection,
  field: string,
  tokens: EmailDesignTokens,
  fallback: { font: string; style: EmailTypeStyle }
): TextLook {
  return textRoleLook(fieldRole(section, field), tokens) ?? fallback;
}

/** Color and text-transform for a chosen role. With no role, the fallbacks are returned unchanged. */
export function roleDecor(
  section: EmailSection,
  field: string,
  tokens: EmailDesignTokens,
  fallbackColor: string,
  fallbackTransform = ""
): { color: string; transform: string } {
  const look = textRoleLook(fieldRole(section, field), tokens);
  if (!look) return { color: fallbackColor, transform: fallbackTransform };
  return { color: look.color ?? fallbackColor, transform: look.transform ? ` text-transform="${look.transform}"` : "" };
}

export function mjButton(input: {
  align: "left" | "center";
  href: string;
  label: string;
  tokens: EmailDesignTokens;
  outline?: boolean;
  padding?: string;
  /** Already escaped editor markup. Sends omit this and escape `label`. */
  labelHtml?: string;
  extraClass?: string;
  /** Chosen label color. Omitted keeps the default ink so existing sends stay the same. */
  textColor?: string | null;
}): string {
  const outline = input.outline === true;
  const background = outline ? "transparent" : input.tokens.colors.brand;
  const chosen = normalizeButtonTextColor(input.textColor);
  const color = chosen ?? (outline ? input.tokens.colors.link : input.tokens.colors.brandInk);
  const border = outline ? ` border="1px solid ${input.tokens.colors.link}"` : "";
  const button = input.tokens.button;
  const css = ["csc-btn", chosen ? "csc-btn-ink" : "", input.extraClass].filter(Boolean).join(" ");
  const inner = input.labelHtml ?? escapePreservingTokens(input.label);
  return `<mj-button css-class="${css}" align="${input.align}" href="${escapeHtml(input.href)}" background-color="${escapeHtml(background)}" color="${escapeHtml(color)}"${border} font-family="${escapeHtml(input.tokens.fonts.ui)}" font-size="${button.fontSize}px" font-weight="700" border-radius="${input.tokens.radii.button}px" inner-padding="${button.paddingY}px ${button.paddingX}px" padding="${input.padding ?? "0"}">${inner}</mj-button>`;
}

/** Wrap a text run so the editor can type in the compiled email. Sends skip this. */
export function fieldInner(
  ctx: SectionContext,
  sectionId: string,
  field: string,
  html: string,
  options?: { rich?: boolean; href?: string; placeholder?: string; empty?: boolean; block?: boolean }
): { html: string; cssClass: string } {
  if (!ctx.editable) return { html, cssClass: "" };
  const placeholder = options?.placeholder ?? "";
  const empty = options?.empty ?? false;
  const rich = options?.rich ? ' data-csc-rich="1"' : "";
  const href = options && "href" in options ? ` data-csc-href="${escapeHtml(options.href ?? "")}"` : "";
  const body = empty ? escapeHtml(placeholder) : html;
  const tag = options?.block ? "div" : "span";
  const headingSlot = empty && (field === "heading" || field === "leftHeading" || field === "rightHeading");
  return {
    html: `<${tag} class="csc-edit${empty ? " csc-placeholder" : ""}" data-csc-section="${escapeHtml(sectionId)}" data-csc-field="${escapeHtml(field)}"${rich}${href} data-csc-placeholder="${escapeHtml(placeholder)}">${body}</${tag}>`,
    cssClass: empty ? (headingSlot ? "csc-optional csc-heading-slot" : "csc-optional") : "",
  };
}

export function textTag(open: string, inner: { html: string; cssClass: string }): string {
  const withClass = inner.cssClass ? open.replace("<mj-text", `<mj-text css-class="${inner.cssClass}"`) : open;
  return `${withClass}${inner.html}</mj-text>`;
}

const EDITOR_BUTTON_HREF = "https://app.crowdsourcechoir.com";

/** A button the editor can relabel. Omitted from sends until both label and href exist. */
export function editorButton(input: {
  ctx: SectionContext;
  sectionId: string;
  field: string;
  label: string;
  href: string | null;
  align: "left" | "center";
  tokens: EmailDesignTokens;
  padding?: string;
  outline?: boolean;
  textColor?: string | null;
}): { mjml: string; missingHref: boolean } | null {
  const label = input.label.trim();
  const href = input.href;
  if (!input.ctx.editable) {
    if (label && href) {
      return {
        mjml: mjButton({
          align: input.align,
          href,
          label,
          tokens: input.tokens,
          outline: input.outline,
          padding: input.padding,
          textColor: input.textColor,
        }),
        missingHref: false,
      };
    }
    if (label && !href) return { mjml: "", missingHref: true };
    return null;
  }
  const marked = fieldInner(input.ctx, input.sectionId, input.field, label ? escapePreservingTokens(label) : "", {
    placeholder: "Add button",
    href: href ?? "",
    empty: !label,
  });
  return {
    mjml: mjButton({
      align: input.align,
      href: href || EDITOR_BUTTON_HREF,
      label: label || "Add button",
      labelHtml: marked.html,
      extraClass: [marked.cssClass, label ? "" : "csc-prompt"].filter(Boolean).join(" "),
      tokens: input.tokens,
      outline: input.outline,
      padding: input.padding,
      textColor: input.textColor,
    }),
    missingHref: Boolean(label) && !href,
  };
}

export function buttonAfter(props: Record<string, unknown>): string {
  return typeof props.buttonAfter === "string" ? props.buttonAfter : "";
}

/** Place a button after a named part. An empty anchor keeps it at the end, matching older emails. */
export function assembleParts(parts: Array<{ key: string; mjml: string }>, buttonMjml: string, after: string): string {
  const body = parts.filter((part) => part.mjml);
  const joined = body.map((part) => part.mjml);
  if (!buttonMjml) return joined.join("");
  if (after === "start") return buttonMjml + joined.join("");
  const index = after ? body.findIndex((part) => part.key === after) : -1;
  if (index < 0) return joined.join("") + buttonMjml;
  joined.splice(index + 1, 0, buttonMjml);
  return joined.join("");
}

/** Editor-only prompt where a missing photo will appear. Omitted from sends. */
export function imagePrompt(ctx: SectionContext, sectionId: string): string {
  if (!ctx.editable) return "";
  return `<mj-text css-class="csc-optional" align="center" color="#a1a1aa" font-size="14px" padding="0 0 12px 0"><span class="csc-placeholder csc-image-prompt" data-csc-section="${escapeHtml(sectionId)}" data-csc-field="image" data-csc-placeholder="Add image">Add image</span></mj-text>`;
}

export function sectionPadding(section: EmailSection, tokens: EmailDesignTokens, ctx?: Pick<SectionContext, "tightTop" | "tightBottom">): string {
  const pad = tokens.spacing[section.spacing];
  if (!ctx?.tightTop && !ctx?.tightBottom) return `${pad}px 20px`;
  const top = ctx.tightTop ? 8 : pad;
  const bottom = ctx.tightBottom ? 8 : pad;
  return `${top}px 20px ${bottom}px`;
}

export function wrapSection(
  section: EmailSection,
  tokens: EmailDesignTokens,
  inner: string,
  colors: { background: string },
  edges?: Pick<SectionContext, "tightTop" | "tightBottom">
): string {
  const hidden = section.hideOnMobile ? ' css-class="hide-on-mobile"' : "";
  return `<mj-section background-color="${colors.background}" padding="${sectionPadding(section, tokens, edges)}"${hidden}>${inner}</mj-section>`;
}
