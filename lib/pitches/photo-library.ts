export type LibraryPhotoSource = "story" | "fan-chant" | "site" | "book" | "event";

export type LibraryPhoto = {
  id: string;
  src: string;
  alt: string;
  /** Where the original frame came from. */
  source: LibraryPhotoSource;
};

/**
 * Shared Crowdsource Choir photo & visual library available across every pitch
 * as both full-bleed slide backgrounds and inline supporting images beside text.
 * Picking one references the static asset directly without uploading a new file.
 */
export const PHOTO_LIBRARY: readonly LibraryPhoto[] = [
  {
    id: "chant-garden-phone-selfie",
    src: "/pitch/library/chant-garden-phone-selfie.jpg",
    alt: "Phone screen with the Fan Chant logo showing a fan recording a selfie video singing a chant",
    source: "story",
  },
  {
    id: "composing-the-chant",
    src: "/pitch/library/composing-the-chant.jpg",
    alt: "Composing the chant in the Fan Chant studio from fan vocal submissions and stadium beats",
    source: "story",
  },
  {
    id: "fan-chant-in-game-moment",
    src: "/pitch/library/fan-chant-in-game-moment.jpg",
    alt: "The undeniable Fan Chant in-game moment in a purple-lit arena with hands raised beneath a glowing soundwave screen",
    source: "story",
  },
  {
    id: "fan-chant-celebrates-the-fan",
    src: "/pitch/library/fan-chant-celebrates-the-fan.jpg",
    alt: "Purple-lit arena Jumbotron spotlighting the fan creator alongside their original smartphone chant video",
    source: "story",
  },
  {
    id: "fan-chant-fan-leads-chant",
    src: "/pitch/library/fan-chant-fan-leads-chant.jpg",
    alt: "The fan creator standing at center court in a purple-lit arena with a microphone hyping the roaring crowd",
    source: "story",
  },
  {
    id: "fan-chant-crowd-goes-nuts",
    src: "/pitch/library/fan-chant-crowd-goes-nuts.jpg",
    alt: "Packed purple-lit arena going wild with hands raised as the Jumbotron decibel meter maxes out at 118 dB",
    source: "story",
  },
  {
    id: "fenway-chant-garden-phone",
    src: "/pitch/library/fenway-chant-garden-phone.jpg",
    alt: "Phone screen with the Fan Chant logo showing a baseball fan at Fenway recording a selfie video singing a chant",
    source: "story",
  },
  {
    id: "fenway-composing-the-chant",
    src: "/pitch/library/fenway-composing-the-chant.jpg",
    alt: "Composing the chant in the Fan Chant studio from Fenway fan vocal submissions and ballpark instrumentation",
    source: "story",
  },
  {
    id: "fenway-in-game-moment",
    src: "/pitch/library/fenway-in-game-moment.jpg",
    alt: "Packed night game at Fenway with Red Sox fans raising their fists and singing beneath a glowing soundwave scoreboard",
    source: "story",
  },
  {
    id: "fenway-celebrates-the-fan",
    src: "/pitch/library/fenway-celebrates-the-fan.jpg",
    alt: "Fenway ballpark Jumbotron spotlighting the smiling fan creator alongside their original smartphone chant video",
    source: "story",
  },
  {
    id: "fenway-fan-leads-chant",
    src: "/pitch/library/fenway-fan-leads-chant.jpg",
    alt: "Baseball fan standing in the middle of the Fenway infield with a microphone hyping the roaring ballpark crowd",
    source: "story",
  },
  {
    id: "fenway-ballpark-goes-nuts",
    src: "/pitch/library/fenway-ballpark-goes-nuts.jpg",
    alt: "Fenway fans with hands raised roaring as the ballpark Jumbotron decibel meter maxes out at 118 dB",
    source: "story",
  },
  {
    id: "song-garden-phone-selfie",
    src: "/pitch/library/song-garden-phone-selfie.jpg",
    alt: "Phone screen with the Crowdsource Choir Song Garden logo showing a person recording a selfie video singing",
    source: "story",
  },
  {
    id: "human-tech-week-phone",
    src: "/pitch/library/human-tech-week-phone.jpg",
    alt: "Phone screen with a lime Song Garden kicker above the Human+Tech Week logo, showing a person recording a selfie video singing",
    source: "story",
  },
  {
    id: "composing-the-anthem",
    src: "/pitch/library/composing-the-anthem.jpg",
    alt: "Composing the Anthem in the Crowdsource Choir studio from Song Garden community voices",
    source: "story",
  },
  {
    id: "anthem-undeniable-moment",
    src: "/pitch/library/anthem-undeniable-moment.jpg",
    alt: "The undeniable Anthem Experience moment with an audience singing together under a glowing soundwave halo",
    source: "story",
  },
  {
    id: "let-it-live-on",
    src: "/pitch/library/let-it-live-on.jpg",
    alt: "Someone listening to the anthem on headphones, the Song Garden player still glowing after the show",
    source: "story",
  },
  {
    id: "htw-audience-lighting",
    src: "/pitch/library/htw-audience-lighting.jpg",
    alt: "A conference audience wearing LED lanyards that glow lime, magenta, and cyan in one synchronized wave",
    source: "story",
  },
  {
    id: "htw-immersive-acoustics",
    src: "/pitch/library/htw-immersive-acoustics.jpg",
    alt: "Four singers inside expanding rings of magenta and cyan light, with speakers on both sides",
    source: "story",
  },
  {
    id: "htw-live-recording",
    src: "/pitch/library/htw-live-recording.jpg",
    alt: "Cameras, stage microphones, and a multitrack recorder capturing a choir premiere in front of the faces mural",
    source: "story",
  },
  {
    id: "htw-next-day-release",
    src: "/pitch/library/htw-next-day-release.jpg",
    alt: "Two people watching the produced Anthem music video on a laptop the day after the premiere",
    source: "story",
  },
  {
    id: "htw-streaming-release",
    src: "/pitch/library/htw-streaming-release.jpg",
    alt: "A laptop and a phone showing the Crowdsource Choir Anthem ready to stream",
    source: "story",
  },
  {
    id: "fan-chant-arena",
    src: "/fan-chant/arena.jpg",
    alt: "A packed arena under purple light, hands up, the screen still dark",
    source: "fan-chant",
  },
  {
    id: "fan-chant-phone",
    src: "/fan-chant/phone.jpg",
    alt: "A fan in the stands records a video on their phone, purple light on their face",
    source: "fan-chant",
  },
  {
    id: "fan-chant-stands",
    src: "/fan-chant/stands.jpg",
    alt: "The bowl of the arena under purple light, hands beginning to rise",
    source: "fan-chant",
  },
  {
    id: "fan-chant-roar",
    src: "/fan-chant/roar.jpg",
    alt: "A section of fans with their fists up under the dark arena screen",
    source: "fan-chant",
  },
  {
    id: "fan-chant-crowd",
    src: "/fan-chant/crowd.jpg",
    alt: "A crowd with their hands up, facing the dark arena screen",
    source: "fan-chant",
  },
  {
    id: "fan-chant-screen",
    src: "/fan-chant/screen.jpg",
    alt: "The arena screen glows above a packed house, hands in the air",
    source: "fan-chant",
  },
  {
    id: "fenway-night-hero",
    src: "/pitch/fenway/night-hero.jpg",
    alt: "Night game at a brick baseball park with a tall green left-field wall and full stands",
    source: "fan-chant",
  },
  {
    id: "fenway-crowd-chant",
    src: "/pitch/fenway/crowd-chant.jpg",
    alt: "Baseball fans in navy and red singing and clapping together in the stands at night",
    source: "fan-chant",
  },
  {
    id: "fenway-diamond-dusk",
    src: "/pitch/fenway/diamond-dusk.jpg",
    alt: "Classic baseball diamond at dusk beside a tall green left-field wall and brick arches",
    source: "fan-chant",
  },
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
  {
    id: "human-tech-grand-opening",
    src: "/pitch/library/human-tech-grand-opening.jpg",
    alt: "People singing together under a spotlight in a glass hall above a city at night",
    source: "site",
  },
] as const;

export function libraryPhoto(id: string): LibraryPhoto {
  const photo = PHOTO_LIBRARY.find((item) => item.id === id);
  if (!photo) throw new Error(`Unknown library photo: ${id}`);
  return photo;
}
