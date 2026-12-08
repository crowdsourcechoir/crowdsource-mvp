import { libraryPhoto, type LibraryPhoto } from "@/lib/pitches/photo-library";

/**
 * Gather Boston case study — copy, links, and photo slots in one place.
 * Swap a photo by changing the library id below (or replace the file under public/pitch/library/).
 *
 * The wide room shot (`gather-boston-hall`) is softer; keep it inset, not as a full-bleed background.
 * Ralph’s sharper stage frames power the hero backdrop and section photos.
 */

export const GATHER_VIDEO_URL = "https://youtube.com/shorts/xihYC2S7Fp0?feature=share";
export const GATHER_CTA_MAILTO = "mailto:joel@crowdsourcechoir.com";
export const GATHER_PHOTO_CREDIT = "Ralph Alswang–NAIS";

export type GatherPhotoSlot = {
  id: string;
  photo: LibraryPhoto;
  /** Optional object-position hint for awkward crops (CSS value). */
  objectPosition?: string;
};

/** Photo placements for the case study. Update ids here to change photos site-wide. */
export const GATHER_PHOTOS = {
  /** Sharp stage frame behind the hero headline (not the soft room overview). */
  heroBackdrop: {
    id: "lead-we-gather",
    photo: libraryPhoto("lead-we-gather"),
    objectPosition: "center 30%",
  },
  /** Soft wide room overview — shown inset so resolution holds up. */
  room: {
    id: "gather-boston-hall",
    photo: libraryPhoto("gather-boston-hall"),
    objectPosition: "center 42%",
  },
  /** Joel and Ken leading */
  leaders: {
    id: "faces-mural-leaders",
    photo: libraryPhoto("faces-mural-leaders"),
    objectPosition: "center 40%",
  },
  /** Gather Anthem / stage screens */
  screens: {
    id: "gather-stage-screens",
    photo: libraryPhoto("gather-stage-screens"),
    objectPosition: "center 28%",
  },
  /** Participants on stage */
  finale: {
    id: "stage-wide-company",
    photo: libraryPhoto("stage-wide-company"),
    objectPosition: "center 38%",
  },
  /** Closing CTA backdrop */
  close: {
    id: "faces-mural-djembe",
    photo: libraryPhoto("faces-mural-djembe"),
    objectPosition: "center 35%",
  },
} as const satisfies Record<string, GatherPhotoSlot>;

export const GATHER_META = {
  title: "2,000+ voices. One original anthem. — Crowdsource Choir at Gather Boston",
  description:
    "Case study: Crowdsource Choir’s Anthem Experience at Gather in Boston — more than 2,000 educators, a Song Garden, and the world premiere of the Gather Anthem.",
  ogImage: GATHER_PHOTOS.leaders.photo.src,
} as const;

export const GATHER_COPY = {
  headline: "2,000+ voices. One original anthem.",
  subhead: "Crowdsource Choir at Gather in Boston",
  intro: [
    "What happens when a community shares its ideas, sees them turned into music, and sings them together?",
    "At Gather, more than 2,000 educators came together for an hour-long Crowdsource Choir experience built around their own voices, stories, and reflections. It culminated in the world premiere of the Gather Anthem—with participants joining us on stage and the whole room singing together.",
  ],
  watchLabel: "Watch a moment from Gather",
  communityHeading: "It started with the community",
  community: [
    "Before the event, we invited Gather participants to share their thoughts through the Song Garden: What brings you renewal? Where do you find belonging? What sustains you?",
    "Their responses became the creative material for the experience. Themes of nature, community, learning, and connection found their way into four original musical sections, each bringing a different part of the community’s voice into the room.",
  ],
  journeyHeading: "Four parts. One shared experience.",
  journey: [
    "We took the room on a musical journey—from reflection to connection to celebration.",
    "We opened with “Open Head, Open Heart, Open Will,” inspired by a phrase shared in the Song Garden. From there, the room learned and sang a round built around two community contributions: “Differences make us human” and “I am seen. I am valued.”",
    "For “Oceans,” we slowed things down. Inspired by the many people who shared that water brings them peace and renewal, the piece combined ambient music with samples from the community.",
    "Then came the Gather Anthem: an original song written for the people in the room, shaped by their contributions and the purpose of the gathering.",
  ],
  choirHeading: "The room became the choir",
  choir: [
    "For the finale, we invited participants to join us on stage. The music filled the exhibit hall, the audience sang along, and the space became a celebration of the community that had created it.",
    "We were the show.",
  ],
  closeHeading: "Imagine what your community could create.",
  close: [
    "Every gathering has a purpose. Every community has a voice. The Anthem Experience brings them together in an original song and a live moment made for your event.",
    "From the first Song Garden submission to the world premiere, Crowdsource Choir helps your people hear their ideas, sing them together, and become part of the show.",
  ],
  ctaLabel: "Let’s create something together",
} as const;
