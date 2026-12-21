import type { EmailSection } from "../document/types";
import { inlineDocumentToHtml, inlineToPlainText, plainTextToHtml, renderRichString } from "./inline";
import { fieldInner, fieldLook, roleDecor, textTag, type SectionContext } from "./section";

export function afterTextValue(props: Record<string, unknown>): unknown {
  return props.afterText;
}

export function afterTextPlain(props: Record<string, unknown>): string {
  const value = props.afterText;
  if (typeof value === "string") return value;
  return inlineToPlainText(value);
}

/** Body copy that sits directly under a button. Empty sends omit it. */
export function renderAfterText(section: EmailSection, ctx: SectionContext, align: "left" | "center", color: string): { mjml: string; text: string } {
  const raw = section.props.afterText;
  const html =
    typeof raw === "string"
      ? renderRichString(raw, ctx.tokens.colors.link, ctx.tokens, plainTextToHtml)
      : inlineDocumentToHtml(raw, ctx.tokens.colors.link, ctx.tokens);
  const text = afterTextPlain(section.props);
  if (!html && !ctx.editable) return { mjml: "", text: "" };
  const look = fieldLook(section, "afterText", ctx.tokens, { font: ctx.tokens.fonts.body, style: ctx.tokens.type.body });
  const decor = roleDecor(section, "afterText", ctx.tokens, color);
  const inner = fieldInner(ctx, section.id, "afterText", html, {
    rich: true,
    block: true,
    placeholder: "Add text",
    empty: !html,
  });
  return {
    mjml: textTag(
      `<mj-text align="${align}" font-family="${look.font}" font-size="${look.style.size}px" font-weight="${look.style.weight}" line-height="${look.style.lineHeight}" color="${decor.color}"${decor.transform} padding="16px 0 0 0">`,
      inner
    ),
    text,
  };
}
