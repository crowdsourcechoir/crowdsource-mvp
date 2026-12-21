import type { EmailSection } from "../../document/types";
import { safeHref } from "../html";
import { renderAfterText } from "../after-text";
import { storedButtonTextColor } from "../button-color";
import { editorButton, propString, sectionColors, wrapSection, type RenderedSection, type SectionContext } from "../section";

export function renderCta(section: EmailSection, ctx: SectionContext): RenderedSection {
  const colors = sectionColors(ctx.tokens, section);
  const align = section.align === "center" ? "center" : "left";
  const label = propString(section.props, "label") || "Learn more";
  const href = safeHref(propString(section.props, "href"));
  const warnings = colors.warning ? [colors.warning] : [];
  const outline = section.props.style === "outline";
  const button = editorButton({
    ctx,
    sectionId: section.id,
    field: "label",
    label,
    href,
    align,
    tokens: ctx.tokens,
    outline,
    textColor: storedButtonTextColor(section.props),
  });
  const after = renderAfterText(section, ctx, align, colors.color);
  const inner = `${button?.mjml ?? ""}${after.mjml}`;
  if (!href || button?.missingHref) warnings.push("cta href must be http(s) or mailto");
  return {
    mjml: wrapSection(section, ctx.tokens, `<mj-column width="${ctx.tokens.contentWidth}px">${inner}</mj-column>`, colors, ctx),
    text: [href ? `${label}: ${href}` : label, after.text].filter(Boolean).join("\n"),
    links: href ? [{ url: href, label }] : [],
    warnings,
  };
}
