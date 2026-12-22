/**
 * OCTO Settings catalog — single source of truth for the Settings hub.
 *
 * Agents: do NOT invent parallel config UIs on Sales / Gardens / etc.
 * Master app controls belong under `/admin/settings/<id>` and must be
 * registered here. See `.cursor/rules/admin-settings-design-system.mdc`
 * and `docs/octo-settings-contract.md`.
 */

export type SettingsCardStatus =
  | "live"
  | "coming_next"
  | "legacy_deeplink"
  | "policy";

export const SETTINGS_ICON_NAMES = ["profile", "access", "hunter", "gmail", "digest", "autosend", "sales-offers", "marketing", "gardens", "blooms", "live", "composer", "roots", "resonance", "analytics", "garden-lab", "field-test", "fan-chant", "pitches", "design-system", "email-design", "admin-chrome", "danger"] as const;

export type SettingsIconName = (typeof SETTINGS_ICON_NAMES)[number];

export type SettingsCard = {
  /** Stable id — also used as `/admin/settings/<id>` when implemented */
  id: string;
  /** Lime mark on the hub card. Pick one that tells this workspace apart at a glance. */
  icon: SettingsIconName;
  domain: string;
  title: string;
  description: string;
  /** Hub link target */
  href: string;
  /** Short hub CTA label (arrow appended in UI) */
  statusLabel: string;
  status: SettingsCardStatus;
  /**
   * Master controls this card owns. New implementations must cover these
   * (or update this list deliberately) — do not invent a second home.
   */
  controls: string[];
};

export type SettingsGroup = {
  id: string;
  heading: string;
  blurb: string;
  cards: SettingsCard[];
};

export const SETTINGS_GROUPS: SettingsGroup[] = [
  {
    id: "account",
    heading: "Account",
    blurb: "Who you are in the system and how you sign in.",
    cards: [
      {
        id: "profile",
        icon: "profile",
        domain: "Identity",
        title: "Profile",
        description: "Name, email, outreach identity",
        href: "/admin/settings",
        statusLabel: "Coming next",
        status: "coming_next",
        controls: [
          "Display name (outreach sender / facilitator label)",
          "Contact email",
          "Booking / book URL override",
        ],
      },
      {
        id: "access",
        icon: "access",
        domain: "Security",
        title: "People & access",
        description: "Invites, grants, password reset",
        href: "/admin/settings/access",
        statusLabel: "Manage",
        status: "live",
        controls: [
          "Invite a person by email",
          "Grants: Composer on a Bloom, Bloom steward, Garden steward, Sales",
          "Change grants on an existing person (their session ends)",
          "Resend invite or password reset",
          "Disable a person",
        ],
      },
    ],
  },
  {
    id: "integrations",
    heading: "Integrations",
    blurb: "External services that power enrichment, outreach, and generation across OCTO.",
    cards: [
      {
        id: "hunter",
        icon: "hunter",
        domain: "Sales",
        title: "Hunter enrichment",
        description: "Key, credits, find/verify",
        href: "/admin/settings/hunter",
        statusLabel: "Manage",
        status: "live",
        controls: [
          "Key present / ready status",
          "Credits: plan, used, remaining, renew/reset date",
          "Cost model readout + period usage",
          "Find / verify policy (caps)",
          "LinkedIn profile lookup cost (manual, from a contact card)",
          "Refresh credits; optional test find",
        ],
      },
      {
        id: "gmail",
        icon: "gmail",
        domain: "Sales",
        title: "Google connections",
        description: "Gmail, Calendar, Slides",
        href: "/admin/settings/gmail",
        statusLabel: "Manage",
        status: "live",
        controls: [
          "Connect / Disconnect Google account",
          "Connected account email + granted scopes (Gmail + Calendar + Slides)",
          "Pause / Resume Gmail sending",
          "Reply sync now + nudge policy",
          "Calendar sync window + Sync calendar now",
          "Slides reconnect + pitch template file id",
          "Link to Sales calendar view",
        ],
      },
      {
        id: "digest",
        icon: "digest",
        domain: "Sales",
        title: "Daily digest",
        description: "Net-new morning leads (no recycled backlog)",
        href: "/admin/settings/digest",
        statusLabel: "Manage",
        status: "live",
        controls: [
          "On / Off (stored override, gates cron + manual sends)",
          "Recipient override + from readout",
          "Min score + target lead count",
          "Category filter (orgs only; default conferences)",
          "Never-digested tracking (no recycled leads)",
          "Cron schedule readout",
          "Recent runs; Send now / Force send",
        ],
      },
      {
        id: "autosend",
        icon: "autosend",
        domain: "Sales",
        title: "$15k+ Gmail drafts (30-day)",
        description: "30-day rolling $15k+ lineup pre-loaded into Gmail Drafts. No school auctions, no auto-send.",
        href: "/admin/settings/autosend",
        statusLabel: "Manage",
        status: "live",
        controls: [
          "On / Off (24/7 rolling fill)",
          "Creates Gmail drafts only (no auto-send)",
          "30-business-day horizon ($15k+ only: 20 large / 2 sponsorship / 3 partnership)",
          "Switch Gmail account / export CSV for a new outreach address",
          "Don't send / delete immediately backfills with the next $15k+ lead",
          "Link to the live draft lineup with full email copy",
        ],
      },
      {
        id: "sales-offers",
        icon: "sales-offers",
        domain: "Sales",
        title: "Offers & engines",
        description: "Premium, Partnership, Owned + package $",
        href: "/admin/settings/sales-offers",
        statusLabel: "Manage",
        status: "live",
        controls: [
          "Business card scan readout (OpenAI vision; Interest default on queue)",
          "Revenue playbook: 55/20/15/10 effort mix + booking / operating / scorecard rules",
          "Revenue engines: Premium / Partnership / Owned (labels + defaults)",
          "Flagship offers: Anthem Experience, Crowdsource Partnership, Song Garden",
          "Suggested package amounts (placeholders on Won deal form)",
          "Run-rate targets readout ($15K survival / $30K baseline / $50K growth)",
        ],
      },
      {
        id: "marketing",
        icon: "marketing",
        domain: "Marketing",
        title: "Marketing",
        description: "Resend, sender, ingest secret",
        href: "/admin/settings/marketing",
        statusLabel: "Manage",
        status: "live",
        controls: [
          "Enable / pause marketing sends",
          "From name + verified from email + reply-to",
          "Company + physical address for footer",
          "Acquisition ingest secret (Squarespace / Facebook)",
          "Resend webhook endpoint readout",
          "Resend to people with no recorded open after 24, 48, or 72 hours",
        ],
      },
    ],
  },
  {
    id: "living-system",
    heading: "Living system defaults",
    blurb: "Shared defaults that keep Gardens, Blooms, Roots, Live, and Composer coherent.",
    cards: [
      {
        id: "gardens",
        icon: "gardens",
        domain: "Gardens",
        title: "World & brand defaults",
        description: "Status, zones, presentation",
        href: "/admin/gardens",
        statusLabel: "Open Gardens",
        status: "legacy_deeplink",
        controls: [
          "Default status / kind for new gardens",
          "Default brand kit (primary, accent, title, animation)",
          "Default mutation / growth landmarks",
        ],
      },
      {
        id: "blooms",
        icon: "blooms",
        domain: "Blooms",
        title: "Journey & consent",
        description: "Consent, name step, channels",
        href: "/admin/events",
        statusLabel: "Open Blooms",
        status: "legacy_deeplink",
        controls: [
          "Consent on + master consent copy",
          "Collect-name on + name prompt",
          "Opening headline / CTA / final message defaults",
          "Record caps (sound / video seconds)",
        ],
      },
      {
        id: "live",
        icon: "live",
        domain: "Live",
        title: "Runtime defaults",
        description: "Modes, signals, facilitation",
        href: "/admin/live",
        statusLabel: "Open Live",
        status: "legacy_deeplink",
        controls: [
          "Default launch mode (game / fishbowl / signal)",
          "Default signal block / layer template",
        ],
      },
      {
        id: "composer",
        icon: "composer",
        domain: "Composer",
        title: "Formation preferences",
        description: "Briefs, pads, entry points",
        href: "/admin/composer",
        statusLabel: "Open Composer",
        status: "legacy_deeplink",
        controls: [
          "Default entry (library vs blank)",
          "Preferred garden / bloom",
          "Brief defaults (sections / tone) when productized",
        ],
      },
    ],
  },
  {
    id: "root-system",
    heading: "Root system",
    blurb:
      "The participation methodology behind Blooms — moved out of the main nav so it lives with the system controls.",
    cards: [
      {
        id: "roots",
        icon: "roots",
        domain: "Roots",
        title: "Participation loop",
        description: "Invitation → response loop",
        href: "/admin/roots",
        statusLabel: "Open Roots",
        status: "legacy_deeplink",
        controls: [
          "Loop principles reference",
          "Roots-facing tools (conductor, brief, resonance, live)",
          "Presence / recognition thresholds (code-backed only)",
        ],
      },
      {
        id: "resonance",
        icon: "resonance",
        domain: "Roots",
        title: "Resonance signal",
        description: "Real-time listening prototype",
        href: "/admin/resonance",
        statusLabel: "Open resonance",
        status: "legacy_deeplink",
        controls: ["Signal prototype entry point"],
      },
    ],
  },
  {
    id: "workspace",
    heading: "Workspace",
    blurb: "Operator-facing preferences for this Crowdsource workspace.",
    cards: [
      {
        id: "analytics",
        icon: "analytics",
        domain: "Audience",
        title: "Analytics",
        description: "Visitors, places, time on page",
        href: "/admin/settings/analytics",
        statusLabel: "View",
        status: "live",
        controls: [
          "Visitors, sessions, page views, and time on page",
          "Countries and cities",
          "Segments for SoBECA, Song Garden, Bloom, Garden, and Live",
          "Pages, referring sites, and devices",
          "Optional Google Analytics measurement id",
        ],
      },
      {
        id: "garden-lab",
        icon: "garden-lab",
        domain: "Song Garden",
        title: "Garden lab",
        description: "Harbor field, grammar, a four-pad room, voice, pictures, and words",
        href: "/admin/settings/garden-lab",
        statusLabel: "Open",
        status: "live",
        controls: [
          "Seen: a still or a clip into the six-number genome",
          "Voice: a take into the same genome",
          "Words: three confidences, ignored under 0.5",
          "Field: Harbor voices, lines, and hits as bodies in the point field",
          "Field: return a body, and the leak clock",
          "Sound from the fold",
          "Play: four pads, starters loaded, pin or the room",
          "World A beside World B",
        ],
      },
      {
        id: "field-test",
        icon: "field-test",
        domain: "Song Garden",
        title: "Field test",
        description: "Harbor Test, already planted",
        href: "/admin/settings/field-test",
        statusLabel: "Open",
        status: "live",
        controls: [
          "Harbor Test with eight contributions already in the field",
          "Add a voice, a line, or a hit",
          "Live moment rests the field",
          "Does not write a Garden or a Bloom",
        ],
      },
      {
        id: "fan-chant",
        icon: "fan-chant",
        domain: "Song Garden",
        title: "Fan Chant",
        description: "Chant gardens, each with a public link, a password, and review",
        href: "/admin/fan-chant",
        statusLabel: "Open",
        status: "legacy_deeplink",
        controls: [
          "A list of chant gardens",
          "Public link that opens that garden",
          "QR code with the white Fan Chant mark",
          "Prompt on the card, and the smaller permissions checkbox",
          "Review page with For Review and Approved",
          "Name, email, and permission over the video before it plays",
        ],
      },
      {
        id: "pitches",
        icon: "pitches",
        domain: "Content",
        title: "Pitches",
        description: "Decks, proposals, show slides, and notes for each client",
        href: "/admin/settings/pitches",
        statusLabel: "Open",
        status: "live",
        controls: [
          "Find pitches, including SoBECA Song Garden and Initial Meeting Deck",
          "Search pitches from the header",
          "Filter pitches with the Work and Category menus",
          "See whether a pitch is live or password protected, copy its URL, and open it",
          "See when a pitch is password protected",
          "File work, category, and the address inside the pitch",
          "Show the most recently saved pitch first",
          "Duplicate a pitch from its editor",
          "Create a pitch from a prompt",
          "Edit one slide at a time by default with a persistent slide outline, or toggle Edit all for full-deck copy review",
          "Live scrolling page in the editor and on the public deck, with real typography, co-branded logos, and photo grades. Extra copy extends the page so it scrolls instead of cropping",
          "Playback settings with Show all vs Step by step timing and a Prev / Next click scrubber (Opening state through Step X of Y and Closing reveal)",
          "Live autosave status (Saving… / All changes saved / Retry) with Cmd/Ctrl+S manual flush",
          "Share & access popover grouping Live status, an editable public address such as /2026-wrapped, Copy link, and password protection",
          "Pitch settings slide-over drawer housing internal name, work, category, sales organization, co-brand logos, and creative brief",
          "Contextual menus for Duplicate, Reset to starting deck, and Delete slide with consequence prompts and one-click Undo recovery",
          "Add, duplicate, reorder, and delete slides. Duplicate slide and Delete slide sit on the slide header, beside Add in the outline, and in the pitch menu. Double-click a slide name to rename it",
          "Add a block from one menu (Title, Kicker, Heading, Heading 2, Heading 3, Line, Paragraph, List, Table, Photo), including a + between blocks and / in an empty block",
          "Edit copy on the live slide. A block fills its column until you narrow it. Drag slides in the outline and blocks on the stage, with an insertion line and undo (Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z), including after Reset",
          "Set a block to full width, half, or two thirds without moving the next block. Drag either side of a block to resize it. Put two blocks on one row with Share with next, or by dragging a block onto the left or right edge of another. Own row separates them and keeps a custom width",
          "Choose a lime mark on a Heading 2: rocket, loop, calendar, star, link, eye, mic, or arrow. Launch, ritual, special dates, celebrate the season, and the Human+Tech Week value points pick those marks on their own",
          "Indent every paragraph under a Heading 2 or Heading 3 until the next header, and toggle Indent per paragraph",
          "Edit words, photos, and copy color",
          "Master Logos category with Crowdsource Choir and Fan Chant brand marks (plus custom logo upload), placing a chosen product mark large in the upper-left and aligning Crowdsource Choir on the right beneath Play",
          "Open one searchable media library from Change media or a block’s Photo control, filtered by All, Stage & Events, Book, Site, and Videos",
          "Place a supporting photo in line (left or right) beside any bullet item, Heading 2 point, Heading 3 bullet, line, or paragraph, and resize it from 12% to 80% of the row",
          "Drag the bottom of a supporting video to change the frame height. Omitted videos stay 16:9",
          "Supporting videos show Unmute and Mute on the live slide. They start muted so the video can play",
          "Resize a standalone photo from 16% to 100% of the page by dragging its edge or the size slider",
          "Upload a looping background video for a slide, up to 200MB",
          "Keep on all slides saves that background photo or video onto every slide, and later background changes follow",
          "Use an uploaded video from the library, titled with its filename",
          "Add a salmon color overlay to a slide photo",
          "Set how transparent that overlay is",
          "Choose the overlay color",
          "Present a slide Show all immediately, or Step by step",
          "On the live deck, the slide size control shrinks photos and type together so a full screen can show more of the slide. The percent resets to 100%",
          "Place a Line anywhere, and keep a closing Line at the bottom",
          "Optional Closing reveal slot at the bottom of a slide for the final click before advancing",
          "Song Garden pitch keeps the public page sections",
          "Live page, with a password when one is set",
          "Connect a pitch to a sales organization",
          "Group a client's deck, proposal, show, and notes under one address",
          "Public pages live at /for, and the address can be renamed",
          "One password covers every page for that client",
          "A proposal can hold a Dropbox Sign link",
          "Notes stay private until they are marked live",
          "The same workspace opens from a sales organization or opportunity",
        ],
      },
      {
        id: "design-system",
        icon: "design-system",
        domain: "Appearance",
        title: "Design system",
        description: "Accent, rows, buttons, links",
        href: "/admin/settings/design-system",
        statusLabel: "Edit tokens",
        status: "live",
        controls: [
          "Accent, shell background, row divider",
          "Row padding, outline width, circle button size",
          "Live preview + reset defaults",
        ],
      },
      {
        id: "email-design",
        icon: "email-design",
        domain: "Marketing",
        title: "Email design",
        description: "App and Song Garden styling for mail",
        href: "/admin/settings/email-design",
        statusLabel: "Manage",
        status: "live",
        controls: [
          "Email and content width",
          "Heading, body, and UI fonts",
          "Canvas, surface, ink, muted, brand, and link colors",
          "Accent color for a white inbox, separate from the color on black",
          "Spacing scale",
          "Button padding, size, and radius",
          "Image widths for portrait, square, and landscape",
        ],
      },
      {
        id: "admin-chrome",
        icon: "admin-chrome",
        domain: "Appearance",
        title: "Admin chrome",
        description: "Sidebar and shell prefs",
        href: "/admin/settings/design-system",
        statusLabel: "Active",
        status: "live",
        controls: [
          "Sidebar collapsed by default on desktop (per browser)",
          "Mobile nav hidden behind menu button (off-canvas drawer)",
          "Reset chrome prefs",
          "Shell colors via Design system (do not fork)",
        ],
      },
      {
        id: "danger",
        icon: "danger",
        domain: "Safety",
        title: "Danger zone",
        description: "Confirm-gated destructive actions",
        href: "/admin/settings",
        statusLabel: "Policy",
        status: "policy",
        controls: [
          "Emergency pause Gmail sending",
          "Disconnect Gmail",
          "Wipe Bloom submissions (confirm-gated)",
          "Delete garden / Bloom (confirm-gated)",
          "Clear local design-system / chrome prefs",
        ],
      },
    ],
  },
];

export function getSettingsCard(id: string): SettingsCard | undefined {
  for (const group of SETTINGS_GROUPS) {
    const card = group.cards.find((c) => c.id === id);
    if (card) return card;
  }
  return undefined;
}
