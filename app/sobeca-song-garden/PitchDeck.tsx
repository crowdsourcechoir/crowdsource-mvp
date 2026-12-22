"use client";

import { useEffect, useRef } from "react";
import type { CopyBlock, PitchSlide } from "./content";
import { InlineMediaRow, InlinePitchImage } from "@/components/pitch/InlinePitchImage";
import { PitchText } from "@/components/pitch/PitchText";
import { pitchFollowMargin } from "@/lib/pitches/block-space";
import { PitchInsetVideo } from "@/components/pitch/PitchInsetVideo";
import { clampPageVideoHeight, resolvePagePhotoWidth } from "@/lib/pitches/inline-photo";
import { paragraphDrawsIndent, paragraphIndentChoice } from "@/lib/pitches/section-indent";

const OVERLAYS = ["#CFFF81", "#FF2D95", "#C026D3"] as const;
const CLOSING_COLOR = "#CFFF81";

function splitLastSentence(text: string): { before: string; last: string } {
  const trimmed = text.trim();
  const parts = trimmed.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g)?.map((part) => part.trim()).filter(Boolean) ?? [];
  if (parts.length <= 1) return { before: "", last: trimmed };
  const last = parts[parts.length - 1];
  const before = trimmed.slice(0, trimmed.length - last.length).trim();
  return { before, last };
}

/** Last prose sentence on a slide. Trailing images are skipped. Tables and lists stay intact. */
function closingProse(blocks: CopyBlock[]): { index: number; before: string; last: string } | null {
  for (let index = blocks.length - 1; index >= 0; index -= 1) {
    const block = blocks[index];
    if (block.type === "image" || block.type === "video") continue;
    if (block.type !== "paragraph" && block.type !== "line") return null;
    if (block.image) return null;
    const { before, last } = splitLastSentence(block.text);
    if (!last) return null;
    return { index, before, last };
  }
  return null;
}

function ClosingLine({ text, display }: { text: string; display: string }) {
  return (
    <p
      className={`${display} mt-8 max-w-5xl text-3xl leading-tight tracking-wide sm:text-5xl`}
      style={{ color: CLOSING_COLOR }}
    >
      {text}
    </p>
  );
}

function weight(block: { bold?: boolean }): string {
  return block.bold ? " font-bold" : "";
}

function Block({
  block,
  display,
  footer = false,
  previous,
  indented = false,
  grouped = false,
  noFollow = false,
}: {
  block: CopyBlock;
  display: string;
  footer?: boolean;
  previous?: CopyBlock["type"];
  indented?: boolean;
  grouped?: boolean;
  noFollow?: boolean;
}) {
  const follow = noFollow ? "" : pitchFollowMargin(block.type, previous, footer, grouped);
  if ("image" in block && block.image) {
    const outerFollow = noFollow
      ? ""
      : block.type === "kicker"
        ? "mt-4"
        : block.type === "line"
          ? "mt-8"
          : follow;
    return (
      <InlineMediaRow
        src={block.image}
        alt={block.imageAlt ?? ""}
        side={block.imageSide}
        width={block.imageWidth}
        height={block.imageHeight}
        video={block.imageVideo === true}
        follow={outerFollow}
      >
        <Block
          block={{
            ...block,
            image: undefined,
            imageAlt: undefined,
            imageSide: undefined,
            imageVideo: undefined,
            imageHeight: undefined,
          }}
          display={display}
          footer={footer}
          previous={previous}
          indented={indented}
          grouped={grouped}
          noFollow
        />
      </InlineMediaRow>
    );
  }
  if (block.type === "title") {
    return (
      <h1 className={`${display} ${follow} max-w-6xl text-6xl leading-[0.9] tracking-wide sm:text-8xl${weight(block)}`}>
        <PitchText text={block.text} />
      </h1>
    );
  }
  if (block.type === "heading") {
    return (
      <h2 className={`${display} ${follow} max-w-5xl text-5xl leading-[0.92] tracking-wide sm:text-7xl${weight(block)}`}>
        <PitchText text={block.text} />
      </h2>
    );
  }
  if (block.type === "heading2") {
    return (
      <h3 className={`${display} ${follow} flex max-w-full items-start gap-3 text-3xl leading-[0.9] tracking-wide sm:text-4xl lg:text-5xl${weight(block)}`}>
        <span aria-hidden="true" className="h-[1lh] w-0.5 shrink-0 bg-[#CFFF81]" />
        <span className="min-w-0 break-words">
          <PitchText text={block.text} />
        </span>
      </h3>
    );
  }
  if (block.type === "heading3") {
    return (
      <h4 className={`${follow} flex max-w-5xl items-start gap-4 ${noFollow ? "pl-1" : "pl-8 sm:pl-12"} text-3xl leading-snug tracking-wide sm:text-4xl lg:text-5xl${weight(block)}`}>
        <span aria-hidden="true" className="mt-[0.45em] h-[0.28em] w-[0.28em] shrink-0 rounded-full bg-[#CFFF81]" />
        <span>
          <PitchText text={block.text} />
        </span>
      </h4>
    );
  }
  if (block.type === "kicker") {
    return (
      <p className={`${noFollow ? "" : "mt-4 "}text-xs font-bold uppercase tracking-[0.28em] text-[#CFFF81] sm:text-sm`}>
        <PitchText text={block.text} />
      </p>
    );
  }
  if (block.type === "line") {
    const cycle = block.text.includes("PLANT AGAIN");
    return (
      <p
        className={`${display} ${noFollow ? "" : "mt-8 "}text-[#CFFF81]${weight(block)} ${
          cycle
            ? "max-w-none text-[clamp(1.35rem,2.35vw,3rem)] leading-none tracking-wide max-lg:whitespace-normal lg:whitespace-nowrap"
            : footer
              ? "max-w-3xl text-2xl leading-tight tracking-wide sm:text-3xl"
              : "max-w-5xl text-3xl leading-tight tracking-wide sm:text-5xl"
        }`}
      >
        <PitchText text={block.text} />
      </p>
    );
  }
  if (block.type === "paragraph") {
    return (
      <p
        className={`${footer ? "" : follow} ${
          noFollow
            ? "max-w-4xl text-base font-medium leading-snug sm:text-xl lg:text-2xl"
            : `max-w-3xl text-base sm:text-lg ${indented ? "pl-4 leading-snug" : "leading-relaxed"}`
        }${weight(block)} ${block.rule ? "flex items-start gap-3" : ""}`}
      >
        {block.rule ? <span aria-hidden="true" className="h-[1lh] w-0.5 shrink-0 bg-[#CFFF81]" /> : null}
        {block.rule ? (
          <span className="min-w-0">
            <PitchText text={block.text} />
          </span>
        ) : (
          <PitchText text={block.text} />
        )}
      </p>
    );
  }
  if (block.type === "divider") {
    return (
      <div className={noFollow ? "" : "mt-8"}>
        <hr className="m-0 h-px w-full max-w-5xl border-0 bg-[#CFFF81]" />
      </div>
    );
  }
  if (block.type === "image") {
    return (
      <img
        src={block.src}
        alt={block.alt}
        className="mt-10 w-full"
        style={{ width: `${resolvePagePhotoWidth(block.width)}%` }}
      />
    );
  }
  if (block.type === "video") {
    const height = clampPageVideoHeight(block.height);
    return (
      <div
        className="relative mt-10"
        style={{
          width: `${resolvePagePhotoWidth(block.width)}%`,
          ...(height ? { aspectRatio: `100 / ${height}` } : {}),
        }}
      >
        {height ? (
          <div className="absolute inset-0">
            <PitchInsetVideo src={block.src} label={block.alt} fill />
          </div>
        ) : (
          <PitchInsetVideo src={block.src} label={block.alt} />
        )}
      </div>
    );
  }
  if (block.type === "list") {
    const hasMedia = Boolean(block.itemMedia?.some((media) => Boolean(media?.src)));
    return (
      <ul
        className={`mt-6 ${
          hasMedia
            ? "max-w-5xl space-y-3.5 text-base leading-snug sm:text-xl lg:text-2xl"
            : "max-w-3xl space-y-2 text-base leading-relaxed sm:text-lg"
        }`}
      >
        {block.items.map((item, index) => {
          const media = block.itemMedia?.[index];
          if (!media?.src) {
            return (
              <li key={`${index}-${item}`} className="border-l-2 border-[#CFFF81] pl-4">
                <PitchText text={item} />
              </li>
            );
          }
          const copy = (
            <span className="min-w-0 flex-1 border-l-2 border-[#CFFF81] pl-4 font-medium [text-shadow:0_2px_14px_rgba(0,0,0,0.85),0_1px_3px_rgba(0,0,0,0.9)]">
              <PitchText text={item} />
            </span>
          );
          return (
            <li
              key={`${index}-${item}`}
              className="flex max-w-5xl items-start gap-4 sm:gap-7"
            >
              {media.side === "right" ? (
                <>
                  {copy}
                  <InlinePitchImage src={media.src} alt={media.alt ?? ""} width={media.width} height={media.height} video={media.video === true} />
                </>
              ) : (
                <>
                  <InlinePitchImage src={media.src} alt={media.alt ?? ""} width={media.width} height={media.height} video={media.video === true} />
                  {copy}
                </>
              )}
            </li>
          );
        })}
      </ul>
    );
  }
  return (
    <div className="mt-8 max-w-5xl overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm sm:text-base">
        <thead>
          <tr>
            {block.headers.map((header) => (
              <th key={header} className="border-b border-[#CFFF81] py-3 pr-6 font-bold uppercase tracking-[0.14em] text-[#CFFF81]">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row) => (
            <tr key={row.join("|")} className="align-top">
              {row.map((cell, index) => (
                <td
                  key={cell}
                  className={`border-b border-white/15 py-4 pr-6 leading-relaxed ${index === 0 ? "text-[#CFFF81]" : ""}`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function PitchDeck({
  slides,
  displayClass,
  monoClass,
  anchorId = "sobeca-top",
}: {
  slides: PitchSlide[];
  displayClass: string;
  monoClass: string;
  anchorId?: string;
}) {
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const layers = Array.from(root.querySelectorAll<HTMLElement>("[data-parallax]"));
    let frame = 0;

    const update = () => {
      frame = 0;
      const viewH = window.innerHeight;
      for (const layer of layers) {
        const section = layer.parentElement;
        if (!section) continue;
        const rect = section.getBoundingClientRect();
        const progress = (viewH - rect.top) / (viewH + rect.height);
        const shift = (progress - 0.5) * viewH * 0.18;
        layer.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0) scale(1.12)`;
      }
    };

    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <main id={anchorId} ref={rootRef} className={`${monoClass} bg-black text-white`}>
      <style>{`
        @keyframes pitch-rise {
          from { opacity: 0; transform: translateY(18px); }
          to { opacity: 1; transform: none; }
        }
        .pitch-rise { animation: pitch-rise 0.9s ease both; }
        @media (prefers-reduced-motion: reduce) {
          .pitch-rise { animation: none; }
          [data-parallax] { transform: none !important; }
        }
      `}</style>
      {slides.map((slide, index) => {
        const tint = OVERLAYS[index % OVERLAYS.length];
        const tintOpacity = typeof slide.wash === "number" ? slide.wash : slide.id === "invitation" ? 0.38 : 0.72;
        const closing = slide.id === "title" ? null : closingProse(slide.blocks);
        return (
          <section key={slide.id} className="relative min-h-[100dvh] w-full overflow-hidden">
            {slide.video ? (
              <video
                data-parallax
                key={slide.video}
                src={slide.video}
                poster={slide.image}
                className="absolute left-0 top-[-12%] h-[130%] w-full object-cover will-change-transform"
                muted
                playsInline
                autoPlay
                loop
                preload="metadata"
                aria-label={slide.imageAlt}
              />
            ) : (
              <img
                data-parallax
                src={slide.image}
                alt={slide.imageAlt}
                className="absolute left-0 top-[-12%] h-[130%] w-full object-cover will-change-transform"
              />
            )}
            <div
              className="absolute inset-0 mix-blend-multiply"
              style={{ backgroundColor: tint, opacity: tintOpacity }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/55 to-black/35" />
            <div
              className={`relative z-10 flex w-full flex-col px-6 py-16 sm:px-12 sm:py-20 lg:px-16 ${
                slide.id === "title" ? "min-h-[100dvh] justify-between" : ""
              }`}
              style={{ color: slide.copyColor || "#FFFFFF" }}
            >
              <div>
                <a
                  href={`#${anchorId}`}
                  aria-label="Back to top"
                  className="pitch-rise mb-10 inline-block"
                  onClick={(event) => {
                    event.preventDefault();
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  <img src="/sobeca-song-garden/logo.png" alt="Crowdsource Choir" className="h-10 w-auto sm:h-12" />
                </a>
                {(slide.id === "title" ? slide.blocks.filter((block) => block.type === "title" || block.type === "kicker") : slide.blocks).map(
                  (block, blockIndex, blocks) => (
                    <div key={`${slide.id}-${blockIndex}`} className="pitch-rise" style={{ animationDelay: `${blockIndex * 70}ms` }}>
                      {closing && blockIndex === closing.index ? (
                        <>
                          {closing.before ? (
                            <p className="mt-5 max-w-3xl text-base leading-relaxed sm:text-lg">{closing.before}</p>
                          ) : null}
                          <ClosingLine text={closing.last} display={displayClass} />
                        </>
                      ) : (
                        <Block
                          block={block}
                          display={displayClass}
                          previous={blocks[blockIndex - 1]?.type}
                          indented={paragraphDrawsIndent(slide.blocks, slide.blocks.indexOf(block))}
                          grouped={block.type === "paragraph" && paragraphIndentChoice(slide.blocks, slide.blocks.indexOf(block))}
                        />
                      )}
                    </div>
                  ),
                )}
              </div>
              {slide.id === "title" ? (
                <div className="max-w-3xl pb-4">
                  {slide.blocks
                    .filter((block) => block.type === "line" || block.type === "paragraph" || block.type === "heading2" || block.type === "heading3")
                    .map((block, blockIndex, blocks) => (
                      <div key={`${slide.id}-foot-${blockIndex}`} className="pitch-rise" style={{ animationDelay: `${200 + blockIndex * 80}ms` }}>
                        <Block
                          block={block}
                          display={displayClass}
                          footer
                          previous={blocks[blockIndex - 1]?.type}
                          indented={paragraphDrawsIndent(slide.blocks, slide.blocks.indexOf(block))}
                          grouped={block.type === "paragraph" && paragraphIndentChoice(slide.blocks, slide.blocks.indexOf(block))}
                        />
                      </div>
                    ))}
                </div>
              ) : null}
            </div>
          </section>
        );
      })}
    </main>
  );
}
