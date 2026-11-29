import assert from "node:assert/strict";
import {
  getWebsite,
  getWebsiteByHost,
  isWebsiteHostPassthrough,
  WEBSITES,
  websiteCategoryLabel,
  websiteStatusLabel,
  websiteUrls,
} from "./catalog";

assert.ok(WEBSITES.length >= 3, "company + rave + song garden");

const company = getWebsite("crowdsourcechoir");
assert.ok(company, "crowdsourcechoir listing exists");
assert.equal(company?.domain, "crowdsourcechoir.com");
assert.equal(company?.previewPath, "/sites/crowdsourcechoir");
assert.equal(company?.status, "preview");
assert.match(company?.primaryAudience ?? "", /Anthem/i);
assert.deepEqual(websiteUrls(company!), ["crowdsourcechoir.com", "www.crowdsourcechoir.com"]);

const rave = getWebsite("ravechoir");
assert.ok(rave, "ravechoir listing exists");
assert.equal(rave?.domain, "ravechoir.com");
assert.equal(rave?.status, "draft");
assert.equal(rave?.category, "owned_entertainment");

const garden = getWebsite("songgarden");
assert.ok(garden, "songgarden listing exists");
assert.equal(garden?.domain, "songgarden.art");
assert.equal(garden?.category, "capability");

assert.equal(getWebsiteByHost("www.ravechoir.com")?.id, "ravechoir");
assert.equal(getWebsiteByHost("https://SongGarden.art/path")?.id, "songgarden");
assert.equal(getWebsiteByHost("crowdsourcechoir.com:443")?.id, "crowdsourcechoir");
assert.equal(getWebsiteByHost("unknown.example"), undefined);

assert.equal(websiteStatusLabel("preview"), "Preview");
assert.equal(websiteStatusLabel("live"), "Live");
assert.equal(websiteStatusLabel("draft"), "Draft");
assert.equal(websiteCategoryLabel("owned_entertainment"), "Owned entertainment");
assert.equal(getWebsite("missing"), undefined);

assert.equal(isWebsiteHostPassthrough("/api/auth/session"), true);
assert.equal(isWebsiteHostPassthrough("/admin/websites"), true);
assert.equal(isWebsiteHostPassthrough("/sites/ravechoir"), true);
assert.equal(isWebsiteHostPassthrough("/"), false);

const hosts = new Set<string>();
for (const site of WEBSITES) {
  for (const url of websiteUrls(site)) {
    assert.ok(!hosts.has(url), `duplicate host ${url}`);
    hosts.add(url);
  }
}

console.log("websites catalog ok");
