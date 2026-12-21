import assert from "node:assert/strict";
import { applyLightScheme, lightSchemeStyle, tokensForLightPreview } from "./light-scheme";
import { DEFAULT_EMAIL_TOKENS, resolveEmailTokens } from "./tokens";

assert.equal(resolveEmailTokens({ colors: { canvas: "#000000" } }).colors.brandOnLight, "#6D28D9");
const light = tokensForLightPreview(DEFAULT_EMAIL_TOKENS);
assert.equal(light.colors.canvas, "#ffffff");
assert.equal(light.colors.brand, "#6D28D9");
assert.equal(light.colors.link, "#6D28D9");

const painted = applyLightScheme(
  '<body style="background-color:#000000;"><p style="color:#ffffff;">Hello</p><a style="color:#CFFF81;">Site</a><a style="background:#CFFF81;color:#000000;">Go</a></body>',
  DEFAULT_EMAIL_TOKENS
);
assert.match(painted, /background-color:#ffffff/);
assert.match(painted, /color:#18181b/);
assert.match(painted, /color:#6D28D9/);
assert.match(painted, /background:#6D28D9;color:#ffffff/);
assert.equal(painted.includes("#CFFF81"), false);

const css = lightSchemeStyle(DEFAULT_EMAIL_TOKENS);
assert.match(css, /prefers-color-scheme: light/);
assert.match(css, /#6D28D9/);

console.log("light scheme tests passed");
