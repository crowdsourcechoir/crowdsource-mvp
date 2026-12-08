import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import {
  allPitchLogos,
  CROWDSOURCE_CHOIR_LOGO,
  DEFAULT_PITCH_LOGO_ID,
  defaultPitchLogoId,
  FAN_CHANT_RETRO_WHITE_ID,
  FENWAY_PITCH_ID,
  FENWAY_PITCH_SLUG,
  LOGO_LIBRARY,
  logoLabelFromFilename,
  resolvePitchLogo,
  sanitizeCustomPitchLogos,
  sanitizePitchLogoId,
} from "./logo-library";

assert.equal(LOGO_LIBRARY.length, 8, "Crowdsource Choir + 7 Fan Chant logos");

const ids = LOGO_LIBRARY.map((logo) => logo.id);
const srcs = LOGO_LIBRARY.map((logo) => logo.src);
assert.equal(new Set(ids).size, ids.length, "logo ids must be unique");
assert.equal(new Set(srcs).size, srcs.length, "logo file paths must be unique");

for (const logo of LOGO_LIBRARY) {
  assert.equal(logo.src.startsWith("/brand/"), true, logo.src);
  const file = path.join(process.cwd(), "public", logo.src);
  assert.equal(existsSync(file), true, `missing public asset ${logo.src}`);
}

assert.equal(CROWDSOURCE_CHOIR_LOGO.coBrandCrowdsourceChoir, false);
for (const logo of LOGO_LIBRARY.filter((item) => item.id !== DEFAULT_PITCH_LOGO_ID)) {
  assert.equal(logo.brand, "Fan Chant");
  assert.equal(logo.coBrandCrowdsourceChoir, true);
}

assert.equal(defaultPitchLogoId({ id: FENWAY_PITCH_ID, slug: "custom" }), FAN_CHANT_RETRO_WHITE_ID);
assert.equal(defaultPitchLogoId({ id: "fan-chant", slug: "fan-chant" }), FAN_CHANT_RETRO_WHITE_ID);
assert.equal(defaultPitchLogoId({ id: "pitch_other", slug: FENWAY_PITCH_SLUG }), FAN_CHANT_RETRO_WHITE_ID);
assert.equal(defaultPitchLogoId({ id: "pitch_other", slug: "fenway-2027", name: "Red Sox" }), FAN_CHANT_RETRO_WHITE_ID);
assert.equal(defaultPitchLogoId({ id: "nafsa-la-2027", slug: "nafsa-la-2027", name: "NAFSA LA 2027" }), DEFAULT_PITCH_LOGO_ID);

assert.equal(resolvePitchLogo(FAN_CHANT_RETRO_WHITE_ID).src, "/brand/fan-chant/retro-white.png");
assert.equal(resolvePitchLogo("unknown-logo").id, DEFAULT_PITCH_LOGO_ID);
assert.equal(resolvePitchLogo(null).id, DEFAULT_PITCH_LOGO_ID);

const custom = sanitizeCustomPitchLogos([
  { id: "logo_abcd1234", label: "Rave Choir White", src: "https://cdn.example/rave-choir.png", tone: "light", createdAt: "2026-12-08T00:00:00.000Z" },
  { id: "bad_id", label: "Nope", src: "https://cdn.example/nope.png" },
  { id: "logo_evil1234", label: "Bad URL", src: "javascript:alert(1)" },
]);
assert.equal(custom.length, 1);
assert.equal(sanitizePitchLogoId("logo_abcd1234", custom), "logo_abcd1234");
assert.equal(allPitchLogos(custom).length, 9);
assert.equal(resolvePitchLogo("logo_abcd1234", custom).coBrandCrowdsourceChoir, true);
assert.equal(logoLabelFromFilename("fan-chant_retro-white.png"), "fan chant retro white");

console.log("logo library ok", LOGO_LIBRARY.length, "built-in logos");
