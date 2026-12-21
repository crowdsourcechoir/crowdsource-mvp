import assert from "node:assert/strict";
import {
  EMAIL_SIGNATURE,
  WEBSITE_HREF,
  ensureEmailSignature,
  ensureEmailSignatureHtml,
  hasEmailSignature,
  cleanSignatureHtml,
  ensureMarketingSignatureHtml,
  markEditorSignature,
  stripEmailSignature,
} from "./signature";
import {
  normalizeCrowdsourceWebsiteLinks,
  replaceAttachmentWithBookLink,
} from "./bookUrl";

const letter = "Hi Ada,\n\nI've included a bit more about the experience here:\nhttps://www.crowdsourcechoir.com/book\n\nBest,\nJoel";
const rewritten = normalizeCrowdsourceWebsiteLinks(letter);
assert.doesNotMatch(rewritten, /\/book/);
assert.match(rewritten, /www\.crowdsourcechoir\.com/);

const htmlWithBook = `<p>See <a href="https://www.crowdsourcechoir.com/book">https://www.crowdsourcechoir.com/book</a></p>`;
const htmlRewritten = normalizeCrowdsourceWebsiteLinks(htmlWithBook);
assert.equal(htmlRewritten, `<p>See <a href="https://www.crowdsourcechoir.com">www.crowdsourcechoir.com</a></p>`);

const attachRewritten = replaceAttachmentWithBookLink("Hi Ada,\n\nI've attached a one-page overview for you.\n\nBest,\nJoel");
assert.doesNotMatch(attachRewritten, /attached a one-page/);
assert.doesNotMatch(attachRewritten, /\/book/);
assert.match(attachRewritten, /www\.crowdsourcechoir\.com/);

const signed = ensureEmailSignature(rewritten);
assert.equal(hasEmailSignature(signed), true);
assert.ok(signed.endsWith(EMAIL_SIGNATURE));
assert.equal(ensureEmailSignature(signed), signed);
assert.equal(ensureEmailSignature(signed).split(EMAIL_SIGNATURE).length - 1, 1);
assert.equal(stripEmailSignature(signed), rewritten);

const html = ensureEmailSignatureHtml("<html><body><p>Hi</p></body></html>");
assert.match(html, /Joel DeJong/);
assert.match(html, /American Songwriter/);
assert.ok(html.includes(`<a href="${WEBSITE_HREF}"`));
assert.match(html, />Crowdsource Choir<\/a>/);
assert.ok(html.includes("</body>"));
assert.equal(ensureEmailSignatureHtml(html), html);
const marked = markEditorSignature(html);
assert.match(marked, /csc-sec-signature/);
assert.match(marked, /data-csc-field="signature"/);
assert.match(marked, /Joel DeJong/);
assert.equal(markEditorSignature("<p>Hi</p>"), "<p>Hi</p>");
const custom = cleanSignatureHtml('We Are the Show<br><span data-csc-color="#FF4FA3" style="color:#FF4FA3">Stay pink</span><script>alert(1)</script>');
assert.match(custom, /We Are the Show/);
assert.match(custom, /data-csc-color="#FF4FA3"/);
assert.equal(custom.includes("script"), false);
const customSigned = ensureMarketingSignatureHtml("<html><body><p>Hi</p></body></html>", { color: "#f4f4f5", link: "#CFFF81" }, custom);
assert.match(customSigned, /We Are the Show/);
assert.match(customSigned, /color:#FF4FA3/);
assert.match(customSigned, /data-csc-signature="1"/);
assert.equal(customSigned.includes("Joel DeJong"), false);

console.log("signature and website link tests passed");
