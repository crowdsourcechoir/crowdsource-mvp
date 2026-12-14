import type { SettingsIconName } from "@/lib/settings/catalog";

const ICONS: Record<SettingsIconName, JSX.Element> = {
  profile: (
    <>
      <circle cx="12" cy="8.2" r="3.6" />
      <path d="M4.8 20c.6-3.7 3.4-5.8 7.2-5.8s6.6 2.1 7.2 5.8" />
    </>
  ),
  access: (
    <>
      <path d="M12 2.8 4.5 5.6v5.7c0 4.6 3.1 8.3 7.5 9.9 4.4-1.6 7.5-5.3 7.5-9.9V5.6L12 2.8z" />
      <path d="m8.8 12 2.4 2.4 4.2-4.6" />
    </>
  ),
  hunter: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3.6" />
      <path d="M12 1.8v3.4M12 18.8v3.4M1.8 12h3.4M18.8 12h3.4" />
    </>
  ),
  gmail: (
    <>
      <rect x="3" y="5.2" width="18" height="13.6" rx="2" />
      <path d="m3.6 6.6 8.4 6.6 8.4-6.6" />
    </>
  ),
  digest: (
    <>
      <path d="M5.5 3.8h10.8a1.7 1.7 0 0 1 1.7 1.7V18.5a1.7 1.7 0 0 0 1.7 1.7H7.2a1.7 1.7 0 0 1-1.7-1.7V3.8z" />
      <path d="M18 9h2.5v9.5a1.7 1.7 0 0 1-1.7 1.7M8.6 8h5.8M8.6 11.5h5.8M8.6 15h3.4" />
    </>
  ),
  autosend: (
    <>
      <path d="M21 3.4 10.4 13.6" />
      <path d="M21 3.4 14.4 20.6l-4-7-7-4L21 3.4z" />
    </>
  ),
  "sales-offers": (
    <>
      <path d="M3.5 12.3V4.8a1.3 1.3 0 0 1 1.3-1.3h7.5l8.2 8.2a1.8 1.8 0 0 1 0 2.5l-5.3 5.3a1.8 1.8 0 0 1-2.5 0l-9.2-7.2z" />
      <circle cx="8.2" cy="8.2" r="1.3" />
    </>
  ),
  marketing: (
    <>
      <path d="M3.5 10v4a1 1 0 0 0 1 1h2.8l8.2 4.6V4.4L7.3 9H4.5a1 1 0 0 0-1 1z" />
      <path d="M18.8 9.2a4 4 0 0 1 0 5.6M7.8 15.2 9 20h2.6l-.9-4.6" />
    </>
  ),
  gardens: (
    <>
      <path d="M12 21v-9" />
      <path d="M12 12.4C12 8.6 9.2 6 5 6c0 4.2 2.6 6.4 7 6.4z" />
      <path d="M12 14.4c0-3.4 2.4-5.8 7-5.8 0 3.8-2.6 5.8-7 5.8z" />
      <path d="M7.5 21h9" />
    </>
  ),
  blooms: (
    <>
      <circle cx="12" cy="11" r="2.2" />
      <path d="M12 8.8c-1.8-1.2-2-4.4 0-5.8 2 1.4 1.8 4.6 0 5.8zM14.2 11c1.2-1.8 4.4-2 5.8 0-1.4 2-4.6 1.8-5.8 0zM12 13.2c1.8 1.2 2 4.4 0 5.8-2-1.4-1.8-4.6 0-5.8zM9.8 11c-1.2 1.8-4.4 2-5.8 0 1.4-2 4.6-1.8 5.8 0z" />
      <path d="M12 19v2.5" />
    </>
  ),
  live: (
    <>
      <circle cx="12" cy="12" r="2.2" />
      <path d="M7.6 7.6a6.2 6.2 0 0 0 0 8.8M16.4 7.6a6.2 6.2 0 0 1 0 8.8M4.6 4.6a10.4 10.4 0 0 0 0 14.8M19.4 4.6a10.4 10.4 0 0 1 0 14.8" />
    </>
  ),
  composer: (
    <>
      <path d="M9 18V5.4l11-2v12.6" />
      <circle cx="6.4" cy="18" r="2.6" />
      <circle cx="17.4" cy="16" r="2.6" />
      <path d="M9 9.2l11-2" />
    </>
  ),
  roots: (
    <>
      <path d="M12 3v7.5" />
      <path d="M12 10.5c-2.4 0-4.4 1.4-5 4l-1 5M12 10.5c2.4 0 4.4 1.4 5 4l1 5M12 10.5v10.5" />
      <path d="M8.4 16.6 5.4 15.8M15.6 16.6l3-.8" />
    </>
  ),
  resonance: (
    <>
      <path d="M3 12h2.4l1.8-5 3 11 3-14 2.4 8 1.2-3H21" />
    </>
  ),
  analytics: (
    <>
      <path d="M4 20.4h16.5" />
      <rect x="5.4" y="11.4" width="3.4" height="9" rx=".7" />
      <rect x="10.6" y="6" width="3.4" height="14.4" rx=".7" />
      <rect x="15.8" y="9.2" width="3.4" height="11.2" rx=".7" />
    </>
  ),
  "garden-lab": (
    <>
      <path d="M9.4 3.2h5.2M10.4 3.2v6.1L4.6 18.4a2 2 0 0 0 1.7 3h11.4a2 2 0 0 0 1.7-3l-5.8-9.1V3.2" />
      <path d="M7.4 15.2h9.2" />
    </>
  ),
  "field-test": (
    <>
      <path d="M12 21.4c4-4.2 6.2-7.2 6.2-10.4a6.2 6.2 0 0 0-12.4 0c0 3.2 2.2 6.2 6.2 10.4z" />
      <circle cx="12" cy="11" r="2.3" />
    </>
  ),
  "fan-chant": (
    <>
      <path d="M5.6 21V3.4" />
      <path d="M5.6 4.4h13.6l-3.6 4.6 3.6 4.6H5.6" />
    </>
  ),
  pitches: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="1.6" />
      <path d="M12 16v4M8 20.4h8M7.4 12.4l3-3 2.4 2 3.8-4" />
    </>
  ),
  "design-system": (
    <>
      <path d="M12 3.2c-5 0-9 3.6-9 8.2 0 4 3 6.4 5.4 6.4h1.6c1 0 1.6.8 1.6 1.6 0 1 .6 1.8 1.6 1.8 4.6 0 8.2-3.8 8.2-8.4 0-5-4-9.6-9.4-9.6z" />
      <circle cx="7.8" cy="11.4" r="1" />
      <circle cx="11" cy="7.4" r="1" />
      <circle cx="15.6" cy="8.4" r="1" />
    </>
  ),
  "email-design": (
    <>
      <rect x="3" y="4.4" width="18" height="15.2" rx="2" />
      <path d="M3 9.4h18M9.4 9.4v10.2" />
    </>
  ),
  "admin-chrome": (
    <>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2.2" />
      <circle cx="9" cy="17" r="2.2" />
    </>
  ),
  danger: (
    <>
      <path d="M12 3.4 2.6 19.6h18.8L12 3.4z" />
      <path d="M12 9.8v4.6" />
      <circle cx="12" cy="17" r=".6" fill="currentColor" />
    </>
  ),
};

/** Lime stroke mark for a Settings card. Same stroke weight as the pitch heading marks. */
export default function SettingsIcon({ name, className }: { name: SettingsIconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-settings-icon={name}
      className={className ?? "h-8 w-8 shrink-0"}
      style={{ color: "var(--csc-accent)" }}
    >
      {ICONS[name]}
    </svg>
  );
}
