import type { PitchSlide } from "@/app/sobeca-song-garden/content";
import {
  GATHER_COPY,
  GATHER_CTA_MAILTO,
  GATHER_PHOTO_CREDIT,
  GATHER_PHOTOS,
  GATHER_VIDEO_URL,
} from "@/lib/gather/content";

/** Case study pitch deck for Crowdsource Choir at Gather in Boston. */
export const GATHER_PITCH_NAME = "Gather Case Study";

export const GATHER_PITCH_PROMPT =
  "Case study pitch deck for Crowdsource Choir at Gather in Boston: 2,000+ educators, a pre-event Song Garden, a four-part musical journey culminating in the world premiere of the Gather Anthem, and an invitation to create an Anthem Experience together.";

/**
 * Viewport-fitted slide deck version of the Gather Boston case study,
 * matching the interactive PitchSlideshow format used across all pitches.
 */
export const gatherSlides: PitchSlide[] = [
  {
    id: "hero",
    image: GATHER_PHOTOS.heroBackdrop.photo.src,
    imageAlt: GATHER_PHOTOS.heroBackdrop.photo.alt,
    wash: 0.42,
    blocks: [
      { type: "kicker", text: "Case Study · Gather in Boston" },
      { type: "heading", text: GATHER_COPY.headline },
      { type: "paragraph", text: GATHER_COPY.intro[0], bold: true },
      { type: "paragraph", text: GATHER_COPY.intro[1] },
      { type: "paragraph", text: `[${GATHER_COPY.watchLabel} ↗](${GATHER_VIDEO_URL})` },
      { type: "line", text: GATHER_COPY.subhead },
    ],
  },
  {
    id: "community",
    image: GATHER_PHOTOS.leaders.photo.src,
    imageAlt: GATHER_PHOTOS.leaders.photo.alt,
    wash: 0.45,
    blocks: [
      { type: "kicker", text: "1. Source · Song Garden" },
      { type: "heading", text: `${GATHER_COPY.communityHeading}.` },
      { type: "paragraph", text: GATHER_COPY.community[0] },
      { type: "paragraph", text: GATHER_COPY.community[1] },
      { type: "line", text: "What brings you renewal? Where do you find belonging? What sustains you?" },
    ],
  },
  {
    id: "journey",
    image: GATHER_PHOTOS.screens.photo.src,
    imageAlt: GATHER_PHOTOS.screens.photo.alt,
    wash: 0.5,
    blocks: [
      { type: "kicker", text: "2. Create · Musical Journey" },
      { type: "heading", text: GATHER_COPY.journeyHeading },
      { type: "heading2", text: "1. Open Head, Open Heart, Open Will" },
      {
        type: "paragraph",
        text: "Inspired by a phrase shared in the Song Garden—opening the room from reflection into shared presence.",
      },
      { type: "heading2", text: "2. Voices in Round" },
      {
        type: "paragraph",
        text: "The room learned and sang a round built around two community contributions: “Differences make us human” and “I am seen. I am valued.”",
      },
      { type: "heading2", text: "3. Oceans" },
      {
        type: "paragraph",
        text: "Inspired by the many people who shared that water brings them peace and renewal, combining ambient music with samples from the community.",
      },
      { type: "heading2", text: "4. The Gather Anthem" },
      {
        type: "paragraph",
        text: "An original song written for the people in the room, shaped by their contributions and the purpose of the gathering.",
      },
      { type: "line", text: "From reflection to connection to celebration." },
    ],
  },
  {
    id: "choir",
    image: GATHER_PHOTOS.finale.photo.src,
    imageAlt: GATHER_PHOTOS.finale.photo.alt,
    wash: 0.42,
    blocks: [
      { type: "kicker", text: "3. Activate · World Premiere" },
      { type: "heading", text: `${GATHER_COPY.choirHeading}.` },
      { type: "paragraph", text: GATHER_COPY.choir[0] },
      { type: "paragraph", text: `[${GATHER_COPY.watchLabel} ↗](${GATHER_VIDEO_URL})` },
      { type: "line", text: GATHER_COPY.choir[1] },
    ],
  },
  {
    id: "invitation",
    image: GATHER_PHOTOS.close.photo.src,
    imageAlt: GATHER_PHOTOS.close.photo.alt,
    wash: 0.45,
    blocks: [
      { type: "kicker", text: "Anthem Experience" },
      { type: "heading", text: GATHER_COPY.closeHeading },
      { type: "paragraph", text: GATHER_COPY.close[0] },
      { type: "paragraph", text: GATHER_COPY.close[1] },
      {
        type: "paragraph",
        text: `Crowdsource Choir · [${GATHER_COPY.watchLabel} ↗](${GATHER_VIDEO_URL}) · [joel@crowdsourcechoir.com](${GATHER_CTA_MAILTO})`,
      },
      { type: "kicker", text: `Photography: ${GATHER_PHOTO_CREDIT}` },
      { type: "line", text: `${GATHER_COPY.ctaLabel}.` },
    ],
  },
];
