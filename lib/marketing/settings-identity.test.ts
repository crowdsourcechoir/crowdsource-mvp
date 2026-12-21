// node --experimental-strip-types --import ./scripts/marketing/register-strip-types.mjs lib/marketing/settings-identity.test.ts
import assert from "node:assert/strict";
import { mergeMarketingSettings, withSettingsIdentity } from "./settings-identity";
import { DEFAULT_MARKETING_SETTINGS } from "./types";

const current = {
  ...DEFAULT_MARKETING_SETTINGS,
  fromEmail: "old@crowdsourcechoir.com",
  replyTo: "reply@crowdsourcechoir.com",
  physicalAddress: "1 Main",
};

const merged = mergeMarketingSettings(current, {
  fromName: "  Choir  ",
  fromEmail: "  hello@crowdsourcechoir.com  ",
  replyTo: "  ",
  companyName: "  Crowdsource Choir  ",
  physicalAddress: "  Seattle  ",
  ingestSecret: "  secret  ",
});

assert.equal(merged.fromName, "Choir");
assert.equal(merged.fromEmail, "hello@crowdsourcechoir.com");
assert.equal(merged.replyTo, null);
assert.equal(merged.companyName, "Crowdsource Choir");
assert.equal(merged.physicalAddress, "Seattle");
assert.equal(merged.ingestSecret, "secret");
assert.equal(merged.sendsEnabled, false);

const unchanged = mergeMarketingSettings(current, { sendsEnabled: true });
assert.equal(unchanged.fromEmail, "old@crowdsourcechoir.com");
assert.equal(unchanged.replyTo, "reply@crowdsourcechoir.com");
assert.equal(unchanged.sendsEnabled, true);

const filled = withSettingsIdentity(
  { fromName: "", fromEmail: "", replyTo: null },
  { fromName: "Crowdsource Choir", fromEmail: "hello@crowdsourcechoir.com", replyTo: "hello@crowdsourcechoir.com" }
);
assert.equal(filled.fromName, "Crowdsource Choir");
assert.equal(filled.fromEmail, "hello@crowdsourcechoir.com");
assert.equal(filled.replyTo, "hello@crowdsourcechoir.com");

const kept = withSettingsIdentity(
  { fromName: "Show", fromEmail: "show@crowdsourcechoir.com", replyTo: "show@crowdsourcechoir.com" },
  { fromName: "Crowdsource Choir", fromEmail: "hello@crowdsourcechoir.com", replyTo: null }
);
assert.equal(kept.fromName, "Show");
assert.equal(kept.fromEmail, "show@crowdsourcechoir.com");
assert.equal(kept.replyTo, "show@crowdsourcechoir.com");

console.log("settings identity tests ok");
