import type { ReactNode } from "react";
import type { InlineMediaSide } from "@/app/sobeca-song-garden/content";

export function InlinePitchImage({
  src,
  alt,
  className = "",
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  return (
    <span
      className={`block aspect-video w-32 shrink-0 overflow-hidden rounded-sm border border-white/25 bg-black/75 shadow-[0_10px_28px_rgba(0,0,0,0.55)] sm:w-48 lg:w-64 xl:w-72 ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className="h-full w-full object-cover" />
    </span>
  );
}

export function InlineMediaRow({
  src,
  alt = "",
  side = "left",
  follow = "",
  children,
}: {
  src: string;
  alt?: string;
  side?: InlineMediaSide;
  follow?: string;
  children: ReactNode;
}) {
  if (side === "right") {
    return (
      <div className={`${follow} grid max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:gap-7`.trim()}>
        <div className="min-w-0 [text-shadow:0_2px_14px_rgba(0,0,0,0.85),0_1px_3px_rgba(0,0,0,0.9)]">{children}</div>
        <InlinePitchImage src={src} alt={alt} />
      </div>
    );
  }
  return (
    <div className={`${follow} flex max-w-5xl items-center gap-4 sm:gap-7`.trim()}>
      <InlinePitchImage src={src} alt={alt} />
      <div className="min-w-0 flex-1 [text-shadow:0_2px_14px_rgba(0,0,0,0.85),0_1px_3px_rgba(0,0,0,0.9)]">{children}</div>
    </div>
  );
}
