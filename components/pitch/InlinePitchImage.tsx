import type { ReactNode } from "react";
import type { InlineMediaSide } from "@/app/sobeca-song-garden/content";
import {
  INLINE_PHOTO_WIDTH_MAX,
  INLINE_PHOTO_WIDTH_MIN,
  INLINE_PHOTO_WIDTH_STEP,
  resolveInlinePhotoWidth,
} from "@/lib/pitches/inline-photo";

export function InlinePitchImage({
  src,
  alt,
  width,
  video = false,
  className = "",
  side = "left",
  onOpen,
  onResize,
  onResizeStart,
  onResizeEnd,
}: {
  src: string;
  alt: string;
  /** Percent of the text row. Omitted photos use the standard size. */
  width?: number;
  /** Play the source as a looping video inside the same frame. */
  video?: boolean;
  className?: string;
  side?: "left" | "right";
  onOpen?: () => void;
  onResize?: (width: number) => void;
  onResizeStart?: () => void;
  onResizeEnd?: () => void;
}) {
  const resolved = resolveInlinePhotoWidth(width);
  return (
    <span
      className={`relative block aspect-video shrink-0 overflow-hidden rounded-sm border border-white/25 bg-black/75 shadow-[0_10px_28px_rgba(0,0,0,0.55)] ${className}`}
      style={{ width: `${resolved}%` }}
    >
      {video ? (
        <video
          src={src}
          className="h-full w-full object-cover"
          muted
          playsInline
          loop
          autoPlay
          preload="metadata"
          aria-label={alt || "Video"}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} className="h-full w-full object-cover" />
      )}
      {onOpen ? (
        <button
          type="button"
          aria-label={`Change photo${alt ? `: ${alt}` : ""}`}
          className="absolute inset-0"
          onMouseDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            onOpen();
          }}
        />
      ) : null}
      {onResize ? (
        <button
          type="button"
          aria-label="Resize photo"
          title="Drag to resize"
          className={`absolute top-0 z-10 h-full w-2 cursor-ew-resize bg-[#CFFF81]/70 ${
            side === "right" ? "left-0" : "right-0"
          }`}
          onMouseDown={(event) => event.stopPropagation()}
          onPointerDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            const row = event.currentTarget.closest("[data-media-row]");
            const rowWidth = row?.getBoundingClientRect().width || 1;
            const startX = event.clientX;
            const start = resolved;
            const direction = side === "right" ? -1 : 1;
            onResizeStart?.();
            const move = (ev: PointerEvent) => {
              const delta = ((ev.clientX - startX) / rowWidth) * 100 * direction;
              const stepped = Math.round((start + delta) / INLINE_PHOTO_WIDTH_STEP) * INLINE_PHOTO_WIDTH_STEP;
              onResize(Math.min(INLINE_PHOTO_WIDTH_MAX, Math.max(INLINE_PHOTO_WIDTH_MIN, stepped)));
            };
            const up = () => {
              window.removeEventListener("pointermove", move);
              onResizeEnd?.();
            };
            window.addEventListener("pointermove", move);
            window.addEventListener("pointerup", up, { once: true });
          }}
        />
      ) : null}
    </span>
  );
}

export function InlineMediaRow({
  src,
  alt = "",
  side = "left",
  width,
  video = false,
  follow = "",
  children,
  onOpen,
  onResize,
  onResizeStart,
  onResizeEnd,
}: {
  src: string;
  alt?: string;
  side?: InlineMediaSide;
  width?: number;
  video?: boolean;
  follow?: string;
  children: ReactNode;
  onOpen?: () => void;
  onResize?: (width: number) => void;
  onResizeStart?: () => void;
  onResizeEnd?: () => void;
}) {
  const photo = (
    <InlinePitchImage
      src={src}
      alt={alt}
      width={width}
      video={video}
      side={side}
      onOpen={onOpen}
      onResize={onResize}
      onResizeStart={onResizeStart}
      onResizeEnd={onResizeEnd}
    />
  );
  const copy = (
    <div className="min-w-0 flex-1 [text-shadow:0_2px_14px_rgba(0,0,0,0.85),0_1px_3px_rgba(0,0,0,0.9)]">{children}</div>
  );
  return (
    <div data-media-row="" className={`${follow} flex max-w-5xl items-start gap-4 sm:gap-7`.trim()}>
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
