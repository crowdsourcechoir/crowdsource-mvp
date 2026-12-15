import type { PitchSlide } from "@/app/sobeca-song-garden/content";
import { libraryPhoto } from "@/lib/pitches/photo-library";

/** Anthem pitch for the Human+Tech Week 2027 grand opening. */
export const HUMAN_TECH_WEEK_NAME = "Human+Tech Week Pitch";

export const HUMAN_TECH_WEEK_PROMPT =
  "Human+Tech Week 2027 Anthem pitch for the grand opening. Make human flourishing undeniable: a participatory world premiere of an original Anthem at IMAGINE on Monday, May 10, at 945 Market Street. Walk from the promise through creative potential, participation, the Anthem, the process, the grand opening, and the value, then invite them to book.";

const photo = {
  promise: libraryPhoto("human-tech-grand-opening"),
  potential: libraryPhoto("stage-djembe-choir"),
  participation: libraryPhoto("conference-arms-open"),
  experience: libraryPhoto("stage-wide-company"),
  process: libraryPhoto("lead-we-gather"),
  possibilities: libraryPhoto("faces-mural-djembe"),
  value: libraryPhoto("faces-mural-leaders"),
  invitation: libraryPhoto("conference-singers"),
} as const;

const wash = 0.5;

/** The Human+Tech Week pitch, told from promise to invitation, for the May 10 grand opening. */
export const humanTechWeekSlides: PitchSlide[] = [
  {
    id: "promise",
    image: photo.promise.src,
    imageAlt: photo.promise.alt,
    wash: 0.38,
    blocks: [
      { type: "heading", text: "Make human flourishing undeniable." },
      {
        type: "paragraph",
        text: "Crowdsource Choir is a participatory entertainment company.",
        bold: true,
      },
      {
        type: "paragraph",
        text: "We turn audiences into choirs, crowds into the show, and a gathering’s conviction into an unforgettable collective experience.",
      },
      {
        type: "paragraph",
        text: "What if Human+Tech Week didn’t just open the week—but gave the room an Anthem to sing?",
        bold: true,
      },
      { type: "kicker", text: "Human+Tech Week 2027 × Crowdsource Choir" },
    ],
  },
  {
    id: "potential",
    image: photo.potential.src,
    imageAlt: photo.potential.alt,
    wash,
    reveal: "steps",
    blocks: [
      { type: "heading", text: "The room is full of untapped creative potential." },
      {
        type: "paragraph",
        text: "Human+Tech Week brings together the people deciding what gets built, funded, and adopted—founders, operators, investors, and the institutions shaping work, health, and cities.",
      },
      { type: "paragraph", text: "Every person brings a distinct voice, story, and stake in what comes next." },
      {
        type: "paragraph",
        text: "Together, they form a gathering that could only happen with these people, in this city, at this moment.",
      },
      { type: "line", text: "Something extraordinary happens when we welcome those voices into harmony." },
    ],
  },
  {
    id: "participation",
    image: photo.participation.src,
    imageAlt: photo.participation.alt,
    wash,
    reveal: "steps",
    blocks: [
      { type: "heading", text: "Participation is the difference." },
      { type: "heading2", text: "Traditional — Observe" },
      { type: "paragraph", text: "The experience happens in front of you." },
      { type: "heading2", text: "Immersive — Enter" },
      { type: "paragraph", text: "The experience happens around you." },
      { type: "heading2", text: "Interactive — Influence" },
      { type: "paragraph", text: "The experience responds to you." },
      { type: "heading2", text: "Participatory — Co-create" },
      { type: "paragraph", text: "Something original emerges because of what we create together." },
      {
        type: "paragraph",
        text: "Participation dissolves the barrier between the stage and the room, inviting strangers to become collaborators.",
      },
      { type: "line", text: "We don’t just talk about human flourishing. We experience it together." },
    ],
  },
  {
    id: "experience",
    image: photo.experience.src,
    imageAlt: photo.experience.alt,
    wash,
    reveal: "steps",
    blocks: [
      { type: "heading", text: "Anthem. Made for the grand opening." },
      {
        type: "paragraph",
        text: "Our signature Anthem Experience transforms the people, purpose, and theme of IMAGINE into an original song, created specifically for this gathering.",
      },
      {
        type: "paragraph",
        text: "Then we bring it to life in a high-energy, participatory world premiere at the grand opening, where the room becomes the choir and the crowd becomes the show.",
      },
      { type: "paragraph", text: "No auditions. No sheet music. No musical experience required." },
      { type: "line", text: "They don’t just hear “Build a World Where Humanity Flourishes.” They sing it." },
    ],
  },
  {
    id: "process",
    image: photo.process.src,
    imageAlt: photo.process.alt,
    wash,
    reveal: "steps",
    blocks: [
      { type: "heading", text: "From the people in the room to collective expression." },
      { type: "heading2", text: "1. SOURCE — Invite the week." },
      {
        type: "paragraph",
        text: "A Human+Tech Week Song Garden gathers voices, stories, and aspirations before Monday.",
      },
      { type: "paragraph", text: "What world are we here to build?", bold: true },
      { type: "heading2", text: "2. CREATE — Compose the Anthem." },
      {
        type: "paragraph",
        text: "We transform their contributions into an original Anthem reflecting IMAGINE, the week’s conviction that human flourishing is the purpose of technological progress, and the future this room came to shape.",
      },
      { type: "heading2", text: "3. ACTIVATE — Grand opening." },
      {
        type: "paragraph",
        text: "Monday, May 10, at 945 Market Street. Through live music, projected lyrics, and high-energy facilitation, the room premieres the Anthem as the week begins.",
      },
      { type: "heading2", text: "4. EXTEND — Let it live on." },
      {
        type: "paragraph",
        text: "Optional professionally produced music, visuals, and video carry the opening into AGENCY, HOPE, REACH, and the communities that leave with it.",
      },
      { type: "line", text: "The experience begins before the music—and can resonate through the week." },
    ],
  },
  {
    id: "possibilities",
    image: photo.possibilities.src,
    imageAlt: photo.possibilities.alt,
    wash,
    reveal: "steps",
    blocks: [
      { type: "heading", text: "One Anthem. The moment that opens the week." },
      { type: "heading2", text: "Grand Opening" },
      {
        type: "paragraph",
        text: "Monday, May 10. IMAGINE, hosted by Nichol Bradford. Build a World Where Humanity Flourishes becomes something the room can feel, embody, and sing before the summits begin.",
      },
      { type: "heading2", text: "A tone for the four days" },
      {
        type: "paragraph",
        text: "The premiere sets the room. AGENCY, HOPE, and REACH carry a week that already knows what it sounds like when people make something together.",
      },
      {
        type: "line",
        text: "The experience is original to Human+Tech Week and the people who open it.",
      },
    ],
  },
  {
    id: "value",
    image: photo.value.src,
    imageAlt: photo.value.alt,
    wash,
    reveal: "steps",
    blocks: [
      { type: "heading", text: "Participation creates value beyond the moment." },
      { type: "heading2", text: "A room that arrives as strangers" },
      {
        type: "paragraph",
        text: "Invite founders, operators, and decision-makers into one shared creative act.",
      },
      { type: "heading2", text: "A conviction made tangible" },
      {
        type: "paragraph",
        text: "Transform human flourishing from the week’s conviction into something participants experience firsthand.",
      },
      { type: "heading2", text: "A signature opening" },
      { type: "paragraph", text: "Give May 10 an original moment that could only belong to this week." },
      { type: "heading2", text: "A story worth sharing" },
      {
        type: "paragraph",
        text: "Give attendees a joyful memory, and original creative content that can travel with the week.",
      },
      { type: "line", text: "People remember what they help create." },
    ],
  },
  {
    id: "invitation",
    image: photo.invitation.src,
    imageAlt: photo.invitation.alt,
    wash,
    reveal: "steps",
    blocks: [
      { type: "heading", text: "What if the week began with the room singing the future it came to build?" },
      { type: "paragraph", text: "Distinct voices. A shared conviction. One extraordinary opening." },
      {
        type: "paragraph",
        text: "Let’s explore creating the IMAGINE Anthem—an original, participatory experience for the grand opening on Monday, May 10, at 945 Market Street in San Francisco.",
      },
      {
        type: "line",
        text: "The future isn’t something we wait for. It’s something we create together.",
      },
      { type: "kicker", text: "Human+Tech Week 2027 × Crowdsource Choir" },
      { type: "paragraph", text: "Make the moment undeniable.", bold: true },
      { type: "paragraph", text: "www.crowdsourcechoir.com/book" },
      { type: "paragraph", text: "sing@crowdsourcechoir.com" },
    ],
  },
];
