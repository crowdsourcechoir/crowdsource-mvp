/** The AI Conference 2027 — published team on https://aiconference.com/about/ */

export const AI_CONFERENCE_NAME = "The AI Conference";
export const AI_CONFERENCE_WEBSITE = "https://aiconference.com/about/";
export const AI_CONFERENCE_EVENT_NAME = "The AI Conference 2027";
export const AI_CONFERENCE_EVENT_DATE = "2027-10-12";
export const AI_CONFERENCE_QUEUE_TITLE = "The AI Conference 2027";
export const AI_CONFERENCE_QUEUE_DESCRIPTION =
  "The AI Conference 2027, October 12–14 at Moscone West in San Francisco. Applied AI for builders, operators, and executives. A participatory anthem the room performs. About: https://aiconference.com/about/";

export type AiConferenceContact = {
  fullName: string;
  roleTitle: string;
  roleCategory: string;
  email: string;
  roleDescription: string;
};

/**
 * The three operating contacts. Hunter domain search (1 credit, 1356→1357)
 * returned verified addresses. Advisors on the about page stay off this list.
 */
export const AI_CONFERENCE_CONTACTS: readonly AiConferenceContact[] = [
  {
    fullName: "Shon Burton",
    roleTitle: "Founder / Producer",
    roleCategory: "executive",
    email: "shon@aiconference.com",
    roleDescription: "Founder and producer of The AI Conference. Previously founded HiringSolved and MLconf.",
  },
  {
    fullName: "Karlee Vincent",
    roleTitle: "Director of Events",
    roleCategory: "events",
    email: "kvincent@aiconference.com",
    roleDescription: "Director of Events. Custom experiences, conference development, and sponsorship.",
  },
  {
    fullName: "Sheri Graeber",
    roleTitle: "VP of Operations",
    roleCategory: "executive",
    email: "sgraeber@aiconference.com",
    roleDescription: "VP of Operations. Logistics, vendor management, sponsors, and exhibitors.",
  },
];
