"use client";

import { useCallback, useEffect, useState } from "react";
import type { PitchSlide } from "@/app/sobeca-song-garden/content";
import { CROWDSOURCE_CHOIR_LOGO, type PitchLogo } from "@/lib/pitches/logo-library";
import { directVideoUrl, videoEmbedUrl } from "@/lib/pitches/video-source";
import { wrappedFrame, wrappedKickers, wrappedStageBackground } from "@/lib/pitches/wrapped-2026";

/**
 * One stage. The background is the slide’s own photo or video. A click, an arrow key, or a dot swaps the centered square.
 */
export default function WrappedCarousel({
  slides,
  displayClass,
  monoClass,
  logo,
}: {
  slides: PitchSlide[];
  displayClass: string;
  monoClass: string;
  logo?: PitchLogo;
}) {
  const activeLogo = logo ?? CROWDSOURCE_CHOIR_LOGO;
  const [index, setIndex] = useState(0);
  const count = slides.length;
  const safe = count === 0 ? 0 : ((index % count) + count) % count;
  const slide = slides[safe];
  const frame = slide ? wrappedFrame(slide) : null;
  const kickers = slide ? wrappedKickers(slide) : [];

  const go = useCallback(
    (step: number) => {
      if (count < 2) return;
      setIndex((current) => (current + step + count) % count);
    },
    [count]
  );

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "ArrowRight" || event.key === "ArrowDown") go(1);
      if (event.key === "ArrowLeft" || event.key === "ArrowUp") go(-1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  if (!slide || !frame) return null;
  const embed = frame.kind === "video" && frame.src ? videoEmbedUrl(frame.src) : null;
  const file = frame.kind === "video" && frame.src && !embed ? directVideoUrl(frame.src) : null;
  const stage = wrappedStageBackground(slide);
  const stagePhoto = wrappedStageBackground({ ...slide, video: undefined }).src;
  const stageEmbed = stage.kind === "video" ? videoEmbedUrl(stage.src) : null;
  const stageFile = stage.kind === "video" && !stageEmbed ? directVideoUrl(stage.src) : null;

  return (
    <main
      className={`${monoClass} fixed inset-0 z-10 bg-black text-white`}
      onClick={() => go(1)}
    >
      {stage.kind === "video" && stageEmbed ? (
        <iframe
          key={stageEmbed}
          src={stageEmbed}
          title=""
          className="pointer-events-none absolute inset-0 h-full w-full"
          allow="autoplay; encrypted-media; picture-in-picture"
        />
      ) : stage.kind === "video" && stageFile ? (
        <video
          key={stageFile}
          src={stageFile}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          muted
          playsInline
          autoPlay
          loop
          preload="metadata"
        />
      ) : (
        <img
          src={stage.kind === "image" ? stage.src : stagePhoto}
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-black/55" />
      <img
        src={activeLogo.src}
        alt={activeLogo.alt}
        className="pointer-events-none absolute left-4 top-4 z-20 h-9 w-auto sm:left-8 sm:top-6 sm:h-11"
      />
      <div className="absolute inset-0 z-10 flex items-center justify-center px-4 py-16 sm:px-10">
        <div key={slide.id} className="flex w-[min(78vmin,860px)] flex-col items-center">
        <div
          className="aspect-[1380/1350] w-full overflow-hidden bg-black shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
          onClick={file || embed ? (event) => event.stopPropagation() : undefined}
          onPointerDown={file || embed ? (event) => event.stopPropagation() : undefined}
        >
          {frame.kind === "image" ? (
            <img
              src={frame.src}
              alt={frame.alt}
              draggable={false}
              decoding="sync"
              className="block h-[calc(100%+2px)] w-[calc(100%+2px)] max-w-none -translate-x-px -translate-y-px object-cover"
            />
          ) : embed ? (
            <iframe
              src={embed}
              title={frame.alt || "Square video"}
              className="h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : file ? (
            <video
              src={file}
              className="h-full w-full object-contain"
              controls
              playsInline
              muted
              loop
              autoPlay
              preload="auto"
              aria-label={frame.alt || "Square video"}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 border border-[#CFFF81]/70 bg-black/80 px-6 text-center">
              <p className={`${displayClass} text-4xl uppercase leading-none tracking-wide text-[#CFFF81] sm:text-6xl`}>
                {frame.alt}
              </p>
              <p className="text-xs uppercase tracking-[0.22em] text-white/70">Upload when it’s ready</p>
            </div>
          )}
        </div>
        {kickers.length > 0 ? (
          <div className="mt-4 space-y-2 text-center">
            {kickers.map((text, caption) => (
              <p key={`${caption}-${text}`} className="text-xs font-semibold uppercase tracking-[0.28em] text-[#CFFF81] sm:text-sm">
                {text}
              </p>
            ))}
          </div>
        ) : null}
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-4 z-20 flex items-center justify-center gap-2">
        {slides.map((item, dot) => (
          <button
            key={item.id}
            type="button"
            aria-label={`Slide ${dot + 1}`}
            aria-current={dot === safe ? "true" : undefined}
            className={`h-1.5 rounded-full ${dot === safe ? "w-8 bg-[#CFFF81]" : "w-2 bg-white/45"}`}
            onClick={(event) => {
              event.stopPropagation();
              setIndex(dot);
            }}
          />
        ))}
      </div>
    </main>
  );
}
