import assert from "node:assert/strict";
import { getWebsite, WEBSITES, websiteStatusLabel } from "./catalog";

assert.ok(WEBSITES.length >= 1, "at least one website");
const site = getWebsite("crowdsourcechoir");
assert.ok(site, "crowdsourcechoir listing exists");
assert.equal(site?.domain, "crowdsourcechoir.com");
assert.equal(site?.previewPath, "/sites/crowdsourcechoir");
assert.equal(site?.status, "preview");
assert.match(site?.primaryAudience ?? "", /Anthem/i);
assert.equal(websiteStatusLabel("preview"), "Preview");
assert.equal(websiteStatusLabel("live"), "Live");
assert.equal(websiteStatusLabel("draft"), "Draft");
assert.equal(getWebsite("missing"), undefined);

console.log("websites catalog ok");
