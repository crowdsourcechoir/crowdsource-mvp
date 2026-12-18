import type { PitchSlide } from "@/app/sobeca-song-garden/content";
import { plainPitchText } from "@/lib/pitches/rich-text";

/** Public name for the 2026 story, told as square cards on one stage. */
export const WRAPPED_2026_NAME = "2026 Wrapped";

export const WRAPPED_2026_PROMPT =
  "2026 Wrapped. One stage, and a square card or video in the center. Slides 2, 3, and 11 are open for a square video, in that order.";

const home = "/pitch/2026-wrapped";

/** The stage stays on this photo. The square in front is what changes. */
export const WRAPPED_BACKGROUND = {
  src: `${home}/01-title.png`,
  alt: "Joel singing into a microphone on a blue-lit stage, the 2026 Wrapped title across the frame",
} as const;

function card(id: string, file: string, alt: string): PitchSlide {
  return {
    id,
    image: WRAPPED_BACKGROUND.src,
    imageAlt: WRAPPED_BACKGROUND.alt,
    wash: 0.45,
    blocks: [{ type: "image", src: `${home}/${file}`, alt }],
  };
}

function videoSlot(id: string, label: string): PitchSlide {
  return {
    id,
    image: WRAPPED_BACKGROUND.src,
    imageAlt: WRAPPED_BACKGROUND.alt,
    wash: 0.45,
    blocks: [
      { type: "line", text: label },
      { type: "video", src: "", alt: label, width: 100, height: 100 },
    ],
  };
}

/**
 * Fifteen frames. The pictures stay in story order.
 * Slides 2, 3, and 11 are empty squares for the three videos, uploaded in that order.
 */
export const wrapped2026Slides: PitchSlide[] = [
  card("title", "01-title.png", "2026 Wrapped"),
  videoSlot("video-1", "Square video 1"),
  videoSlot("video-2", "Square video 2"),
  card(
    "boulder",
    "02-boulder.png",
    "Boulder, Colorado. February. Our first original composition for a conference. A backstage conversation planted the seed for Song Garden."
  ),
  card(
    "anthem",
    "03-anthem.png",
    "The birth of Anthem. March. Our original anthem, Living Fully, moved a CEO to tears at a corporate retreat."
  ),
  card(
    "turn",
    "04-turn.png",
    "An unexpected turn. March. A mountain-bike crash, a torn ACL, and a season of creative incubation."
  ),
  card(
    "garden",
    "05-garden.png",
    "Planting the Song Garden. April. Behind the scenes, systems to unlock crowdsourced creativity and communal songwriting."
  ),
  card(
    "solstice",
    "06-solstice.png",
    "Summer Solstice. June. Song Garden’s public debut at Alki Beach, and the anthem Seattle in Summertime."
  ),
  card("park", "07-park.png", "Celebrating a new park. September. Renton’s Harvest Festival Extravaganza."),
  card(
    "bloom",
    "08-bloom.png",
    "Not everything bloomed. September. The six-month Song Garden series was canceled, a lesson in where and with whom we grow."
  ),
  videoSlot("video-3", "Square video 3"),
  card(
    "wfea",
    "09-wfea.png",
    "WFEA. October. Opening the Washington Festivals and Events Association conference with I’m Here for You."
  ),
  card("boston", "10-boston.png", "Boston. December. 2000 attendees, 4 original compositions, 1 crowdsourced anthem sung together."),
  card(
    "ken",
    "11-ken.png",
    "Shout-out to Ken Nsimbi. A dear friend and a stalwart supporter of the Crowdsource Choir vision."
  ),
  card(
    "close",
    "12-show.png",
    "We are the show. Thank you for sharing your voices, stories, and imagination. Let’s raise the vibe in 2027."
  ),
];

export type WrappedFrame =
  | { kind: "image"; src: string; alt: string }
  | { kind: "video"; src: string; alt: string };

/** Full-bleed stage behind the square. A slide background chosen in the editor wins over the title photo. */
export function wrappedStageBackground(slide: PitchSlide): { kind: "image" | "video"; src: string } {
  const video = slide.video?.trim();
  if (video) return { kind: "video", src: video };
  const image = slide.image?.trim();
  return { kind: "image", src: image || WRAPPED_BACKGROUND.src };
}

/** Kickers sit under the square. The editor stores them; the live stage has to print them. */
export function wrappedKickers(slide: PitchSlide): string[] {
  return slide.blocks.flatMap((block) => {
    if (block.type !== "kicker" || !("text" in block)) return [];
    const text = plainPitchText(block.text).trim();
    return text ? [text] : [];
  });
}

/** The square in front of the stage: a photo, a video, or an empty video well. */
export function wrappedFrame(slide: PitchSlide): WrappedFrame {
  const video = slide.blocks.find((block) => block.type === "video");
  if (video && video.type === "video") {
    return { kind: "video", src: video.src.trim(), alt: video.alt || "Square video" };
  }
  const image = slide.blocks.find((block) => block.type === "image");
  if (image && image.type === "image") {
    return { kind: "image", src: image.src, alt: image.alt };
  }
  return { kind: "image", src: slide.image, alt: slide.imageAlt };
}
