import mjml2html from "mjml";
import type { EmailDocument, EmailSection } from "../document/types";
import { choirLogoMjml, logoWidthOf } from "./brand";
import { escapeHtml } from "./html";
import { renderSection } from "./blocks/render-section";
import type { EventBlockData } from "./event-data";
import type { EmailLink } from "./section";
import { adaptDarkInk, injectLightSchemeStyle, tokensForLightPreview } from "./light-scheme";
import type { EmailDesignTokens } from "./tokens";

function propText(section: EmailSection, key: string): string {
  const value = section.props[key];
  return typeof value === "string" ? value.trim() : "";
}

function hasAfterText(section: EmailSection): boolean {
  const value = section.props.afterText;
  if (typeof value === "string") return Boolean(value.trim());
  if (!value || typeof value !== "object") return false;
  return JSON.stringify(value).includes('"text"');
}

function headinglessText(section: EmailSection): boolean {
  return section.type === "editorial_text" && !propText(section, "heading");
}

function endsWithButton(section: EmailSection): boolean {
  if (hasAfterText(section)) return false;
  if (section.type === "cta") return Boolean(propText(section, "label") && propText(section, "href"));
  if (!["hero", "image_story", "song_garden_invitation", "event"].includes(section.type)) return false;
  if (!propText(section, "ctaLabel")) return false;
  const slots: Record<string, string> = {
    hero: "subtitle",
    image_story: "text",
    song_garden_invitation: "text",
    event: "description",
  };
  const after = propText(section, "buttonAfter");
  return !after || after === slots[section.type];
}

export const MJML_RENDERER_VERSION = "mjml@4.18.0";

type MjmlError = { formattedMessage?: string; message?: string };
type MjmlCompile = (input: string, options: { validationLevel: "soft" }) => { html: string; errors: MjmlError[] };

const compileMjml = mjml2html as unknown as MjmlCompile;

function annotateSectionMjml(mjml: string, id: string): string {
  if (!/^[A-Za-z0-9_-]+$/.test(id)) return mjml;
  const token = `csc-sec-${id}`;
  return mjml.replace(/<mj-section\b([^>]*)>/, (_match, attrs: string) => {
    if (/\bcss-class="/.test(attrs)) {
      return `<mj-section${attrs.replace(/\bcss-class="([^"]*)"/, `css-class="$1 ${token}"`)}>`;
    }
    return `<mj-section css-class="${token}"${attrs}>`;
  });
}

export type CompiledEmail = {
  ok: boolean;
  html: string;
  text: string;
  mjml: string;
  errors: string[];
  warnings: string[];
  links: EmailLink[];
};

export function compileEmailDocument(input: {
  document: EmailDocument;
  tokens: EmailDesignTokens;
  previewText?: string;
  companyName: string;
  physicalAddress: string;
  eventsBySectionId?: Record<string, EventBlockData | null>;
  /** Mark each section so the editor can select it on the compiled preview. Omitted from sends. */
  annotate?: boolean;
  /** White inbox preview. Sends omit this and keep the black design, plus a light-scheme stylesheet. */
  scheme?: "light" | "dark";
  /** Editor previews omit the stylesheet so Black stays black on a light computer. */
  includeLightScheme?: boolean;
}): CompiledEmail {
  const errors: string[] = [];
  const warnings: string[] = [];
  const links: EmailLink[] = [];
  const textParts: string[] = [];
  const sections: string[] = [];
  const tokens = input.scheme === "light" ? tokensForLightPreview(input.tokens) : input.tokens;
  const footer = input.document.sections.filter((section) => section.type === "footer");
  if (footer.length === 0) errors.push("document needs a footer");

  for (let index = 0; index < input.document.sections.length; index += 1) {
    const section = input.document.sections[index]!;
    const previous = input.document.sections[index - 1];
    const next = input.document.sections[index + 1];
    const rendered = renderSection(section, {
      tokens,
      companyName: input.companyName,
      physicalAddress: input.physicalAddress,
      event: input.eventsBySectionId?.[section.id] ?? null,
      editable: input.annotate === true,
      tightTop: Boolean(previous && endsWithButton(previous) && headinglessText(section)),
      tightBottom: Boolean(next && endsWithButton(section) && headinglessText(next)),
    });
    if ("error" in rendered) {
      errors.push(rendered.error);
      continue;
    }
    sections.push(input.annotate ? annotateSectionMjml(rendered.mjml, section.id) : rendered.mjml);
    if (rendered.text) textParts.push(rendered.text);
    links.push(...rendered.links);
    warnings.push(...rendered.warnings);
  }

  const preview = escapeHtml(input.previewText ?? "");
  const showLogo = input.document.showLogo !== false;
  const logo = showLogo
    ? choirLogoMjml(tokens.colors.canvas, { width: logoWidthOf(input.document.logoWidth), mark: input.annotate === true })
    : "";
  if (showLogo) textParts.unshift("Crowdsource Choir");
  const mjml = `<mjml>
  <mj-head>
    <mj-preview>${preview}</mj-preview>
    <mj-font name="Bebas Neue" href="https://fonts.googleapis.com/css2?family=Bebas+Neue&amp;display=swap" />
    <mj-font name="Space Mono" href="https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&amp;display=swap" />
    <mj-attributes>
      <mj-all font-family="${escapeHtml(tokens.fonts.body)}" />
    </mj-attributes>
    <mj-style>
      .csc-btn a { text-transform: uppercase !important; letter-spacing: 0.14em !important; }
      ${input.annotate ? `.csc-optional, .csc-placeholder { display: none !important; } .csc-selected .csc-optional { display: table-cell !important; } .csc-selected table.csc-optional { display: table !important; } td.csc-heading-slot, .csc-selected td.csc-heading-slot { display: none !important; } td.csc-heading-slot.csc-open, td.csc-heading-slot:focus-within, .csc-selected td.csc-heading-slot.csc-open, .csc-selected td.csc-heading-slot:focus-within { display: table-cell !important; } .csc-selected .csc-placeholder { display: inline !important; color: #a1a1aa !important; font-style: italic; text-transform: none !important; letter-spacing: 0 !important; } .csc-selected .csc-image-prompt { display: inline-block !important; padding: 10px 16px; border: 1px dashed #a1a1aa; } .csc-prompt a { text-transform: none !important; letter-spacing: 0 !important; background: transparent !important; background-color: transparent !important; color: #a1a1aa !important; border: 1px dashed #a1a1aa !important; border-radius: 6px !important; font-weight: 500 !important; } .csc-edit { display: block; } .csc-btn .csc-edit, .csc-prompt .csc-edit { display: inline; cursor: text; } .csc-edit:focus { outline: 1px solid #cfff81; outline-offset: 2px; }` : ""}@media only screen and (max-width: 480px) {
        .hide-on-mobile { display: none !important; max-height: 0 !important; overflow: hidden !important; }
      }
    </mj-style>
  </mj-head>
  <mj-body background-color="${escapeHtml(tokens.colors.canvas)}" width="${tokens.emailWidth}px">
    ${logo}
    ${sections.join("\n")}
  </mj-body>
</mjml>`;

  if (errors.length) {
    return { ok: false, html: "", text: textParts.join("\n\n"), mjml, errors, warnings, links };
  }

  let html = "";
  try {
    const result = compileMjml(mjml, { validationLevel: "soft" });
    const withScheme = input.includeLightScheme ?? input.scheme !== "light";
    html = withScheme ? injectLightSchemeStyle(result.html, input.tokens) : result.html;
    if (input.scheme !== "light") html = adaptDarkInk(html);
    for (const issue of result.errors ?? []) {
      const message = issue.formattedMessage || issue.message;
      if (message) errors.push(message);
    }
  } catch (err) {
    errors.push(err instanceof Error ? err.message : "MJML compile failed");
  }

  return {
    ok: errors.length === 0 && Boolean(html),
    html,
    text: textParts.join("\n\n"),
    mjml,
    errors,
    warnings,
    links,
  };
}
