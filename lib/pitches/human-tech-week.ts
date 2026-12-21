import type { CopyBlock, PitchSlide } from "@/app/sobeca-song-garden/content";
import { libraryPhoto } from "@/lib/pitches/photo-library";
import { plainPitchText } from "@/lib/pitches/rich-text";

const PREVIOUS_PHONE_SRC = "/pitch/library/song-garden-phone-selfie.jpg";
const PREVIOUS_PHONE_ALT =
  "Phone screen with the Crowdsource Choir Song Garden logo showing a person recording a selfie video singing";

/** Saved Human+Tech Week decks still point at the Song Garden phone. Serve the Human+Tech Week mark. */
export function withHumanTechPhone<T>(slides: T[]): T[] {
  const phone = libraryPhoto("human-tech-week-phone");
  const json = JSON.stringify(slides)
    .split(PREVIOUS_PHONE_SRC)
    .join(phone.src)
    .split(PREVIOUS_PHONE_ALT)
    .join(phone.alt);
  return JSON.parse(json) as T[];
}

const ENHANCEMENT_IMAGES = [
  {
    heading: "synchronized audience lighting",
    previous: ["/pitch/library/human-tech-week-phone.jpg"],
    photo: libraryPhoto("htw-audience-lighting"),
  },
  {
    heading: "immersive acoustics",
    previous: ["/pitch/library/composing-the-anthem.jpg"],
    photo: libraryPhoto("htw-immersive-acoustics"),
  },
  {
    heading: "live recording",
    previous: ["/pitch/library/faces-mural-djembe.jpg"],
    photo: libraryPhoto("htw-live-recording"),
  },
  {
    heading: "next-day anthem release",
    previous: ["/pitch/library/let-it-live-on.jpg"],
    photo: libraryPhoto("htw-next-day-release"),
  },
  {
    heading: "digital streaming release",
    previous: ["/pitch/library/let-it-live-on.jpg"],
    photo: libraryPhoto("htw-streaming-release"),
  },
] as const;

function enhancementFor(text: string) {
  const heading = plainPitchText(text).trim().toLowerCase();
  return ENHANCEMENT_IMAGES.find((item) => item.heading === heading);
}

function withEnhancementImage(block: CopyBlock, previous: readonly string[], photo: { src: string; alt: string }): CopyBlock {
  if (!("text" in block)) return block;
  const current = block.image;
  if (!current || (current !== photo.src && !previous.includes(current))) return block;
  return { ...block, image: photo.src, imageAlt: photo.alt };
}

/**
 * The saved "Imagine what else is possible" rows still point at reused library photos.
 * Serve a frame made for each enhancement, and leave any photo chosen later in the editor.
 */
export function withHumanTechEnhancementImages(slides: PitchSlide[]): PitchSlide[] {
  return slides.map((slide) => {
    const blocks = slide.blocks.map((block, index) => {
      if (!("text" in block)) return block;
      const match = enhancementFor(block.text);
      if (match) return withEnhancementImage(block, match.previous, match.photo);
      const previous = slide.blocks[index - 1];
      if (!previous || !("text" in previous)) return block;
      const beside = enhancementFor(previous.text);
      if (!beside || !block.image) return block;
      return withEnhancementImage(block, beside.previous, beside.photo);
    });
    return { ...slide, blocks };
  });
}

/** Phone mark first, then the enhancement frames on the saved Human+Tech Week deck. */
export function withHumanTechDeck(slides: PitchSlide[]): PitchSlide[] {
  return withHumanTechEnhancementImages(withHumanTechPhone(slides));
}

/** Anthem investment pitch for the Human+Tech Week 2027 grand opening. */
export const HUMAN_TECH_WEEK_NAME = "Human+Tech Week Pitch";

export const HUMAN_TECH_WEEK_PROMPT =
  "Human+Tech Week 2027 Anthem pitch for the grand opening. Make human flourishing undeniable: the opportunity, the original Anthem at IMAGINE on Monday, May 10, at 945 Market Street, the value of participation, and the creative investment, then invite them to book.";

const photo = {
  opportunity: libraryPhoto("human-tech-grand-opening"),
  experience: libraryPhoto("stage-wide-company"),
  value: libraryPhoto("faces-mural-leaders"),
  investment: libraryPhoto("conference-singers"),
  source: libraryPhoto("human-tech-week-phone"),
  create: libraryPhoto("composing-the-anthem"),
  activate: libraryPhoto("anthem-undeniable-moment"),
  extend: libraryPhoto("let-it-live-on"),
} as const;

const wash = 0.5;

/** The Human+Tech Week pitch, told like NAFSA LA: opportunity, experience, value, and investment. */
export const humanTechWeekSlides: PitchSlide[] = [
  {
    id: "opportunity",
    image: photo.opportunity.src,
    imageAlt: photo.opportunity.alt,
    wash,
    blocks: [
      { type: "line", text: "Human+Tech Week 2027 × Crowdsource Choir", bold: true },
      { type: "heading", text: "Make human flourishing undeniable." },
      {
        type: "paragraph",
        text: "What if Human+Tech Week didn’t just open the week—but gave the room an Anthem to sing?",
        rule: true,
      },
      {
        type: "paragraph",
        text: "Crowdsource Choir is a participatory entertainment company that transforms audiences into choirs and crowds into the show.",
        rule: true,
      },
      {
        type: "paragraph",
        text: "Our signature **Anthem Experience** turns the people opening the week, their shared conviction, and the theme Build a World Where Humanity Flourishes into an original musical experience everyone helps create and perform.",
        rule: true,
      },
      {
        type: "line",
        text: "They don’t just hear what Build a World Where Humanity Flourishes means. They sing it.",
        bold: true,
      },
    ],
  },
  {
    id: "experience",
    image: photo.experience.src,
    imageAlt: photo.experience.alt,
    wash,
    photoOverlay: "salmon",
    blocks: [
      { type: "heading", text: "An original Anthem. Made for the grand opening." },
      {
        type: "heading2",
        text: "1. SOURCE — Invite the week.",
        image: photo.source.src,
        imageAlt: photo.source.alt,
      },
      {
        type: "paragraph",
        text: "A Human+Tech Week–branded digital Song Garden invites attendees to contribute stories, voices, and aspirations before the grand opening.",
      },
      {
        type: "heading2",
        text: "2. CREATE — Compose the Anthem.",
        image: photo.create.src,
        imageAlt: photo.create.alt,
      },
      {
        type: "paragraph",
        text: "We transform those contributions into an original song inspired by the people opening the week and the theme Build a World Where Humanity Flourishes.",
      },
      {
        type: "heading2",
        text: "3. ACTIVATE — Grand opening.",
        image: photo.activate.src,
        imageAlt: photo.activate.alt,
      },
      {
        type: "paragraph",
        text: "A high-energy, facilitated live performance premieres the Anthem at IMAGINE on Monday, May 10, at 945 Market Street, with musicians and projected lyrics.",
      },
      {
        type: "heading2",
        text: "4. EXTEND — Let it live on.",
        image: photo.extend.src,
        imageAlt: photo.extend.alt,
      },
      {
        type: "paragraph",
        text: "Optional produced music, visuals, and video carry the opening into AGENCY, HOPE, REACH, and beyond the week.",
      },
      { type: "line", text: "The grand opening. The people in the room. One unforgettable moment." },
    ],
  },
  {
    id: "value",
    image: photo.value.src,
    imageAlt: photo.value.alt,
    wash,
    photoOverlay: "salmon",
    blocks: [
      { type: "heading", text: "Participation changes the equation." },
      { type: "heading2", text: "Connection across the room", icon: "connection" },
      {
        type: "paragraph",
        text: "Turn strangers from different companies, disciplines, and institutions into collaborators through a shared creative experience.",
      },
      { type: "heading2", text: "A theme made tangible", icon: "vision" },
      {
        type: "paragraph",
        text: "Bring Build a World Where Humanity Flourishes to life through something attendees feel, embody, and express together.",
      },
      { type: "heading2", text: "An unforgettable signature moment", icon: "opening" },
      {
        type: "paragraph",
        text: "Create an original experience that could only happen with these people, in this place, at this moment.",
      },
      { type: "heading2", text: "A story worth sharing", icon: "momentum" },
      {
        type: "paragraph",
        text: "Generate a moment of collective joy, with opportunities to extend its impact through original creative content.",
      },
      { type: "line", text: "Inspiring the Human+Tech Week community" },
    ],
  },
  {
    id: "investment",
    image: photo.investment.src,
    imageAlt: photo.investment.alt,
    wash,
    photoOverlay: "salmon",
    blocks: [
      { type: "heading", text: "An original experience. An undeniable moment." },
      { type: "heading2", text: "$15,000–$30,000" },
      { type: "paragraph", text: "Typical creative investment for a Signature Anthem Experience." },
      { type: "heading2", text: "Included" },
      {
        type: "paragraph",
        text: "Human+Tech Week–branded digital Song Garden and pre-event community invitation.",
      },
      { type: "paragraph", text: "Original Anthem composition inspired by community contributions." },
      {
        type: "paragraph",
        text: "Live, facilitated world premiere at the grand opening, with musicians and lyric projection.",
      },
      {
        type: "paragraph",
        text: "Creative planning and collaboration with Human+Tech Week’s programming and production teams.",
      },
      { type: "heading2", text: "Optional enhancements" },
      { type: "paragraph", text: "Professionally produced song, custom visual media, and edited event video." },
      {
        type: "paragraph",
        text: "Final investment depends on creative scope, scale, and production requirements. Travel and accommodations are additional.",
      },
      { type: "line", text: "Let’s make human flourishing something the room can feel—and sing." },
      { type: "kicker", text: "Crowdsource Choir" },
      { type: "paragraph", text: "sing@crowdsourcechoir.com" },
      { type: "paragraph", text: "crowdsourcechoir.com/book" },
    ],
  },
];
