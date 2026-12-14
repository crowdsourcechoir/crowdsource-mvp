import assert from "node:assert/strict";
import { describeEmailDomainChoice, emailDomainsForOrganization, isEventMicrosite } from "./email-domain";

const google = emailDomainsForOrganization({
  websiteUrl: "https://cloud.withgoogle.com/next",
  organizationName: "Google Next 27",
});
assert.deepEqual(google.domains, ["google.com", "withgoogle.com"]);
assert.equal(google.skippedEventHost, "cloud.withgoogle.com");
assert.match(describeEmailDomainChoice(google, "google.com"), /skipped the event page/);
assert.match(describeEmailDomainChoice(google, "google.com"), /google\.com/);
assert.equal(isEventMicrosite("https://cloud.withgoogle.com/next"), true);

const figma = emailDomainsForOrganization({
  websiteUrl: "https://www.figma.com",
  organizationName: "Figma",
});
assert.deepEqual(figma.domains, ["figma.com"]);
assert.equal(figma.skippedEventHost, null);

const figmaEvent = emailDomainsForOrganization({
  websiteUrl: "https://events.figma.com/config",
  organizationName: "Figma Config 2027",
});
assert.deepEqual(figmaEvent.domains, ["figma.com"]);
assert.equal(figmaEvent.skippedEventHost, "events.figma.com");

const ana = emailDomainsForOrganization({
  websiteUrl: "https://www.ana.net/conference",
  organizationName: "ANA",
});
assert.deepEqual(ana.domains, ["ana.net"]);
assert.equal(ana.skippedEventHost, null);

const seahawks = emailDomainsForOrganization({
  websiteUrl: "https://www.seahawks.com/",
  organizationName: "Seattle Seahawks",
});
assert.deepEqual(seahawks.domains, ["seahawks.com"]);

const storm = emailDomainsForOrganization({
  websiteUrl: "https://storm.wnba.com/",
  organizationName: "Seattle Storm",
});
assert.deepEqual(storm.domains, ["storm.wnba.com"]);

console.log("email-domain tests passed");
