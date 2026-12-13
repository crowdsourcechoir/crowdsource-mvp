import type { PitchSlide } from "@/app/sobeca-song-garden/content";
import { libraryPhoto } from "@/lib/pitches/photo-library";

/** Internal name for the 2026 year in review and 2027 look ahead. */
export const YEAR_IN_REVIEW_NAME = "2026 Year in Review + 2027";

export const YEAR_IN_REVIEW_PROMPT =
  "2026 year in review and 2027 vision, told as an octopus escaping the aquarium and returning to the ocean. Walk from what 2026 revealed, through what we left behind, proved, built, and discovered, to the 2027 priorities and the way we decide.";

const home = "/pitch/year-in-review";

const photo = {
  anthem: libraryPhoto("anthem"),
  blooms: libraryPhoto("circle"),
  ecosystem: libraryPhoto("leaders"),
  subculture: libraryPhoto("wide-crowd"),
  philosophy: libraryPhoto("pointing"),
} as const;

const art = {
  aquarium: { src: `${home}/aquarium.jpg`, alt: "An octopus pressed against the glass of a dark aquarium, lit green from above" },
  escape: { src: `${home}/escape.jpg`, alt: "An octopus arm squeezing through a thin gap at the top of a tank, light spilling through" },
  roots: { src: `${home}/roots-blooms.jpg`, alt: "Glowing roots running along a dark seabed, with luminous blooms rising from them" },
  ocean: { src: `${home}/ocean.jpg`, alt: "A small octopus drifting in open, dark water as light falls from the surface" },
} as const;

const wash = 0.5;
const artWash = 0.18;
const textOverArtWash = 0.3;

/** The year in review, told as an escape and a return. */
export const yearInReviewSlides: PitchSlide[] = [
  {
    id: "title",
    image: art.aquarium.src,
    imageAlt: art.aquarium.alt,
    wash: artWash,
    blocks: [
      { type: "kicker", text: "Crowdsource Choir · 2026 Year in Review · 2027" },
      { type: "title", text: "Escape the Aquarium. Return to the Ocean." },
      { type: "line", text: "Breakthrough by Coherence. Break Free by Flow." },
    ],
  },
  {
    id: "octopus",
    image: art.escape.src,
    imageAlt: art.escape.alt,
    wash: textOverArtWash,
    reveal: "steps",
    blocks: [
      { type: "kicker", text: "2026 — Escape the Aquarium" },
      { type: "heading", text: "Breakthrough by Coherence." },
      {
        type: "paragraph",
        text: "2026 was a year of reconstruction, discovery, discernment, and breakthrough. The central realization was that Crowdsource Choir’s future wasn’t dependent on working harder within the same constraints. It depended on recognizing its own capabilities, bringing them into coherence, and discovering new possibilities.",
      },
      {
        type: "paragraph",
        text: "The octopus became a fitting metaphor. Inside an aquarium, an octopus appears confined. Yet it possesses extraordinary intelligence, adaptability, curiosity, and problem-solving abilities. It can squeeze through impossibly small openings, manipulate objects, solve puzzles, and discover escape routes that aren’t immediately visible.",
      },
      {
        type: "paragraph",
        text: "The aquarium doesn’t define the octopus’s capabilities. It simply limits their expression.",
      },
      {
        type: "paragraph",
        text: "For Crowdsource Choir, 2026 was about discovering those capabilities, building the internal systems to support them, and recognizing which environments were no longer conducive to growth. By November, the escape routes were becoming visible.",
      },
      { type: "line", text: "The escape begins when the octopus discovers what it can do." },
    ],
  },
  {
    id: "leave-behind",
    image: art.aquarium.src,
    imageAlt: art.aquarium.alt,
    wash: textOverArtWash,
    reveal: "steps",
    blocks: [
      { type: "kicker", text: "1 · Learning what to leave behind" },
      { type: "heading", text: "One of the year’s most important accomplishments wasn’t something created." },
      {
        type: "paragraph",
        text: "It was the willingness to release relationships, venues, and business models that weren’t producing sufficient value. For years, public shows depended heavily on venue partnerships. By 2026 the economics had stopped working.",
      },
      {
        type: "table",
        headers: ["Partnership", "What happened", "What it revealed"],
        rows: [
          ["Town Hall", "Changed terms; relationship wasn’t renewed", "A familiar venue isn’t necessarily a sustainable partner"],
          ["Spokane", "Offered improved terms, but returns remained too small", "Better economics aren’t always good enough economics"],
          [
            "Columbia City Theater",
            "No shows after five in 2024; limited support and increasing terms",
            "A successful creative history doesn’t guarantee a viable future",
          ],
          [
            "Populus / Infinite Spaces",
            "Song Garden canceled amid production breakdowns and complications involving Infinite Spaces; relationships ended",
            "Execution and accountability are essential to partnership",
          ],
          [
            "SoBECA",
            "Song Garden didn’t materialize when a partner became concerned about costs",
            "Shared enthusiasm must be supported by financial commitment",
          ],
        ],
      },
      { type: "paragraph", text: "These weren’t simply disappointments. They were information." },
      {
        type: "paragraph",
        text: "Creative possibility alone couldn’t justify an opportunity. Neither could history, goodwill, or the desire to keep something going. An opportunity is only valuable when the conditions support its success.",
      },
      { type: "heading2", text: "The Three Conditions for a Bloom" },
      {
        type: "table",
        headers: ["Condition", "The question"],
        rows: [
          ["Creative Potential", "Is there something meaningful and distinctive to create?"],
          ["Financial Viability", "Can the economics support the work?"],
          ["Quality of Partnership", "Are the right people committed to mutual success?"],
        ],
      },
      {
        type: "line",
        text: "Coherence, made practical: recognizing when the necessary elements belong together, and when they don’t.",
      },
    ],
  },
  {
    id: "value",
    image: photo.anthem.src,
    imageAlt: photo.anthem.alt,
    wash,
    reveal: "steps",
    blocks: [
      { type: "kicker", text: "2 · Proving commercial value" },
      { type: "heading", text: "While old relationships ended, a new commercial model emerged." },
      {
        type: "table",
        headers: ["Milestone", "Target", "Measured by"],
        rows: [
          ["First milestone", "$7.5K", "Booked engagements"],
          ["Next milestone", "$15K", "Booked engagements"],
          ["Next horizon", "$25K", "Proposals in play"],
        ],
      },
      {
        type: "paragraph",
        text: "Crowdsource Choir began moving beyond the economics of public performances and toward premium commissioned experiences. The development of Anthem was central. Rather than selling 30 minutes of entertainment, Anthem offered an integrated creative journey.",
      },
      {
        type: "table",
        headers: ["Step", "What happens"],
        rows: [
          ["1 · Source", "Invite contributions through Song Garden"],
          ["2 · Create", "Compose the anthem"],
          ["3 · Live", "A facilitated world premiere"],
          ["4 · Extend", "A lasting artifact: recordings, videos, and more"],
        ],
      },
      {
        type: "paragraph",
        text: "The commercial breakthrough wasn’t simply charging more. It was recognizing and communicating the full value of the creative process.",
      },
      {
        type: "line",
        text: "No longer just producing entertainment. Designing collective experiences that advance an organization’s purpose.",
      },
    ],
  },
  {
    id: "roots",
    image: art.roots.src,
    imageAlt: art.roots.alt,
    wash: textOverArtWash,
    reveal: "steps",
    blocks: [
      { type: "kicker", text: "3 · Building the roots" },
      { type: "heading", text: "A major breakthrough happened behind the scenes." },
      {
        type: "paragraph",
        text: "ACL reconstruction temporarily limited physical activity, but it also created space to develop the systems that had been difficult to prioritize while continually producing shows.",
      },
      {
        type: "paragraph",
        text: "OCTO emerged as an integrated operating system for Crowdsource Choir. It connected sales, marketing, composition, creative development, Song Gardens, Blooms, and operational knowledge.",
      },
      {
        type: "paragraph",
        text: "Song Garden evolved into a foundational participatory methodology. Instead of participation happening only when an audience entered the room, people could begin contributing stories, language, ideas, and creative energy beforehand. The creative process became more repeatable, transferable, and scalable.",
      },
      {
        type: "paragraph",
        text: "The body followed the same arc. Patient rehabilitation, a more consistent gym practice, and more than 10 pounds of weight loss. Reconstruction wasn’t separate from the year’s story. It was part of it.",
      },
      {
        type: "line",
        text: "Crowdsource Choir wasn’t a collection of unrelated performances. It was one creative intelligence capable of many expressions. That was coherence becoming tangible.",
      },
    ],
  },
  {
    id: "blooms",
    image: photo.blooms.src,
    imageAlt: photo.blooms.alt,
    wash,
    reveal: "steps",
    blocks: [
      { type: "kicker", text: "4 · Discovering the Blooms" },
      { type: "heading", text: "As the roots strengthened, new creative possibilities became visible." },
      {
        type: "table",
        headers: ["Bloom", "What it is"],
        rows: [
          [
            "Fan Chant",
            "Original chants and participatory fan experiences that amplify the culture of sports teams. Ballard FC emerged as a potential inaugural client.",
          ],
          [
            "Rave Choir",
            "An all-ages, multigenerational dance party where the crowd sings harmonies over massive beats. A potential recurring series supported by sponsorship.",
          ],
          ["A Thriller Night", "A themed public experience combining music, theatricality, and audience participation."],
          [
            "Song Garden Blooms",
            "Intimate 21+ gatherings, seasonal celebrations, solstice experiences, and creative journeys tailored to specific communities or places.",
          ],
        ],
      },
      {
        type: "paragraph",
        text: "The potential partnership with Inside Story opened another possibility: custom creative journeys in the UK that integrate travel, place, and collaborative music-making.",
      },
      {
        type: "paragraph",
        text: "These weren’t new businesses requiring entirely new infrastructure. They were different Blooms emerging from the same roots. Some might be one-night experiences. Others could become annual traditions, touring formats, commissioned experiences, or recurring public series.",
      },
      {
        type: "line",
        text: "The creative identity can remain coherent while its expressions become increasingly diverse.",
      },
    ],
  },
  {
    id: "ecosystem",
    image: photo.ecosystem.src,
    imageAlt: photo.ecosystem.alt,
    wash,
    reveal: "steps",
    blocks: [
      { type: "kicker", text: "5 · Rethinking the ecosystem" },
      { type: "heading", text: "Stop starting with a venue. Start with the value." },
      {
        type: "table",
        headers: ["The old model", "The emerging model"],
        rows: [
          [
            "Find a venue, then try to make a show financially viable.",
            "Understand the value Crowdsource Choir creates, then identify the partners who benefit from it.",
          ],
        ],
      },
      {
        type: "paragraph",
        text: "A potential relationship with Landmark shows the shift. A Crowdsource Choir event could bring multigenerational audiences into the venue, generate food and beverage revenue, create goodwill, provide promotional content, and introduce new customers to its private-event business. The venue, in turn, could contribute space, operational support, and marketing.",
      },
      {
        type: "paragraph",
        text: "Sponsorship could make Rave Choir and other public experiences possible without depending entirely on ticket sales to fund production. Meyer Sound, event producers, travel companies, and sports organizations reinforce the same principle.",
      },
      {
        type: "line",
        text: "The right partnership is an exchange of complementary value, not simply a transaction for space or services. Another escape route.",
      },
    ],
  },
  {
    id: "architecture",
    image: art.roots.src,
    imageAlt: art.roots.alt,
    wash: textOverArtWash,
    reveal: "steps",
    blocks: [
      { type: "kicker", text: "The emerging architecture" },
      { type: "heading", text: "Roots. Blooms. Ecosystem." },
      {
        type: "table",
        headers: ["Layer", "What it holds"],
        rows: [
          [
            "Roots — what remains constant",
            "The coherent creative intelligence: philosophy, music, participation, Song Garden, OCTO, relationships. People are not merely spectators. We are the instruments. We are the show.",
          ],
          [
            "Blooms — what takes shape",
            "Anthem, Fan Chant, Rave Choir, Song Garden, themed events, creative journeys. Format, audience, location, and commercial model can change without losing the Crowdsource Choir identity.",
          ],
          [
            "Ecosystem — where the work flourishes",
            "The audiences, organizations, cultures, partners, and environments in which Blooms can emerge. The task is to cultivate the conditions that support creative and commercial flourishing.",
          ],
        ],
      },
      {
        type: "line",
        text: "Not every idea needs to Bloom. Not every partnership deserves pursuit. The three conditions provide the discipline to decide.",
      },
    ],
  },
  {
    id: "subculture",
    image: photo.subculture.src,
    imageAlt: photo.subculture.alt,
    wash,
    reveal: "steps",
    blocks: [
      { type: "kicker", text: "The cultural breakthrough" },
      { type: "heading", text: "Beyond subculture." },
      {
        type: "paragraph",
        text: "Perhaps the most expansive realization of 2026: Crowdsource Choir doesn’t need to define itself within a niche cultural identity.",
      },
      {
        type: "paragraph",
        text: "The aquarium can represent a subculture: a familiar world of particular venues, aesthetics, communities, and expectations. That world may be meaningful, but it need not define the boundaries of Crowdsource Choir.",
      },
      { type: "line", text: "The ocean is much larger." },
      {
        type: "paragraph",
        text: "The fundamental proposition, people creating music together, is not inherently niche. It belongs wherever people gather around shared energy, identity, celebration, or purpose: a soccer stadium, a conference, a dance floor, a school, a festival, a corporate gathering, a creative journey.",
      },
      {
        type: "paragraph",
        text: "Each environment has its own cultural language. The opportunity is to participate authentically in those cultures rather than requiring people to enter a separate Crowdsource Choir subculture. The roots remain the same. The Blooms become culturally relevant to where they emerge.",
      },
      { type: "line", text: "Expand the reach without diluting the identity." },
    ],
  },
  {
    id: "ocean",
    image: art.ocean.src,
    imageAlt: art.ocean.alt,
    wash: textOverArtWash,
    reveal: "steps",
    blocks: [
      { type: "kicker", text: "2027 — Return to the Ocean" },
      { type: "heading", text: "Break Free by Flow." },
      {
        type: "paragraph",
        text: "2026 was about discovering capabilities and finding escape routes. 2027 is about moving into the much larger world those routes reveal. In the ocean, the octopus’s intelligence, curiosity, adaptability, and sensitivity to its environment become essential. It doesn’t need to control the ocean. It needs to know its capabilities, read its environment, recognize opportunities, and move.",
      },
      {
        type: "paragraph",
        text: "For Crowdsource Choir, that means shifting from maintaining individual shows to cultivating a portfolio of viable Blooms within a wider cultural and commercial ecosystem.",
      },
      { type: "heading2", text: "The strategic priorities" },
      {
        type: "table",
        headers: ["Priority", "What it means"],
        rows: [
          [
            "Scale Anthem as the commercial engine",
            "Convert premium proposals into bookings, develop agency and producer relationships, and establish a sustainable pipeline of $15,000–$25,000+ engagements.",
          ],
          [
            "Pilot Fan Chant",
            "Secure a sports partner, potentially Ballard FC, and demonstrate how participatory music can build fan identity and game-day culture.",
          ],
          [
            "Launch Rave Choir",
            "Build a sponsor-supported pilot with strong production, venue, and promotional partners. Validate the experience before committing to a recurring series.",
          ],
          [
            "Cultivate the ecosystem",
            "Develop relationships with Landmark, Inside Story, Meyer Sound, sports organizations, sponsors, event companies, and other partners where mutual value is clear.",
          ],
          [
            "Activate OCTO",
            "Turn the operating system into a practical engine for consistent outreach, creative development, production, and revenue growth.",
          ],
          [
            "Cultivate new Blooms selectively",
            "Explore custom trips, seasonal celebrations, intimate Song Gardens, and other expressions where the three conditions are met.",
          ],
          [
            "Continue physical flourishing",
            "Build strength, mobility, and health as the personal foundation for a more expansive creative life.",
          ],
        ],
      },
    ],
  },
  {
    id: "philosophy",
    image: photo.philosophy.src,
    imageAlt: photo.philosophy.alt,
    wash,
    reveal: "steps",
    blocks: [
      { type: "kicker", text: "The operating philosophy" },
      { type: "heading", text: "The most important change may be a different way of making decisions." },
      {
        type: "table",
        headers: ["Instead of…", "Choose…"],
        rows: [
          [
            "Asking, “How do I make this opportunity work?”",
            "Asking, “Are the conditions present for this opportunity to flourish?”",
          ],
          [
            "Pursuing every promising idea",
            "The Blooms with the strongest combination of creative potential, financial viability, and quality of partnership",
          ],
          [
            "Occupying a particular niche",
            "The cultural environments where Crowdsource Choir can contribute something distinctive",
          ],
          ["Building a bigger aquarium", "Moving freely through the ocean"],
        ],
      },
    ],
  },
  {
    id: "close",
    image: art.ocean.src,
    imageAlt: art.ocean.alt,
    wash: artWash,
    reveal: "steps",
    blocks: [
      { type: "kicker", text: "The whole story" },
      { type: "heading2", text: "2026 — Escape the Aquarium. Breakthrough by Coherence." },
      {
        type: "paragraph",
        text: "Discover the capabilities. Release the constraints. Build the roots. Find the escape routes.",
      },
      { type: "heading2", text: "2027 — Return to the Ocean. Break Free by Flow." },
      {
        type: "paragraph",
        text: "Explore the ecosystem. Read the conditions. Cultivate the Blooms. Flourish.",
      },
      {
        type: "paragraph",
        text: "The aquarium was never the extent of the world. It was simply the environment in which Crowdsource Choir had been operating. 2026 revealed the capabilities, systems, relationships, and creative intelligence necessary to move beyond it.",
      },
      {
        type: "paragraph",
        text: "Coherence is the core. Flow is the movement. Flourishing is the outcome. The ultimate ambition isn’t merely a bigger business. It’s a creative enterprise capable of moving naturally through the wider culture, bringing people together in extraordinary moments of collective expression, while generating the financial, relational, and personal vitality to sustain that work.",
      },
      { type: "line", text: "The roots are growing. The escape routes are visible. The ocean is waiting." },
    ],
  },
];
