"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { PitchSlide } from "@/app/sobeca-song-garden/content";
import { PitchSlideStage } from "@/components/pitch/PitchSlideStage";
import type { PitchLogo } from "@/lib/pitches/logo-library";
import { clampPreviewFrameIndex, type SlidePreviewFrame } from "@/lib/pitches/preview-steps";

const STAGE_WIDTH = 1280;
const STAGE_HEIGHT = 720;

export function PitchLivePreview({
  slide,
  slideIndex,
  slides,
  frames,
  frameIndex,
  onFrameChange,
  onSelectSlide,
  structureOpen,
  onRevealModeChange,
  displayClass,
  monoClass,
  logo,
  sobeca = false,
}: {
  slide: PitchSlide;
  slideIndex: number;
  slides: ReadonlyArray<Pick<PitchSlide, "id">>;
  frames: readonly SlidePreviewFrame[];
  frameIndex: number;
  onFrameChange: (nextIndex: number) => void;
  onSelectSlide: (dotIndex: number) => void;
  structureOpen: boolean;
  onRevealModeChange: (mode: "all" | "steps") => void;
  displayClass: string;
  monoClass: string;
  logo?: PitchLogo;
  sobeca?: boolean;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.32);

  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => {
      const width = el.clientWidth;
      if (width > 0) {
        setScale(width / STAGE_WIDTH);
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const safeIndex = clampPreviewFrameIndex(frameIndex, frames.length);
  const currentFrame = frames[safeIndex] ?? {
    arrived: null,
    revealed: false,
    label: "Step 1 of 1",
    detail: "All content visible",
  };
  const canPrev = safeIndex > 0;
  const canNext = safeIndex < frames.length - 1;
  const isStepped = slide.reveal === "steps";

  return (
    <div className="space-y-3 rounded-lg border border-[var(--csc-row-divider)] bg-[var(--csc-shell-bg)] p-3.5">
      {/* Playback header (#10: reveal timing lives under Playback) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-white">Live preview & playback</p>
          <p className="text-[11px] text-white/50">
            {sobeca
              ? `Section ${slideIndex + 1} of ${slides.length} · Stage preview`
              : `Slide ${slideIndex + 1} of ${slides.length} · 16:9 desktop stage`}
          </p>
        </div>

        {structureOpen ? (
          <div
            role="group"
            aria-label="Slide reveal timing"
            className="inline-flex items-center rounded-md border border-[var(--csc-row-divider)] bg-black p-0.5"
          >
            <button
              type="button"
              aria-pressed={!isStepped}
              title="Show all blocks immediately when arriving on this slide"
              onClick={() => onRevealModeChange("all")}
              className={`rounded px-2 py-1 text-xs transition-colors ${
                !isStepped
                  ? "border border-[var(--csc-accent)] font-medium text-[var(--csc-accent)]"
                  : "border border-transparent text-white/60 hover:text-white"
              }`}
            >
              Show all
            </button>
            <button
              type="button"
              aria-pressed={isStepped}
              title="Reveal each block, bullet, or table row one click at a time"
              onClick={() => onRevealModeChange("steps")}
              className={`rounded px-2 py-1 text-xs transition-colors ${
                isStepped
                  ? "border border-[var(--csc-accent)] font-medium text-[var(--csc-accent)]"
                  : "border border-transparent text-white/60 hover:text-white"
              }`}
            >
              Step by step
            </button>
          </div>
        ) : null}
      </div>

      {/* 16:9 scaled virtual 1280x720 desktop stage (#6) */}
      <div
        ref={viewportRef}
        data-live-slide-preview
        className="relative aspect-video w-full overflow-hidden rounded-md border border-white/15 bg-black"
      >
        <div
          style={{
            width: `${STAGE_WIDTH}px`,
            height: `${STAGE_HEIGHT}px`,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
          }}
        >
          <PitchSlideStage
            slide={slide}
            slideIndex={slideIndex}
            slides={slides}
            arrived={currentFrame.arrived}
            revealed={currentFrame.revealed}
            displayClass={displayClass}
            monoClass={monoClass}
            logo={logo}
            motion={false}
            onSelectDot={onSelectSlide}
          />
        </div>
      </div>

      {/* Click-by-click progression controls (#7) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!canPrev}
            aria-label="Previous click step"
            onClick={() => onFrameChange(safeIndex - 1)}
            className="rounded-md border border-white/15 px-2.5 py-1 text-xs font-medium text-white/80 transition-colors hover:border-white/35 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
          >
            ← Prev
          </button>
          <button
            type="button"
            disabled={!canNext}
            aria-label="Next click step"
            onClick={() => onFrameChange(safeIndex + 1)}
            className="rounded-md border border-white/15 px-2.5 py-1 text-xs font-medium text-white/80 transition-colors hover:border-white/35 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
          >
            Next →
          </button>
        </div>

        <div className="min-w-0 text-right">
          <p className="text-xs font-medium tabular-nums text-white" data-preview-step-label>
            {currentFrame.label}
          </p>
          <p className="truncate text-[11px] text-white/50">{currentFrame.detail}</p>
        </div>
      </div>

      {frames.length > 1 ? (
        <div className="flex items-center gap-1.5 pt-0.5" role="group" aria-label="Jump to playback step">
          {frames.map((frame, idx) => {
            const active = idx === safeIndex;
            return (
              <button
                key={`${idx}-${frame.label}`}
                type="button"
                aria-label={frame.label}
                aria-current={active ? "step" : undefined}
                title={`${frame.label} — ${frame.detail}`}
                onClick={() => onFrameChange(idx)}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  active ? "bg-[var(--csc-accent)]" : "bg-white/20 hover:bg-white/40"
                }`}
              />
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
