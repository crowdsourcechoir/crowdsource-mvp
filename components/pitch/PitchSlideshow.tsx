"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { PitchSlide } from "@/app/sobeca-song-garden/content";
import { PitchSlideStage } from "@/components/pitch/PitchSlideStage";
import {
  exitDeckFullscreen,
  fullscreenAvailable,
  isDeckFullscreen,
  nudgeMobileChrome,
  prefersImmersiveFallback,
  requestDeckFullscreen,
  startWindowedPresent,
  type PresentMode,
} from "@/lib/pitches/present";
import { CROWDSOURCE_CHOIR_LOGO, type PitchLogo } from "@/lib/pitches/logo-library";
import {
  PRESENT_SCALE_DEFAULT,
  PRESENT_SCALE_STEP,
  readPresentScale,
  writePresentScale,
} from "@/lib/pitches/present-scale";
import { nextPresentStep, slideGesture, type SlideGesture } from "@/lib/pitches/slideshow";

export default function PitchSlideshow({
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
  const coBranded = activeLogo.coBrandCrowdsourceChoir && activeLogo.id !== CROWDSOURCE_CHOIR_LOGO.id;
  const rootRef = useRef<HTMLElement>(null);
  const startRef = useRef<{ x: number; y: number; interactive: boolean } | null>(null);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [arrived, setArrived] = useState(0);
  const [outgoing, setOutgoing] = useState<number | null>(null);
  const [direction, setDirection] = useState<Exclude<SlideGesture, "next" | "prev"> extends never ? "next" | "prev" : "next" | "prev">("next");
  const [motion, setMotion] = useState(true);
  const [presentMode, setPresentMode] = useState<PresentMode>("off");
  const [slideScale, setSlideScale] = useState(PRESENT_SCALE_DEFAULT);
  const [playNote, setPlayNote] = useState<string | null>(null);
  const presentModeRef = useRef<PresentMode>("off");
  const shown = useRef(0);
  const indexRef = useRef(0);
  const revealedRef = useRef(false);
  const arrivedRef = useRef(0);
  const slidesRef = useRef(slides);
  slidesRef.current = slides;
  const presenting = presentMode !== "off";

  useEffect(() => {
    setSlideScale(readPresentScale());
  }, []);

  function changeSlideScale(next: number) {
    setSlideScale(writePresentScale(next));
  }

  const setPresent = useCallback((mode: PresentMode) => {
    presentModeRef.current = mode;
    setPresentMode(mode);
  }, []);

  const go = useCallback((gesture: SlideGesture) => {
    const deck = slidesRef.current;
    const current = indexRef.current;
    const next = nextPresentStep(
      { index: current, revealed: revealedRef.current, arrived: arrivedRef.current },
      deck,
      gesture
    );
    if (next.index !== current && gesture !== "none") setDirection(gesture === "prev" ? "prev" : "next");
    indexRef.current = next.index;
    revealedRef.current = next.revealed;
    arrivedRef.current = next.arrived;
    setIndex(next.index);
    setRevealed(next.revealed);
    setArrived(next.arrived);
  }, []);

  const stopPresenting = useCallback(async () => {
    const root = rootRef.current;
    setPlayNote(null);
    if (root && isDeckFullscreen(root)) {
      try {
        await exitDeckFullscreen();
      } catch {
        /* soft exit still clears presentation */
      }
    }
    setPresent("off");
  }, [setPresent]);

  /** Play stays in the browser window so Meet/Zoom window-share still shows other apps. */
  const play = useCallback(() => {
    if (presentModeRef.current !== "off") {
      void stopPresenting();
      return;
    }
    const coarse = prefersImmersiveFallback();
    const started = startWindowedPresent({ coarsePointer: coarse });
    setPresent(started.mode);
    setPlayNote(started.note);
    if (coarse) nudgeMobileChrome();
  }, [setPresent, stopPresenting]);

  const toggleMonitorFullscreen = useCallback(async () => {
    const root = rootRef.current;
    if (!root) return;
    setPlayNote(null);
    if (isDeckFullscreen(root) || presentModeRef.current === "fullscreen") {
      try {
        await exitDeckFullscreen();
      } catch {
        setPresent("immersive");
      }
      return;
    }
    if (!fullscreenAvailable(root)) {
      setPlayNote("This browser cannot take the whole screen. Stay in the window, or press F11.");
      return;
    }
    try {
      await requestDeckFullscreen(root);
      if (isDeckFullscreen(root)) {
        setPresent("fullscreen");
        return;
      }
      throw new Error("Fullscreen did not stick.");
    } catch {
      setPresent("immersive");
      setPlayNote("Could not take the whole screen. Presenting in this window instead.");
    }
  }, [setPresent]);

  useEffect(() => {
    if (shown.current === index) return;
    const previous = shown.current;
    shown.current = index;
    if (!motion) {
      setOutgoing(null);
      return;
    }
    setOutgoing(previous);
    const timer = window.setTimeout(() => setOutgoing(null), 900);
    return () => window.clearTimeout(timer);
  }, [index, motion]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setMotion(!media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (event.key === "ArrowRight" || event.key === " ") {
        event.preventDefault();
        go("next");
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        go("prev");
      } else if (event.key === "f" || event.key === "F") {
        event.preventDefault();
        if (presentModeRef.current === "off") play();
        else void toggleMonitorFullscreen();
      } else if (event.key === "Escape" && presentModeRef.current === "immersive") {
        event.preventDefault();
        setPresent("off");
        setPlayNote(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, play, setPresent, toggleMonitorFullscreen]);

  useEffect(() => {
    const sync = () => {
      const root = rootRef.current;
      if (!root) return;
      if (isDeckFullscreen(root)) {
        setPresent("fullscreen");
        setPlayNote(null);
        return;
      }
      if (presentModeRef.current === "fullscreen") {
        setPresent("immersive");
        setPlayNote(null);
      }
    };
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
    };
  }, [setPresent]);

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const previousHtml = html.style.overflow;
    const previousBody = body.style.overflow;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    return () => {
      html.style.overflow = previousHtml;
      body.style.overflow = previousBody;
    };
  }, []);

  useEffect(() => {
    if (!playNote) return;
    const timer = window.setTimeout(() => setPlayNote(null), 4500);
    return () => window.clearTimeout(timer);
  }, [playNote]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let wheelLock = false;
    const onTouchMove = (event: TouchEvent) => {
      const start = startRef.current;
      const touch = event.touches[0];
      if (!start || !touch) return;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) event.preventDefault();
    };
    const onWheel = (event: WheelEvent) => {
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      const overflow = root.scrollHeight > root.clientHeight + 8;
      if (overflow) {
        const atStart = root.scrollTop <= 2;
        const atEnd = root.scrollTop + root.clientHeight >= root.scrollHeight - 2;
        if ((delta > 0 && !atEnd) || (delta < 0 && !atStart)) return;
      }
      event.preventDefault();
      if (wheelLock || Math.abs(delta) < 24) return;
      wheelLock = true;
      go(delta > 0 ? "next" : "prev");
      window.setTimeout(() => {
        wheelLock = false;
      }, 650);
    };
    root.addEventListener("touchmove", onTouchMove, { passive: false });
    root.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      root.removeEventListener("touchmove", onTouchMove);
      root.removeEventListener("wheel", onWheel);
    };
  }, [go]);

  useEffect(() => {
    rootRef.current?.scrollTo({ top: 0 });
  }, [index]);

  const slide = slides[index];
  if (!slide) return null;

  function onPointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    startRef.current = {
      x: event.clientX,
      y: event.clientY,
      interactive: Boolean(target?.closest("button, a, input, textarea, label, video, iframe")),
    };
  }

  function onPointerUp(event: ReactPointerEvent<HTMLElement>) {
    const start = startRef.current;
    startRef.current = null;
    if (!start) return;
    const rect = event.currentTarget.getBoundingClientRect();
    go(
      slideGesture({
        dx: event.clientX - start.x,
        dy: event.clientY - start.y,
        x: event.clientX - rect.left,
        width: rect.width,
        interactive: start.interactive,
      })
    );
  }

  const buttonBox = coBranded ? "h-5 w-5" : "h-10 w-10";
  const iconBox = coBranded ? "h-4 w-4" : "h-5 w-5";

  const scaleButton =
    "flex h-8 min-w-8 items-center justify-center px-1 text-sm font-semibold text-[#CFFF81] drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] transition-opacity hover:opacity-90";
  const scaleControls = (
    <div className="flex items-center gap-0.5" data-slide-scale="">
      <button
        type="button"
        className={scaleButton}
        aria-label="Show more of the slide"
        title="Make the slide smaller so more content fits"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          changeSlideScale(slideScale - PRESENT_SCALE_STEP);
        }}
      >
        −
      </button>
      <button
        type="button"
        className={`${scaleButton} min-w-10 text-xs tabular-nums text-white`}
        aria-label="Reset slide size"
        title="Reset slide size to 100%"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          changeSlideScale(PRESENT_SCALE_DEFAULT);
        }}
      >
        {Math.round(slideScale * 100)}%
      </button>
      <button
        type="button"
        className={scaleButton}
        aria-label="Make the slide larger"
        title="Make the slide larger"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          changeSlideScale(slideScale + PRESENT_SCALE_STEP);
        }}
      >
        +
      </button>
    </div>
  );

  const headerControls = presenting ? (
    <>
      {scaleControls}
      <button
        type="button"
        className={`flex ${buttonBox} items-center justify-center text-[#CFFF81] drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] transition-opacity hover:opacity-90`}
        aria-label={presentMode === "fullscreen" ? "Stay in this window" : "Fill the whole screen"}
        title={
          presentMode === "fullscreen"
            ? "Back to this browser window"
            : "Fill the whole screen (hides the address bar and tabs)"
        }
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          void toggleMonitorFullscreen();
        }}
      >
        {presentMode === "fullscreen" ? (
          <svg viewBox="0 0 24 24" className={iconBox} aria-hidden="true">
            <path
              d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className={iconBox} aria-hidden="true">
            <path
              d="M3 9V5a2 2 0 0 1 2-2h4M21 9V5a2 2 0 0 0-2-2h-4M3 15v4a2 2 0 0 0 2 2h4M21 15v4a2 2 0 0 1-2 2h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </button>
      <button
        type="button"
        className={`flex ${buttonBox} items-center justify-center text-white/80 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] transition-colors hover:text-white`}
        aria-label="Exit presentation"
        title="Leave presentation"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          void stopPresenting();
        }}
      >
        <svg viewBox="0 0 24 24" className={iconBox} aria-hidden="true">
          <path
            d="M6 6l12 12M18 6L6 18"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </>
  ) : (
    <>
      {scaleControls}
    <button
      type="button"
      className={`flex ${buttonBox} items-center justify-center text-[#CFFF81] drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] transition-opacity hover:opacity-90`}
      aria-label="Play presentation in this window"
      title="Present in this window. Expand later for the whole screen."
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation();
        play();
      }}
    >
      <svg viewBox="0 0 24 24" className={iconBox} aria-hidden="true">
        <path d="M8 5.2v13.6l12-6.8L8 5.2z" fill="currentColor" />
      </svg>
    </button>
    </>
  );

  return (
    <main
      ref={rootRef}
      className="fixed inset-0 z-10 cursor-pointer overflow-y-auto overflow-x-hidden bg-black text-white"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        startRef.current = null;
      }}
    >
      <PitchSlideStage
        slide={slide}
        slideIndex={index}
        slides={slides}
        outgoingSlide={outgoing !== null ? slides[outgoing] ?? null : null}
        arrived={slide.reveal === "steps" ? arrived : null}
        revealed={revealed}
        displayClass={displayClass}
        monoClass={monoClass}
        logo={activeLogo}
        motion={motion}
        direction={direction}
        headerControls={headerControls}
        contentScale={slideScale}
        playNote={playNote}
        onSelectDot={(dot) => {
          setDirection(dot > index ? "next" : "prev");
          indexRef.current = dot;
          revealedRef.current = false;
          arrivedRef.current = 0;
          setRevealed(false);
          setArrived(0);
          setIndex(dot);
        }}
      />
    </main>
  );
}
