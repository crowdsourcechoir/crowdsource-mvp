import type { ReactNode } from "react";
import type { InlineMediaSide } from "@/app/sobeca-song-garden/content";
import { resolveInlinePhotoWidth } from "@/lib/pitches/inline-photo";

export function InlinePitchImage({
  src,
  alt,
  width,
  className = "",
}: {
  src: string;
  alt: string;
  /** Percent of the text row. Omitted photos use the standard size. */
  width?: number;
  className?: string;
}) {
  const resolved = resolveInlinePhotoWidth(width);
  return (
    <span
      className={`block aspect-video shrink-0 overflow-hidden rounded-sm border border-white/25 bg-black/75 shadow-[0_10px_28px_rgba(0,0,0,0.55)] ${className}`}
      style={{ width: `${resolved}%` }}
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
  width,
  follow = "",
  children,
}: {
  src: string;
  alt?: string;
  side?: InlineMediaSide;
  width?: number;
  follow?: string;
  children: ReactNode;
}) {
  const photo = <InlinePitchImage src={src} alt={alt} width={width} />;
  const copy = (
    <div className="min-w-0 flex-1 [text-shadow:0_2px_14px_rgba(0,0,0,0.85),0_1px_3px_rgba(0,0,0,0.9)]">{children}</div>
  );
  return (
    <div className={`${follow} flex max-w-5xl items-center gap-4 sm:gap-7`.trim()}>
      {side === "right" ? (
        <>
          {copy}
          {photo}
        </>
      ) : (
        <>
          {photo}
          {copy}
        </>
      )}
    </div>
  );
}
