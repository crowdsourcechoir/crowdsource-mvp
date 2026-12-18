import assert from "node:assert/strict";
import { gmailOutboundContent } from "./send";

const campaign = "<html><body><p>Thank you for sharing your voices.</p></body></html>";
const unsigned = gmailOutboundContent({
  body: "Thank you for sharing your voices.",
  html: campaign,
  appendSignature: false,
});
assert.equal(unsigned.html, campaign);
assert.doesNotMatch(unsigned.plain, /Joel DeJong/);
assert.doesNotMatch(unsigned.html, /American Songwriter/);

const signed = gmailOutboundContent({
  body: "Hello from sales.",
  html: "<p>Hello from sales.</p>",
});
assert.match(signed.plain, /Joel DeJong/);
assert.match(signed.html, /American Songwriter/);
assert.match(signed.html, /https:\/\/www\.crowdsourcechoir\.com/);

console.log("gmail outbound signature tests passed");
