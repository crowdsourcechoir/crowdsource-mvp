"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { InlineMediaSide } from "@/app/sobeca-song-garden/content";
import {
  INLINE_PHOTO_WIDTH_MAX,
  INLINE_PHOTO_WIDTH_MIN,
  INLINE_PHOTO_WIDTH_STEP,
  PAGE_VIDEO_HEIGHT_MAX,
  PAGE_VIDEO_HEIGHT_MIN,
  PAGE_VIDEO_HEIGHT_STEP,
  clampPageVideoHeight,
  resolveInlinePhotoWidth,
} from "@/lib/pitches/inline-photo";

export function InlinePitchImage({
  src,
  alt,
  width,
  height,
  video = false,
  className = "",
  side = "left",
  onOpen,
  onResize,
  onResizeHeight,
  onResizeStart,
  onResizeEnd,
}: {
  src: string;
  alt: string;
  /** Percent of the text row. Omitted photos use the standard size. */
  width?: number;
  /** Video frame height as a percent of the frame width. Omitted videos stay 16:9. */
  height?: number;
  /** Play the source as a looping video inside the same frame. */
  video?: boolean;
  className?: string;
  side?: "left" | "right";
  onOpen?: () => void;
  onResize?: (width: number) => void;
  onResizeHeight?: (height: number) => void;
  onResizeStart?: () => void;
  onResizeEnd?: () => void;
}) {
  const resolved = resolveInlinePhotoWidth(width);
  const frameHeight = video ? clampPageVideoHeight(height) : undefined;
  const videoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    setMuted(true);
    if (videoRef.current) videoRef.current.muted = true;
  }, [src]);

  function setVideoMuted(nextMuted: boolean) {
    const node = videoRef.current;
    if (node) {
      node.muted = nextMuted;
      if (!nextMuted) void node.play().catch(() => {});
    }
    setMuted(nextMuted);
  }

  return (
    <span
      className={`relative block shrink-0 overflow-hidden rounded-sm border border-white/25 bg-black/75 shadow-[0_10px_28px_rgba(0,0,0,0.55)] ${
        frameHeight ? "" : "aspect-video"
      } ${className}`}
      style={{ width: `${resolved}%`, ...(frameHeight ? { aspectRatio: `100 / ${frameHeight}` } : {}) }}
    >
      {video ? (
        <video
          ref={videoRef}
          src={src}
          className="h-full w-full object-cover"
          muted={muted}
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
      {video ? (
        <span className="absolute left-2 top-2 z-30 flex gap-1">
          <button
            type="button"
            aria-label="Unmute video"
            aria-pressed={!muted}
            className={`rounded-sm px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] shadow-[0_2px_10px_rgba(0,0,0,0.65)] ${
              muted ? "bg-[#CFFF81] text-black" : "bg-black/80 text-white"
            }`}
            onMouseDown={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setVideoMuted(false);
            }}
          >
            Unmute
          </button>
          <button
            type="button"
            aria-label="Mute video"
            aria-pressed={muted}
            className={`rounded-sm px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] shadow-[0_2px_10px_rgba(0,0,0,0.65)] ${
              muted ? "bg-black/80 text-white" : "bg-[#CFFF81] text-black"
            }`}
            onMouseDown={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setVideoMuted(true);
            }}
          >
            Mute
          </button>
        </span>
      ) : null}
      {video && onResizeHeight ? (
        <button
          type="button"
          aria-label="Resize video height"
          title="Drag the bottom to change the video frame height"
          className="absolute bottom-0 left-0 z-20 h-2.5 w-full cursor-ns-resize bg-[#CFFF81]/70"
          onMouseDown={(event) => event.stopPropagation()}
          onPointerDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            const box = event.currentTarget.parentElement;
            const rect = box?.getBoundingClientRect();
            const boxWidth = rect?.width || 1;
            const startY = event.clientY;
            const start = frameHeight ?? ((rect?.height || boxWidth) / boxWidth) * 100;
            onResizeStart?.();
            const move = (ev: PointerEvent) => {
              const nextPx = (start / 100) * boxWidth + (ev.clientY - startY);
              const percent = (nextPx / boxWidth) * 100;
              const stepped = Math.round(percent / PAGE_VIDEO_HEIGHT_STEP) * PAGE_VIDEO_HEIGHT_STEP;
              onResizeHeight(Math.min(PAGE_VIDEO_HEIGHT_MAX, Math.max(PAGE_VIDEO_HEIGHT_MIN, stepped)));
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
  height,
  video = false,
  follow = "",
  children,
  onOpen,
  onResize,
  onResizeHeight,
  onResizeStart,
  onResizeEnd,
}: {
  src: string;
  alt?: string;
  side?: InlineMediaSide;
  width?: number;
  height?: number;
  video?: boolean;
  follow?: string;
  children: ReactNode;
  onOpen?: () => void;
  onResize?: (width: number) => void;
  onResizeHeight?: (height: number) => void;
  onResizeStart?: () => void;
  onResizeEnd?: () => void;
}) {
  const photo = (
    <InlinePitchImage
      src={src}
      alt={alt}
      width={width}
      height={height}
      video={video}
      side={side}
      onOpen={onOpen}
      onResize={onResize}
      onResizeHeight={onResizeHeight}
      onResizeStart={onResizeStart}
      onResizeEnd={onResizeEnd}
    />
  );
  const copy = (
    <div className="min-w-0 flex-1 [text-shadow:0_2px_14px_rgba(0,0,0,0.85),0_1px_3px_rgba(0,0,0,0.9)]">{children}</div>
  );
  return (
    <div data-media-row="" className={`${follow} flex w-full items-start gap-4 sm:gap-7`.trim()}>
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
