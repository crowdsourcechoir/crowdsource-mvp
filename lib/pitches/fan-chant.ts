import type { PitchSlide } from "@/app/sobeca-song-garden/content";

/** Public name for the general Fan Chant deck. No franchise. */
export const FAN_CHANT_NAME = "Fan Chant";

export const FAN_CHANT_PROMPT =
  "Walk a team through Fan Chant. Their fans create the chant. Their crowd brings it to life. A season-long partnership, the Chant Garden, the game-day moment, and why it works.";

const wash = 0.42;

export const fanChantGameDaySlide: PitchSlide = {
  id: "game-day",
  image: "/fan-chant/stands.jpg",
  imageAlt: "The bowl of the arena under purple light, hands beginning to rise.",
  wash: 0.52,
  blocks: [
    { type: "kicker", text: "Game day" },
    { type: "heading", text: "The Undeniable Moment" },
    {
      type: "heading2",
      text: "Fenway celebrates the fan",
      image: "/pitch/library/fan-chant-celebrates-the-fan.jpg",
      imageAlt:
        "Purple-lit arena Jumbotron spotlighting the fan creator alongside their original smartphone chant video",
    },
    {
      type: "paragraph",
      text: "Invite the fan who wrote the chant to the game. Their original phone video plays on the jumbotron, and the crowd gets to cheer for the person behind it.",
    },
    {
      type: "heading2",
      text: "The fan leads the chant",
      image: "/pitch/library/fan-chant-fan-leads-chant.jpg",
      imageAlt:
        "The fan creator standing at center court in a purple-lit arena with a microphone hyping the roaring crowd",
    },
    {
      type: "paragraph",
      text: "The beat kicks in, the lyrics go up, and the fan directs the whole arena in singing it.",
    },
    {
      type: "heading2",
      text: "The ballpark goes nuts",
      image: "/pitch/library/fan-chant-crowd-goes-nuts.jpg",
      imageAlt:
        "Packed purple-lit arena going wild with hands raised as the Jumbotron decibel meter maxes out at 118 dB",
    },
    {
      type: "paragraph",
      text: "The crowd-volume meter maxes out.",
    },
    {
      type: "line",
      text: "It's a moment of collective effervescence.",
    },
  ],
};

/** The postcard lines, told as a deck. One idea on each slide. */
export const fanChantSlides: PitchSlide[] = [
  {
    id: "title",
    image: "/fan-chant/arena.jpg",
    imageAlt: "A packed arena under purple light, hands up, the screen still dark.",
    wash,
    blocks: [
      { type: "kicker", text: "Crowdsource Choir" },
      { type: "title", text: "Fan Chant" },
      { type: "line", text: "The fan-sourced soundtrack of your team." },
    ],
  },
  {
    id: "create",
    image: "/fan-chant/phone.jpg",
    imageAlt: "A fan in the stands records a video on their phone, purple light on their face.",
    wash,
    reveal: "steps",
    blocks: [{ type: "heading", text: "Your fans create it." }],
  },
  fanChantGameDaySlide,
  {
    id: "partnership",
    image: "/fan-chant/stands.jpg",
    imageAlt: "The bowl of the arena under purple light, hands beginning to rise.",
    wash,
    reveal: "steps",
    blocks: [
      { type: "heading", text: "A season-long creative partnership." },
      {
        type: "paragraph",
        text: "Fans’ ideas become original chants the whole stadium sings.",
      },
    ],
  },
  {
    id: "crowd",
    image: "/fan-chant/roar.jpg",
    imageAlt: "A section of fans with their fists up under the dark arena screen.",
    wash,
    reveal: "steps",
    blocks: [
      { type: "heading", text: "Your crowd brings it to life." },
      { type: "line", text: "The whole stadium sings it back." },
    ],
  },
  {
    id: "fans-create",
    image: "/fan-chant/crowd.jpg",
    imageAlt: "A crowd with their hands up, facing the dark arena screen.",
    wash,
    reveal: "steps",
    blocks: [
      { type: "kicker", text: "How it works" },
      { type: "heading", text: "Fans create." },
      {
        type: "paragraph",
        text: "Fans submit chant ideas in the online Chant Garden and like their favorites.",
      },
    ],
  },
  {
    id: "we-produce",
    image: "/fan-chant/screen.jpg",
    imageAlt: "The arena screen glows above a packed house, hands in the air.",
    wash: 0.62,
    reveal: "steps",
    blocks: [
      { type: "heading", text: "We produce." },
      {
        type: "paragraph",
        text: "We turn top submissions into game-ready chants the crowd picks up quickly.",
      },
    ],
  },
  {
    id: "moment",
    image: "/fan-chant/stands.jpg",
    imageAlt: "The bowl of the arena, purple light, the screen waiting, hands raised.",
    wash,
    reveal: "steps",
    blocks: [
      { type: "kicker", text: "Game day" },
      { type: "heading", text: "The undeniable game-day moment." },
      { type: "line", text: "Celebrate the fan. Recognize the creator of the chant." },
      { type: "line", text: "Lead the chant. The beat drops. The lyrics go up. The crowd belts out." },
      { type: "line", text: "The crowd goes nuts. Thousands chant. The decibel meter maxes out." },
    ],
  },
  {
    id: "why",
    image: "/fan-chant/roar.jpg",
    imageAlt: "Fans roaring together under purple light.",
    wash,
    reveal: "steps",
    blocks: [
      { type: "heading", text: "Why it works." },
      { type: "line", text: "A new game-day ritual." },
      { type: "line", text: "Stronger fan culture." },
      { type: "line", text: "A meaningful moment for sponsors." },
    ],
  },
  {
    id: "close",
    image: "/fan-chant/arena.jpg",
    imageAlt: "A packed arena under purple light, hands up, the screen still dark.",
    wash,
    reveal: "steps",
    blocks: [
      { type: "heading", text: "Let’s make some noise." },
      { type: "line", text: "The chant garden is ready." },
    ],
  },
];
