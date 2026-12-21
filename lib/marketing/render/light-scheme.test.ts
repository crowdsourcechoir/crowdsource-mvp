import assert from "node:assert/strict";
import { adaptDarkInk, applyLightScheme, darkSchemeStyle, lightSchemeStyle, paintInboxHtml, tokensForLightPreview } from "./light-scheme";
import { DEFAULT_EMAIL_TOKENS, resolveEmailTokens } from "./tokens";

assert.equal(resolveEmailTokens({ colors: { canvas: "#000000" } }).colors.brandOnLight, "#6D28D9");
const light = tokensForLightPreview(DEFAULT_EMAIL_TOKENS);
assert.equal(light.colors.canvas, "#ffffff");
assert.equal(light.colors.brand, "#6D28D9");
assert.equal(light.colors.link, "#6D28D9");

const painted = applyLightScheme(
  '<body style="background-color:#000000;"><p style="color:#ffffff;">Hello</p><a style="color:#CFFF81;">Site</a><td class="csc-btn"><table><tr><td bgcolor="#CFFF81"><a style="display:inline-block;background:#CFFF81;color:#000000;">Go</a></td></tr></table></td></body>',
  DEFAULT_EMAIL_TOKENS
);
assert.match(painted, /background-color:#ffffff/);
assert.match(painted, /color:#18181b/);
assert.match(painted, /color:#6D28D9/);
assert.match(painted, /background:#6D28D9;color:#ffffff/);
assert.equal(painted.includes("#CFFF81"), false);

const chosen = applyLightScheme(
  '<td class="csc-btn csc-btn-ink"><table><tr><td bgcolor="#CFFF81"><a style="display:inline-block;background:#CFFF81;color:#FF4FA3;">Go</a></td></tr></table></td><td class="csc-btn csc-btn-ink"><table><tr><td bgcolor="#CFFF81"><a style="display:inline-block;background:#CFFF81;color:#000000;">Stay</a></td></tr></table></td><td class="csc-btn csc-btn-ink"><table><tr><td bgcolor="#CFFF81"><a style="display:inline-block;background:#CFFF81;color:#CFFF81;">Lime</a></td></tr></table></td><td class="csc-btn csc-btn-ink"><table><tr><td bgcolor="#6D28D9"><a style="display:inline-block;background:#6D28D9;color:#ffffff;">White</a></td></tr></table></td>',
  DEFAULT_EMAIL_TOKENS
);
assert.match(chosen, /background:#6D28D9;color:#FF4FA3/);
assert.match(chosen, /background:#6D28D9;color:#000000/);
assert.match(chosen, /background:#6D28D9;color:#CFFF81/);
assert.match(chosen, /background:#6D28D9;color:#ffffff/);

const css = lightSchemeStyle(DEFAULT_EMAIL_TOKENS);
assert.match(css, /:root \{ color-scheme: light dark; \}/);
assert.match(css, /prefers-color-scheme: light/);
const darkCss = darkSchemeStyle(DEFAULT_EMAIL_TOKENS);
assert.match(darkCss, /prefers-color-scheme: dark/);
assert.match(darkCss, /#CFFF81/);
const inbox = paintInboxHtml(
  '<html><head></head><body style="background-color:#000000;"><p style="color:#ffffff;">Hello</p><a style="color:#CFFF81;">Site</a><td class="csc-btn"><table><tr><td bgcolor="#CFFF81"><a style="display:inline-block;background:#CFFF81;color:#000000;">Go</a></td></tr></table></td></body></html>',
  DEFAULT_EMAIL_TOKENS
);
assert.match(inbox, /background-color:#ffffff/);
assert.match(inbox, /color:#18181b/);
assert.match(inbox, /background:#6D28D9;color:#ffffff/);
assert.match(inbox, /name="color-scheme" content="light only"/);
assert.match(inbox, /prefers-color-scheme: dark/);
assert.equal(inbox.includes("background:#CFFF81"), false);
assert.match(css, /#6D28D9/);
assert.match(css, /csc-btn-ink/);
assert.match(css, /#FF4FA3/);
const ink = applyLightScheme('<p><span data-csc-color="#CFFF81" style="color:#CFFF81">Lime</span> <span data-csc-color="#000000" style="color:#000000">Black</span> <span data-csc-color="#ffffff" style="color:#ffffff">White</span> <span data-csc-color="#ffffff" data-csc-pin="1" style="color:#ffffff">Stay</span> <span data-csc-color="#FF4FA3" style="color:#FF4FA3">Pink</span></p>', DEFAULT_EMAIL_TOKENS);
assert.match(ink, /data-csc-color="#CFFF81" style="color:#CFFF81"/);
assert.match(ink, /data-csc-color="#000000" style="color:#000000"/);
assert.match(ink, /data-csc-color="#ffffff" style="color:#18181b"/);
assert.match(ink, /data-csc-pin="1" style="color:#ffffff"/);
assert.match(ink, /color:#FF4FA3/);

const flipped = adaptDarkInk('<span data-csc-color="#000000" style="color:#000000;background-color:#000000">Night</span><span data-csc-color="#000000" data-csc-pin="1" style="color:#000000">Stay</span>');
assert.match(flipped, /data-csc-color="#000000" style="color:#ffffff;background-color:#000000"/);
assert.match(flipped, /data-csc-pin="1" style="color:#000000"/);
assert.match(css, /:not\(\[data-csc-color="#000000"\]\)/);
assert.match(css, /\[data-csc-color="#000000"\]\[style\*="color:"\]:not\(\[data-csc-pin\]\)/);

console.log("light scheme tests passed");
