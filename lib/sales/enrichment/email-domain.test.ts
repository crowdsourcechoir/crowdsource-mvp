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

const biomaterials = emailDomainsForOrganization({
  websiteUrl: "https://meetings.biomaterials.org/",
  organizationName: "Society For Biomaterials",
});
assert.deepEqual(biomaterials.domains, ["biomaterials.org"]);
assert.equal(biomaterials.skippedEventHost, "meetings.biomaterials.org");

const farmBureau = emailDomainsForOrganization({
  websiteUrl: "https://convention.fb.org/",
  organizationName: "American Farm Bureau Convention",
});
assert.deepEqual(farmBureau.domains, ["fb.org"]);

const aaas = emailDomainsForOrganization({
  websiteUrl: "https://meetings.aaas.org/",
  organizationName: "AAAS Annual Meeting",
});
assert.deepEqual(aaas.domains, ["aaas.org"]);

const nacds = emailDomainsForOrganization({
  websiteUrl: "https://annual.nacds.org/",
  organizationName: "NACDS Annual Meeting",
});
assert.deepEqual(nacds.domains, ["nacds.org"]);

const mark43 = emailDomainsForOrganization({
  websiteUrl: "https://elevate.mark43.com/2027",
  organizationName: "ELEVATE — Mark43",
});
assert.deepEqual(mark43.domains, ["mark43.com"]);
assert.equal(mark43.domains.includes("elevate.com"), false);

const swaim = emailDomainsForOrganization({
  websiteUrl: "https://swaimstrategies.com/elevate-conference/",
  organizationName: "Elevate — Swaim Strategies",
});
assert.deepEqual(swaim.domains, ["swaimstrategies.com"]);

const iccfa = emailDomainsForOrganization({
  websiteUrl: "https://iccfa.com/annual/",
  organizationName: "ICCFA",
});
assert.deepEqual(iccfa.domains, ["iccfa.com"]);

const scope = emailDomainsForOrganization({
  websiteUrl: "https://www.scopesummit.com/",
  organizationName: "SCOPE Summit",
  contactEmails: ["mlieberman@healthtech.com", "mfilshtinsky@healthtech.com"],
});
assert.equal(scope.domains[0], "healthtech.com");
assert.equal(scope.skippedEventHost, "scopesummit.com");

const fanatics = emailDomainsForOrganization({
  websiteUrl: "https://fanaticsfest.com",
  organizationName: "Fanatics Fest",
  contactEmails: ["lfensterman@fanaticsinc.com", "ejlaratta@fanaticsinc.com"],
});
assert.equal(fanatics.domains[0], "fanaticsinc.com");

const informa = emailDomainsForOrganization({
  websiteUrl: "https://informaconnect.com/create/",
  organizationName: "CREATE — Informa",
  contactEmails: ["harriet.spence@informa.com", "christopher.lycett@informa.com"],
});
assert.equal(informa.domains[0], "informa.com");

const iwce = emailDomainsForOrganization({
  websiteUrl: "https://iwceexpo.com/",
  organizationName: "IWCE",
  contactEmails: ["erin.lemoine@informa.com", "freya.smale@informa.com"],
});
assert.equal(iwce.domains[0], "informa.com");

const paint = emailDomainsForOrganization({
  websiteUrl: "https://www.paint.org/aca-events/2027-aca-annual-meeting-coatingstech-conference/",
  organizationName: "American Coatings Association",
});
assert.deepEqual(paint.domains, ["paint.org"]);

console.log("email-domain tests passed");
