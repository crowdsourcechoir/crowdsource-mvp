export type LibraryPhoto = {
  id: string;
  src: string;
  alt: string;
  /** Where the original frame came from. */
  source: "site" | "book" | "event";
};

/**
 * Real Crowdsource Choir photos shared by every pitch.
 * Picking one sets the slide image. It does not upload a new file.
 */
export const PHOTO_LIBRARY: readonly LibraryPhoto[] = [
  {
    id: "conductor",
    src: "/pitch/library/conductor.jpg",
    alt: "A conductor with arms raised as a room of people sings",
    source: "site",
  },
  {
    id: "audience",
    src: "/pitch/library/audience.jpg",
    alt: "A crowd singing with their hands up",
    source: "site",
  },
  {
    id: "leaders",
    src: "/pitch/library/leaders.jpg",
    alt: "Two leaders facing a room of people singing",
    source: "site",
  },
  {
    id: "hands",
    src: "/pitch/library/hands.jpg",
    alt: "People with their hands up around a singer",
    source: "site",
  },
  {
    id: "balcony",
    src: "/pitch/library/balcony.jpg",
    alt: "A full room and a band still on stage",
    source: "site",
  },
  {
    id: "band",
    src: "/pitch/library/band.jpg",
    alt: "A band performing on a small stage",
    source: "site",
  },
  {
    id: "circle",
    src: "/pitch/library/circle.jpg",
    alt: "People gathered in a circle around musicians",
    source: "site",
  },
  {
    id: "arms-wide",
    src: "/pitch/library/arms-wide.jpg",
    alt: "A leader with arms wide in a room washed in blue and green light",
    source: "site",
  },
  {
    id: "anthem",
    src: "/pitch/library/anthem.jpg",
    alt: "A musician with one hand raised in front of a singing room",
    source: "book",
  },
  {
    id: "pointing",
    src: "/pitch/library/pointing.jpg",
    alt: "A musician pointing across a dim room of people",
    source: "book",
  },
  {
    id: "drums",
    src: "/pitch/library/drums.jpg",
    alt: "A drummer and guitarist playing for a seated crowd",
    source: "book",
  },
  {
    id: "wide-crowd",
    src: "/pitch/library/wide-crowd.jpg",
    alt: "A wide room of people with their hands raised toward the stage",
    source: "book",
  },
  {
    id: "leaders-side",
    src: "/pitch/library/leaders-side.jpg",
    alt: "Two leaders on stage, one turned toward the singing room",
    source: "book",
  },
  {
    id: "piano",
    src: "/pitch/library/piano.jpg",
    alt: "A painted piano and two guitars on a lit stage",
    source: "book",
  },
  {
    id: "faces-mural-leaders",
    src: "/pitch/library/faces-mural-leaders.jpg",
    alt: "Two leaders on stage with a ukulele and djembe in front of a multicolored faces mural",
    source: "event",
  },
  {
    id: "conference-table-drum",
    src: "/pitch/library/conference-table-drum.jpg",
    alt: "A drummer at a conference table as attendees gather and sing along",
    source: "event",
  },
  {
    id: "conference-singers",
    src: "/pitch/library/conference-singers.jpg",
    alt: "Conference attendees singing with open arms around a djembe player",
    source: "event",
  },
  {
    id: "conference-circle-joy",
    src: "/pitch/library/conference-circle-joy.jpg",
    alt: "A joyful circle of professionals singing around a drummer in a convention hall",
    source: "event",
  },
  {
    id: "conference-arms-open",
    src: "/pitch/library/conference-arms-open.jpg",
    alt: "Attendees with arms open singing together at a conference break",
    source: "event",
  },
  {
    id: "logo-stage",
    src: "/pitch/library/logo-stage.jpg",
    alt: "A speaker on stage in front of the Crowdsource Choir rainbow logo",
    source: "event",
  },
  {
    id: "lead-we-gather",
    src: "/pitch/library/lead-we-gather.jpg",
    alt: "A facilitator leading the room with a microphone while a drummer plays beside him",
    source: "event",
  },
  {
    id: "lead-profile",
    src: "/pitch/library/lead-profile.jpg",
    alt: "A facilitator in profile singing into a microphone on a lit stage",
    source: "event",
  },
  {
    id: "stage-djembe-choir",
    src: "/pitch/library/stage-djembe-choir.jpg",
    alt: "A djembe player surrounded by a diverse choir on a blue-lit stage",
    source: "event",
  },
  {
    id: "faces-mural-djembe",
    src: "/pitch/library/faces-mural-djembe.jpg",
    alt: "A djembe player with hands raised as participants cheer in front of a faces mural",
    source: "event",
  },
  {
    id: "stage-wide-company",
    src: "/pitch/library/stage-wide-company.jpg",
    alt: "A wide stage filled with conference participants during a Crowdsource Choir moment",
    source: "event",
  },
  {
    id: "logo-keynote",
    src: "/pitch/library/logo-keynote.jpg",
    alt: "A keynote moment with the Crowdsource Choir logo glowing behind the speaker",
    source: "event",
  },
  {
    id: "djembe-close",
    src: "/pitch/library/djembe-close.jpg",
    alt: "A close view of a djembe player on stage against a colorful faces mural",
    source: "event",
  },
  {
    id: "gather-boston-hall",
    src: "/pitch/library/gather-boston-hall.jpg",
    alt: "A high view of the Gather Boston exhibit hall filled with attendees facing a brightly lit Crowdsource Choir stage",
    source: "event",
  },
  {
    id: "gather-joel-ken-audience",
    src: "/pitch/library/gather-joel-ken-audience.jpg",
    alt: "Joel and Ken leading on stage with a colorful faces mural while the audience watches from the floor",
    source: "event",
  },
  {
    id: "gather-stage-screens",
    src: "/pitch/library/gather-stage-screens.jpg",
    alt: "Gather Boston stage screens showing a live feed, the Gather logo, and the Crowdsource Choir logo",
    source: "event",
  },
] as const;

export function libraryPhoto(id: string): LibraryPhoto {
  const photo = PHOTO_LIBRARY.find((item) => item.id === id);
  if (!photo) throw new Error(`Unknown library photo: ${id}`);
  return photo;
}
