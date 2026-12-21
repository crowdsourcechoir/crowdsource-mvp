import assert from "node:assert/strict";
import { htmlToPitchText, pitchTextParts, pitchTextToHtml, plainPitchText, toggleBoldMarkup } from "./rich-text";

assert.deepEqual(pitchTextParts("Stories. **Hopes.** Connections."), [
  { bold: false, text: "Stories. " },
  { bold: true, text: "Hopes." },
  { bold: false, text: " Connections." },
]);
assert.equal(plainPitchText("Stories. **Hopes.** Connections."), "Stories. Hopes. Connections.");

const wrapped = toggleBoldMarkup("Stories. Hopes.", 9, 14);
assert.equal(wrapped.value, "Stories. **Hopes**.");
assert.equal(toggleBoldMarkup(wrapped.value, wrapped.start, wrapped.end).value, "Stories. Hopes.");
assert.equal(toggleBoldMarkup("Stories. **Hopes**.", 11, 16).value, "Stories. Hopes.");
assert.equal(toggleBoldMarkup("Open", 0, 0).value, "Open");

assert.deepEqual(
  pitchTextParts("Crowdsource Choir · [Watch Gather ↗](https://youtube.com/shorts/xihYC2S7Fp0?feature=share) · [joel@crowdsourcechoir.com](mailto:joel@crowdsourcechoir.com)"),
  [
    { bold: false, text: "Crowdsource Choir · " },
    { bold: false, text: "Watch Gather ↗", href: "https://youtube.com/shorts/xihYC2S7Fp0?feature=share" },
    { bold: false, text: " · " },
    { bold: false, text: "joel@crowdsourcechoir.com", href: "mailto:joel@crowdsourcechoir.com" },
  ]
);
assert.equal(
  plainPitchText("[Watch **Gather** ↗](https://youtube.com/shorts/xihYC2S7Fp0?feature=share)"),
  "Watch Gather ↗"
);
assert.deepEqual(pitchTextParts("[Unsafe](javascript:alert(1))"), [
  { bold: false, text: "[Unsafe](javascript:alert(1))" },
]);
assert.deepEqual(pitchTextParts("Joel DeJong\nsing@crowdsourcechoir.com\ncrowdsourcechoir.com"), [
  { bold: false, text: "Joel DeJong\n" },
  { bold: false, text: "sing@crowdsourcechoir.com", href: "mailto:sing@crowdsourcechoir.com" },
  { bold: false, text: "\n" },
  { bold: false, text: "crowdsourcechoir.com", href: "https://crowdsourcechoir.com" },
]);
assert.equal(
  plainPitchText("Joel DeJong\nsing@crowdsourcechoir.com\ncrowdsourcechoir.com"),
  "Joel DeJong\nsing@crowdsourcechoir.com\ncrowdsourcechoir.com"
);
assert.deepEqual(pitchTextParts("Write to sing@crowdsourcechoir.com."), [
  { bold: false, text: "Write to " },
  { bold: false, text: "sing@crowdsourcechoir.com", href: "mailto:sing@crowdsourcechoir.com" },
  { bold: false, text: "." },
]);
assert.equal(
  htmlToPitchText(pitchTextToHtml("sing@crowdsourcechoir.com")),
  "[sing@crowdsourcechoir.com](mailto:sing@crowdsourcechoir.com)"
);

const samples = [
  "Stories. **Hopes.** Connections.",
  "Crowdsource Choir · [Watch Gather](https://youtube.com/shorts/xihYC2S7Fp0)",
  "[Watch **Gather**](https://youtube.com/shorts/xihYC2S7Fp0)",
  "Line one\nLine two",
  "A & B < C",
];
for (const sample of samples) {
  assert.equal(htmlToPitchText(pitchTextToHtml(sample)), sample);
}
assert.equal(htmlToPitchText("<div>Hello</div><div>World</div>"), "Hello\nWorld");
assert.equal(pitchTextParts("Made for\nyour moment").map((part) => part.text).join(""), "Made for\nyour moment");
assert.equal(htmlToPitchText("Made for<br>your moment"), "Made for\nyour moment");
assert.equal(htmlToPitchText('<span style="font-weight: bold">Fan</span>'), "**Fan**");
assert.equal(htmlToPitchText("<strong><b>Fan</b></strong>"), "**Fan**");
assert.equal(htmlToPitchText('<a href="javascript:alert(1)">Nope</a>'), "Nope");

console.log("pitch rich text ok");
