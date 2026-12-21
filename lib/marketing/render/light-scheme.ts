import { BUTTON_TEXT_COLORS } from "./button-color";
import type { EmailDesignTokens } from "./tokens";

const LIGHT_CANVAS = "#ffffff";
const LIGHT_SURFACE = "#f4f4f5";
const LIGHT_INK = "#18181b";
const LIGHT_MUTED = "#3f3f46";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function replaceHex(html: string, from: string, to: string): string {
  if (!from || from.toLowerCase() === to.toLowerCase()) return html;
  return html.replace(new RegExp(escapeRegExp(from), "gi"), to);
}

function replacePaint(html: string, from: string, to: string, properties: string[]): string {
  if (!from || from.toLowerCase() === to.toLowerCase()) return html;
  const hex = escapeRegExp(from);
  let next = html;
  for (const property of properties) {
    const prefix = property === "color" ? "(^|[^-a-z])color\\s*:\\s*" : `${property}\\s*:\\s*`;
    next = next.replace(new RegExp(`(${prefix})${hex}`, "gi"), `$1${to}`);
  }
  if (properties.some((property) => property.startsWith("background"))) {
    next = next.replace(new RegExp(`(bgcolor=")${hex}(")`, "gi"), `$1${to}$2`);
  }
  return next;
}

const BUTTON_ANCHOR = /<a\b[^>]*style="[^"]*display:inline-block;background:[^"]*"[^>]*>/gi;
const EXPLICIT_COLOR = /<([a-z]+)\b[^>]*\bdata-csc-color="[^"]*"[^>]*>/gi;

function keepsLiteralColor(tag: string): boolean {
  if (/data-csc-pin=/i.test(tag)) return true;
  const color = (/data-csc-color="([^"]+)"/i.exec(tag)?.[1] ?? "").toLowerCase();
  return color !== "#ffffff" && color !== "#000000" && color !== "#fff" && color !== "#000";
}

/** Keep pinned colors, and colors other than black and white, out of the white-preview remap. */
function protectExplicitColors(html: string): { html: string; colors: string[] } {
  const colors: string[] = [];
  const next = html.replace(EXPLICIT_COLOR, (tag) => {
    if (!keepsLiteralColor(tag)) return tag;
    return tag.replace(/#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\b/g, (hex) => {
      const index = colors.length;
      colors.push(hex);
      return `__CSC_INK_${index}__`;
    });
  });
  return { html: next, colors };
}

/** On black, unpinned black text turns white. The stored color stays on data-csc-color. */
export function adaptDarkInk(html: string): string {
  return html.replace(/<([a-z0-9]+)\b([^>]*\bdata-csc-color="#000000"[^>]*)>/gi, (tag, name: string, attrs: string) => {
    if (/data-csc-pin=/i.test(attrs)) return tag;
    return `<${name}${attrs.replace(/(^|[^-a-z])color\s*:\s*#000000/gi, "$1color:#ffffff")}>`;
  });
}

function restoreExplicitColors(html: string, colors: string[]): string {
  let next = html;
  colors.forEach((hex, index) => {
    next = next.replace(`__CSC_INK_${index}__`, hex);
  });
  return next;
}

/** Keep button label colors out of the white-preview remap, then put them back. */
function protectButtonLabels(html: string): { html: string; colors: string[] } {
  const colors: string[] = [];
  const next = html.replace(BUTTON_ANCHOR, (tag) =>
    tag.replace(/(^|[^-a-z])(color\s*:\s*)(#[0-9a-fA-F]{3,8})/, (_match, boundary: string, property: string, hex: string) => {
      const index = colors.length;
      colors.push(hex);
      return `${boundary}${property}__CSC_BTN_${index}__`;
    })
  );
  return { html: next, colors };
}

function restoreButtonLabels(html: string, colors: string[]): string {
  let next = html;
  colors.forEach((hex, index) => {
    next = next.replace(`__CSC_BTN_${index}__`, hex);
  });
  return next;
}

/** Default black labels turn white on the light button. A chosen color stays. */
function paintDefaultButtonLabels(html: string, accent: string): string {
  const brand = escapeRegExp(accent);
  return html.replace(/<td\b[^>]*\bclass="([^"]*\bcsc-btn\b[^"]*)"[^>]*>[\s\S]*?<\/table>\s*<\/td>/gi, (block, className: string) => {
    if (!/\bcsc-btn\b/.test(className) || /\bcsc-btn-ink\b/.test(className)) return block;
    return block
      .replace(new RegExp(`(background(?:-color)?:\\s*${brand}[^"]*?)color:\\s*#000000`, "gi"), "$1color:#ffffff")
      .replace(new RegExp(`(bgcolor="${brand}"[\\s\\S]*?color:)#000000`, "gi"), "$1#ffffff");
  });
}

/** Tokens for the white inbox version. Lime on black becomes the white-background accent. */
export function tokensForLightPreview(tokens: EmailDesignTokens): EmailDesignTokens {
  return {
    ...tokens,
    colors: {
      ...tokens.colors,
      canvas: LIGHT_CANVAS,
      surface: LIGHT_SURFACE,
      ink: LIGHT_INK,
      muted: LIGHT_MUTED,
      brand: tokens.colors.brandOnLight,
      brandInk: "#ffffff",
      link: tokens.colors.brandOnLight,
    },
  };
}

/**
 * Paint a compiled black email as the white inbox version.
 * Stored accent colors stay the black-background values; this only changes the preview.
 */
export function applyLightScheme(html: string, tokens: EmailDesignTokens): string {
  const accent = tokens.colors.brandOnLight;
  const protectedInk = protectExplicitColors(html);
  const protectedLabels = protectButtonLabels(protectedInk.html);
  let next = protectedLabels.html;
  next = replaceHex(next, tokens.colors.brand, accent);
  next = replaceHex(next, tokens.colors.link, accent);
  next = replacePaint(next, tokens.colors.canvas, LIGHT_CANVAS, ["background-color", "background"]);
  next = replacePaint(next, tokens.colors.surface, LIGHT_SURFACE, ["background-color", "background"]);
  next = replacePaint(next, tokens.colors.ink, LIGHT_INK, ["color"]);
  next = replacePaint(next, tokens.colors.muted, LIGHT_MUTED, ["color"]);
  next = replacePaint(next, "#f4f4f5", LIGHT_INK, ["color"]);
  next = restoreButtonLabels(next, protectedLabels.colors);
  next = restoreExplicitColors(next, protectedInk.colors);
  return paintDefaultButtonLabels(next, accent);
}

function hexSelector(hex: string): string {
  const raw = hex.replace("#", "");
  return `#${raw}`;
}

/** Clients that honor a light color scheme switch the black email to white and the white-background accent. */
export function lightSchemeStyle(tokens: EmailDesignTokens): string {
  const canvas = hexSelector(tokens.colors.canvas);
  const surface = hexSelector(tokens.colors.surface);
  const ink = hexSelector(tokens.colors.ink);
  const muted = hexSelector(tokens.colors.muted);
  const brand = hexSelector(tokens.colors.brand);
  const link = hexSelector(tokens.colors.link);
  const accent = hexSelector(tokens.colors.brandOnLight);
  return `<style type="text/css">
:root { color-scheme: light dark; }
@media (prefers-color-scheme: light) {
  body, [style*="background-color:${canvas}"], [style*="background:${canvas}"], [bgcolor="${canvas}"] { background-color: ${LIGHT_CANVAS} !important; background: ${LIGHT_CANVAS} !important; }
  [style*="background-color:${surface}"], [style*="background:${surface}"], [bgcolor="${surface}"] { background-color: ${LIGHT_SURFACE} !important; background: ${LIGHT_SURFACE} !important; }
  [style*="color:${ink}"]:not([style*="display:inline-block;background:"]):not([data-csc-pin]):not([data-csc-color="#000000"]) { color: ${LIGHT_INK} !important; }
  [data-csc-pin][data-csc-color="#ffffff"] { color: #ffffff !important; }
  [data-csc-pin][data-csc-color="#000000"] { color: #000000 !important; }
  [style*="color:${muted}"] { color: ${LIGHT_MUTED} !important; }
  [style*="color:${brand}"], [style*="color:${link}"], [style*="border-top:solid 1px ${brand}"] { color: ${accent} !important; border-color: ${accent} !important; }
  [style*="background:${brand}"], [style*="background-color:${brand}"], [bgcolor="${brand}"] { background: ${accent} !important; background-color: ${accent} !important; }
  td.csc-btn:not(.csc-btn-ink) a[style*="background:${brand}"], td.csc-btn:not(.csc-btn-ink) a[style*="background-color:${brand}"] { color: #ffffff !important; }
  ${BUTTON_TEXT_COLORS.map((color) => `td.csc-btn-ink a[style*="color:${color.hex}"] { color: ${color.hex} !important; }`).join("\n  ")}
  ${["#a1a1aa", "#CFFF81", "#6D28D9", "#FF4FA3"].map((color) => `[data-csc-color="${color}"] { color: ${color} !important; }`).join("\n  ")}
  [data-csc-color="#ffffff"]:not([data-csc-pin]) { color: ${LIGHT_INK} !important; }
  [data-csc-color="#000000"]:not([data-csc-pin]) { color: #000000 !important; }
  [data-csc-color="#000000"][style*="color:"]:not([data-csc-pin]) { color: #000000 !important; }
}
</style>`;
}

/** Gmail's phone app recolors mail unless the message opts out. Apple Mail still gets both schemes from the stylesheet. */
const INBOX_COLOR_SCHEME =
  '<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only">';

function injectInboxColorScheme(html: string): string {
  if (html.includes('name="color-scheme"')) return html;
  if (/<head\b[^>]*>/i.test(html)) return html.replace(/<head\b[^>]*>/i, (tag) => `${tag}${INBOX_COLOR_SCHEME}`);
  return `${INBOX_COLOR_SCHEME}${html}`;
}

export function injectLightSchemeStyle(html: string, tokens: EmailDesignTokens): string {
  const withScheme = injectInboxColorScheme(html);
  const style = lightSchemeStyle(tokens);
  if (withScheme.includes("prefers-color-scheme: light")) return withScheme;
  if (withScheme.includes("</head>")) return withScheme.replace("</head>", `${style}</head>`);
  return `${style}${withScheme}`;
}

/** Clients that honor a dark color scheme switch the white inbox email back to black and lime. */
export function darkSchemeStyle(tokens: EmailDesignTokens): string {
  const canvas = hexSelector(tokens.colors.canvas);
  const surface = hexSelector(tokens.colors.surface);
  const ink = hexSelector(tokens.colors.ink);
  const muted = hexSelector(tokens.colors.muted);
  const brand = hexSelector(tokens.colors.brand);
  const accent = hexSelector(tokens.colors.brandOnLight);
  const brandInk = hexSelector(tokens.colors.brandInk);
  return `<style type="text/css">
:root { color-scheme: light dark; }
@media (prefers-color-scheme: dark) {
  body, [style*="background-color:${LIGHT_CANVAS}"], [style*="background:${LIGHT_CANVAS}"], [bgcolor="${LIGHT_CANVAS}"] { background-color: ${canvas} !important; background: ${canvas} !important; }
  [style*="background-color:${LIGHT_SURFACE}"], [style*="background:${LIGHT_SURFACE}"], [bgcolor="${LIGHT_SURFACE}"] { background-color: ${surface} !important; background: ${surface} !important; }
  [style*="color:${LIGHT_INK}"]:not([data-csc-pin]) { color: ${ink} !important; }
  [style*="color:${LIGHT_MUTED}"] { color: ${muted} !important; }
  [style*="color:${accent}"], [style*="border-top:solid 1px ${accent}"] { color: ${brand} !important; border-color: ${brand} !important; }
  [style*="background:${accent}"], [style*="background-color:${accent}"], [bgcolor="${accent}"] { background: ${brand} !important; background-color: ${brand} !important; }
  td.csc-btn:not(.csc-btn-ink) a { color: ${brandInk} !important; }
  ${BUTTON_TEXT_COLORS.map((color) => `td.csc-btn-ink a[style*="color:${color.hex}"] { color: ${color.hex} !important; }`).join("\n  ")}
  ${["#a1a1aa", "#CFFF81", "#6D28D9", "#FF4FA3"].map((color) => `[data-csc-color="${color}"] { color: ${color} !important; }`).join("\n  ")}
  [data-csc-pin][data-csc-color="#ffffff"] { color: #ffffff !important; }
  [data-csc-pin][data-csc-color="#000000"] { color: #000000 !important; }
  [data-csc-color="#000000"]:not([data-csc-pin]) { color: #ffffff !important; }
  [data-csc-color="#ffffff"]:not([data-csc-pin]) { color: #ffffff !important; }
  p[data-csc-signature="1"] { color: #f4f4f5 !important; }
}
</style>`;
}

/**
 * Gmail ignores the light-scheme stylesheet and turns lime into dark green on white.
 * Send the white inbox colors inline, and keep black for clients that can switch back.
 */
export function paintInboxHtml(html: string, tokens: EmailDesignTokens): string {
  const light = injectInboxColorScheme(applyLightScheme(html, tokens));
  const style = darkSchemeStyle(tokens);
  if (light.includes("prefers-color-scheme: dark")) return light;
  if (light.includes("</head>")) return light.replace("</head>", `${style}</head>`);
  return `${style}${light}`;
}
