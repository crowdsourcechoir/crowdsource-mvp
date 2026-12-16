import type { HeadingMark as HeadingMarkName } from "@/lib/pitches/heading-marks";

const iconClass = "mt-[0.08em] h-7 w-7 shrink-0 text-[#CFFF81] sm:h-8 sm:w-8";

function strokeFor(className?: string) {
  return {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
    className: className ?? iconClass,
  };
}

/** Simple lime marks. Launch, the ritual, a date, the season, and the Human+Tech Week points. */
export function HeadingMark({ name, className }: { name: HeadingMarkName; className?: string }) {
  const stroke = strokeFor(className);
  if (name === "rocket") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" data-heading-mark="rocket" className={className ?? iconClass}>
        <path
          fill="currentColor"
          fillRule="evenodd"
          d="M12 1.2c2.4 3.4 3.6 6.5 3.6 9.6V16.2H8.4V10.8C8.4 7.7 9.6 4.6 12 1.2zM12 9.9m-1.5 0a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0z"
        />
        <path fill="currentColor" d="M8.4 12.4 3.8 18.6h4.6v-6.2zm7.2 0v6.2h4.6l-4.6-6.2z" />
        <path fill="currentColor" d="M10.1 17.2c.45 1.7 1.15 2.8 1.9 2.8s1.45-1.1 1.9-2.8c-.5.45-1.15.7-1.9.7s-1.4-.25-1.9-.7z" />
      </svg>
    );
  }
  if (name === "ritual") {
    return (
      <svg {...stroke} data-heading-mark="ritual">
        <path d="M16.8 8.2A5.6 5.6 0 1 0 17.4 13" />
        <path d="M16.6 4.6v4.4h-4.4" />
      </svg>
    );
  }
  if (name === "dates") {
    return (
      <svg {...stroke} data-heading-mark="dates">
        <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
        <path d="M8 3v4M16 3v4M3.5 10h17" />
        <circle cx="12" cy="15.2" r="1.2" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (name === "connection") {
    return (
      <svg {...stroke} data-heading-mark="connection">
        <circle cx="6.5" cy="12" r="2.3" />
        <circle cx="16.2" cy="7.2" r="2.3" />
        <circle cx="16.2" cy="16.8" r="2.3" />
        <path d="M8.6 11.1 14 8.2M8.6 12.9 14 15.8" />
      </svg>
    );
  }
  if (name === "vision") {
    return (
      <svg {...stroke} data-heading-mark="vision">
        <path d="M2.4 12S6.4 6.2 12 6.2 21.6 12 21.6 12 17.6 17.8 12 17.8 2.4 12 2.4 12z" />
        <circle cx="12" cy="12" r="2.3" />
      </svg>
    );
  }
  if (name === "opening") {
    return (
      <svg {...stroke} data-heading-mark="opening">
        <rect x="9" y="2.6" width="6" height="10.2" rx="3" />
        <path d="M6.4 11.2a5.6 5.6 0 0 0 11.2 0M12 16.8V21M8.4 21h7.2" />
      </svg>
    );
  }
  if (name === "momentum") {
    return (
      <svg {...stroke} data-heading-mark="momentum">
        <path d="M4 12h13.2" />
        <path d="M12.2 6.2 18.8 12l-6.6 5.8" />
      </svg>
    );
  }
  return (
    <svg {...stroke} data-heading-mark="season">
      <path d="m12 2.8 2.15 5.15 5.6.5-4.25 3.7 1.3 5.5L12 15.05 7.1 17.65l1.3-5.5L4.25 8.45l5.6-.5L12 2.8z" />
    </svg>
  );
}
