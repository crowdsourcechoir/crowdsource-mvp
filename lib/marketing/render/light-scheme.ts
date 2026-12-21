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

/** Tokens for the editor's white preview. The saved email stays on the black design. */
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
  let next = html;
  next = replaceHex(next, tokens.colors.brand, accent);
  next = replaceHex(next, tokens.colors.link, accent);
  next = replacePaint(next, tokens.colors.canvas, LIGHT_CANVAS, ["background-color", "background"]);
  next = replacePaint(next, tokens.colors.surface, LIGHT_SURFACE, ["background-color", "background"]);
  next = replacePaint(next, tokens.colors.ink, LIGHT_INK, ["color"]);
  next = replacePaint(next, tokens.colors.muted, LIGHT_MUTED, ["color"]);
  next = replacePaint(next, "#f4f4f5", LIGHT_INK, ["color"]);
  const brand = escapeRegExp(accent);
  next = next.replace(new RegExp(`(background(?:-color)?:\\s*${brand}[^"]*?)color:\\s*#000000`, "gi"), "$1color:#ffffff");
  next = next.replace(new RegExp(`(bgcolor="${brand}"[\\s\\S]*?color:)#000000`, "gi"), "$1#ffffff");
  return next;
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
@media (prefers-color-scheme: light) {
  body, [style*="background-color:${canvas}"], [style*="background:${canvas}"], [bgcolor="${canvas}"] { background-color: ${LIGHT_CANVAS} !important; background: ${LIGHT_CANVAS} !important; }
  [style*="background-color:${surface}"], [style*="background:${surface}"], [bgcolor="${surface}"] { background-color: ${LIGHT_SURFACE} !important; background: ${LIGHT_SURFACE} !important; }
  [style*="color:${ink}"] { color: ${LIGHT_INK} !important; }
  [style*="color:${muted}"] { color: ${LIGHT_MUTED} !important; }
  [style*="color:${brand}"], [style*="color:${link}"], [style*="border-top:solid 1px ${brand}"] { color: ${accent} !important; border-color: ${accent} !important; }
  [style*="background:${brand}"], [style*="background-color:${brand}"], [bgcolor="${brand}"] { background: ${accent} !important; background-color: ${accent} !important; }
  a[style*="background:${brand}"], a[style*="background-color:${brand}"] { color: #ffffff !important; }
}
</style>`;
}

export function injectLightSchemeStyle(html: string, tokens: EmailDesignTokens): string {
  const style = lightSchemeStyle(tokens);
  if (html.includes("prefers-color-scheme: light")) return html;
  if (html.includes("</head>")) return html.replace("</head>", `${style}</head>`);
  return `${style}${html}`;
}
