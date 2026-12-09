"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import type { CopyBlock, ListItemMedia, PitchSlide } from "@/app/sobeca-song-garden/content";
import { InlineMediaRow, InlinePitchImage } from "@/components/pitch/InlinePitchImage";
import { PitchText } from "@/components/pitch/PitchText";
import { SlideBackground } from "@/components/pitch/SlideBackground";
import { pitchFollowMargin } from "@/lib/pitches/block-space";
import { paragraphDrawsIndent, paragraphIndentChoice } from "@/lib/pitches/section-indent";
import { plainPitchText } from "@/lib/pitches/rich-text";
import { columnSplitIndex, displayFitScale, evenFitScale, shouldScrollCopy, shouldSplitCopy } from "@/lib/pitches/fit-copy";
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
import {
  CROWDSOURCE_CHOIR_LOGO,
  type PitchLogo,
} from "@/lib/pitches/logo-library";
import { copySteps, nextPresentStep, pinnedLine, punchCopy, slideGesture, type SlideGesture } from "@/lib/pitches/slideshow";

const OVERLAYS = ["#CFFF81", "#FF2D95", "#C026D3"] as const;

// Injected as HTML so the browser's CSS parser cannot hydrate-mismatch the text node.
const DECK_CSS = `
@keyframes photo-in-next {
  from { opacity: 0.35; transform: scale(1.18) translate3d(4%, 1%, 0); }
  to { opacity: 1; transform: scale(1.05) translate3d(0, 0, 0); }
}
@keyframes photo-in-prev {
  from { opacity: 0.35; transform: scale(1.18) translate3d(-4%, 1%, 0); }
  to { opacity: 1; transform: scale(1.05) translate3d(0, 0, 0); }
}
@keyframes copy-in {
  from { opacity: 0; transform: translate3d(0, 42px, 0); filter: blur(8px); }
  to { opacity: 1; transform: none; filter: none; }
}
@keyframes photo-out-next {
  to { opacity: 0; transform: scale(1.02) translate3d(-6%, 0, 0); }
}
@keyframes photo-out-prev {
  to { opacity: 0; transform: scale(1.02) translate3d(6%, 0, 0); }
}
@keyframes wash-in {
  from { opacity: 0; }
  to { opacity: var(--wash); }
}
@keyframes rule-in {
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
}
.slide-photo { animation: photo-in-next 1.25s cubic-bezier(0.16, 1, 0.3, 1) both; }
.slide-out { animation: photo-out-next 0.8s cubic-bezier(0.4, 0, 0.2, 1) both; }
[data-direction="prev"] .slide-out { animation-name: photo-out-prev; }
[data-direction="prev"] .slide-photo { animation-name: photo-in-prev; }
.slide-wash { animation: wash-in 0.9s ease both; }
.slide-line { animation: copy-in 0.95s cubic-bezier(0.16, 1, 0.3, 1) both; }
.slide-rule { transform-origin: left center; animation: rule-in 0.8s 0.28s cubic-bezier(0.16, 1, 0.3, 1) both; }
@keyframes punch-in {
  from { opacity: 0; transform: translate3d(0, 36px, 0); filter: blur(6px); }
  to { opacity: 1; transform: none; filter: none; }
}
.punch-in { animation: punch-in 0.75s cubic-bezier(0.16, 1, 0.3, 1) both; }
.deck-still .punch-in { animation: none; }
.deck-still .slide-photo,
.deck-still .slide-out,
.deck-still .slide-wash,
.deck-still .slide-line,
.deck-still .slide-rule { animation: none; }
@media (prefers-reduced-motion: reduce) {
  .slide-photo, .slide-out, .slide-wash, .slide-line, .slide-rule, .punch-in { animation: none; }
}
`;

function weight(block: { bold?: boolean }): string {
  return block.bold ? " font-bold" : "";
}

function blockOuterFollow(
  block: CopyBlock,
  previous: CopyBlock["type"] | undefined,
  footer: boolean,
  grouped: boolean,
): string {
  if ("image" in block && block.image) {
    return previous ? "mt-3.5" : "";
  }
  if (block.type === "kicker") return "mt-6";
  if (block.type === "line") return "mt-6 sm:mt-8";
  return pitchFollowMargin(block.type, previous, footer, grouped);
}

function Block({
  block,
  display,
  footer = false,
  previous,
  indented = false,
  grouped = false,
  noFollow = false,
  compactHeading = false,
}: {
  block: CopyBlock;
  display: string;
  footer?: boolean;
  previous?: CopyBlock["type"];
  /** Left padding so the line lines up with the header text. */
  indented?: boolean;
  /** Keep this paragraph with the header, including when a lime bar supplies the offset. */
  grouped?: boolean;
  /** Omit top margin when an outer inline-media row already supplies spacing. */
  noFollow?: boolean;
  /** Slightly tighter heading size when 3+ inline story cards share the slide. */
  compactHeading?: boolean;
}) {
  const outerFollow = noFollow ? "" : blockOuterFollow(block, previous, footer, grouped);
  if ("image" in block && block.image) {
    return (
      <InlineMediaRow
        src={block.image}
        alt={block.imageAlt ?? ""}
        side={block.imageSide}
        follow={outerFollow}
      >
        <Block
          block={{ ...block, image: undefined, imageAlt: undefined, imageSide: undefined }}
          display={display}
          footer={footer}
          previous={previous}
          indented={indented}
          grouped={grouped}
          noFollow
          compactHeading={compactHeading}
        />
      </InlineMediaRow>
    );
  }
  const follow = noFollow ? "" : pitchFollowMargin(block.type, previous, footer, grouped);
  if (block.type === "title") {
    return (
      <h1 className={`${display} max-w-5xl break-words text-5xl uppercase leading-[0.84] tracking-wide [overflow-wrap:anywhere] sm:text-8xl lg:text-9xl${weight(block)}`}>
        <PitchText text={block.text} />
      </h1>
    );
  }
  if (block.type === "heading") {
    return (
      <h2
        className={`${display} max-w-5xl break-words text-4xl uppercase leading-[0.86] tracking-wide [overflow-wrap:anywhere] ${
          compactHeading ? "sm:text-6xl lg:text-7xl" : "sm:text-7xl lg:text-8xl"
        }${weight(block)}`}
      >
        <PitchText text={block.text} />
      </h2>
    );
  }
  if (block.type === "heading2") {
    return (
      <h3
        className={`${display} ${follow} flex max-w-4xl items-start gap-3 text-2xl leading-[0.9] tracking-wide ${
          compactHeading ? "sm:text-3xl lg:text-4xl" : "sm:text-4xl lg:text-5xl"
        }${weight(block)}`}
      >
        <span aria-hidden="true" className="h-[1lh] w-0.5 shrink-0 bg-[#CFFF81]" />
        <span className="min-w-0 break-words [overflow-wrap:anywhere]">
          <PitchText text={block.text} />
        </span>
      </h3>
    );
  }
  if (block.type === "heading3") {
    return (
      <h4 className={`${follow} flex max-w-5xl items-start gap-3 ${noFollow ? "pl-1" : "pl-1 sm:pl-12"} text-2xl leading-snug tracking-wide sm:gap-4 sm:text-4xl lg:text-5xl${weight(block)}`}>
        <span aria-hidden="true" className="mt-[0.45em] h-[0.28em] w-[0.28em] shrink-0 rounded-full bg-[#CFFF81]" />
        <span className="min-w-0 break-words [overflow-wrap:anywhere]">
          <PitchText text={block.text} />
        </span>
      </h4>
    );
  }
  if (block.type === "kicker") {
    return (
      <p className={`${noFollow ? "" : "mt-6 "}text-xs font-semibold uppercase tracking-[0.28em] text-[#CFFF81] sm:text-sm${weight(block)}`}>
        <PitchText text={block.text} />
      </p>
    );
  }
  if (block.type === "line") {
    return (
      <p className={`${display} ${noFollow ? "" : "mt-6 sm:mt-8 "}max-w-4xl break-words text-2xl uppercase leading-[0.92] text-[#CFFF81] sm:text-5xl${weight(block)}`}>
        <PitchText text={block.text} />
      </p>
    );
  }
  if (block.type === "paragraph") {
    return (
      <p
        className={`max-w-none break-words text-[15px] ${
          noFollow
            ? "font-medium leading-snug sm:max-w-4xl sm:text-xl lg:text-2xl"
            : `sm:max-w-3xl sm:text-lg ${indented ? "pl-4 leading-snug" : "leading-relaxed"}`
        }${weight(block)} ${block.rule ? "flex items-start gap-3" : ""} ${footer ? "text-white/85" : follow}`}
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
  if (block.type === "image") {
    return <img src={block.src} alt={block.alt} className="mt-8 w-full max-w-4xl" />;
  }
  if (block.type === "list") {
    const hasMedia = Boolean(block.itemMedia?.some((media) => Boolean(media?.src)));
    return (
      <ul
        className={`mt-5 max-w-none ${
          hasMedia
            ? "space-y-3.5 sm:max-w-5xl sm:text-xl lg:text-2xl leading-snug"
            : "space-y-2 sm:max-w-3xl sm:text-lg leading-relaxed"
        } text-[15px] sm:mt-6`}
      >
        {block.items.map((item, index) => {
          const media = block.itemMedia?.[index];
          if (!media?.src) {
            return (
              <li key={`${index}-${item}`} className="border-l-2 border-[#CFFF81] pl-4 [overflow-wrap:anywhere]">
                <PitchText text={item} />
              </li>
            );
          }
          const copy = (
            <span className="min-w-0 border-l-2 border-[#CFFF81] pl-4 font-medium [text-shadow:0_2px_14px_rgba(0,0,0,0.85),0_1px_3px_rgba(0,0,0,0.9)] [overflow-wrap:anywhere]">
              <PitchText text={item} />
            </span>
          );
          return (
            <li
              key={`${index}-${item}`}
              className={
                media.side === "right"
                  ? "grid max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:gap-7"
                  : "flex max-w-5xl items-center gap-4 sm:gap-7"
              }
            >
              {media.side === "right" ? (
                <>
                  {copy}
                  <InlinePitchImage src={media.src} alt={media.alt ?? ""} />
                </>
              ) : (
                <>
                  <InlinePitchImage src={media.src} alt={media.alt ?? ""} />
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
    <div className="mt-6 max-w-5xl overflow-x-auto">
      <table className="w-full min-w-[36rem] border-collapse text-left text-sm sm:text-base">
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
          {block.rows.map((row, rowIndex) => (
            <tr key={`${rowIndex}-${row.join("|")}`} className="align-top">
              {row.map((cell, index) => (
                <td
                  key={`${rowIndex}-${index}`}
                  className={`border-b border-white/15 py-3 pr-6 leading-relaxed ${index === 0 ? "text-[#CFFF81]" : ""}`}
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

function countSlideInlineMedia(blocks: CopyBlock[]): number {
  let count = 0;
  for (const block of blocks) {
    if ("image" in block && block.image) count += 1;
    else if (block.type === "list" && block.itemMedia) {
      count += block.itemMedia.filter((media) => Boolean(media?.src)).length;
    }
  }
  return count;
}

function FitCopy({
  slide,
  display,
  arrived,
  color,
  onSplit,
}: {
  slide: PitchSlide;
  display: string;
  arrived: number | null;
  color?: string;
  onSplit: (split: boolean) => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const onSplitRef = useRef(onSplit);
  onSplitRef.current = onSplit;
  const [columns, setColumns] = useState<number | null>(null);
  const slideKey = `${slide.id}:${slide.blocks
    .map((block) => {
      if ("text" in block) {
        return `${block.type}${block.text.length}:${block.image ?? ""}:${block.imageSide ?? ""}`;
      }
      if (block.type === "list") {
        const mediaKey = (block.itemMedia ?? [])
          .map((media) => (media ? `${media.src}@${media.side ?? "l"}` : ""))
          .join(",");
        return `list${block.items.join("").length}:${mediaKey}`;
      }
      if (block.type === "table") return `table${block.rows.length}`;
      return `img:${block.src}`;
    })
    .join(".")}`;

  useLayoutEffect(() => {
    const frame = frameRef.current;
    const stack = stackRef.current;
    const measure = measureRef.current;
    const box = boxRef.current;
    if (!frame || !stack || !measure || !box) return;

    const apply = () => {
      if (!frame.isConnected || !stack.isConnected || !measure.isConnected || !box.isConnected) return;
      const width = frame.clientWidth;
      const height = frame.clientHeight;
      // Stepped reveals only show part of the body. Splitting from the full slide
      // parks late steps in an empty right column and looks like a tiny text window.
      const stepping = arrived !== null;
      const stackScale = evenFitScale(width, height, stack.scrollWidth, stack.scrollHeight);
      const wantSplit = !stepping && shouldSplitCopy(stackScale, width, height);
      const nodes = Array.from(stack.querySelectorAll<HTMLElement>("[data-copy-block]"));
      const cut = columnSplitIndex(
        nodes.map((node) => node.offsetHeight),
        nodes.map((node) => node.dataset.copyType ?? "")
      );
      const next = wantSplit && cut < nodes.length ? cut : null;
      if (columns !== next) {
        setColumns(next);
        return;
      }
      onSplitRef.current(columns !== null);
      const fitted = columns === null ? box : measure;
      const rawScale = evenFitScale(width, height, fitted.scrollWidth, fitted.scrollHeight);
      const fitOptions = countSlideInlineMedia(slide.blocks) > 0 ? { hasInlineMedia: true } : undefined;
      const scale = displayFitScale(rawScale, width, height, fitOptions);
      const scroll = shouldScrollCopy(rawScale, width, height, fitOptions);
      box.style.transformOrigin = "top left";
      box.style.transform = scale < 0.999 ? `scale(${scale})` : "none";
      box.style.width = "100%";
      frame.style.overflowX = "hidden";
      frame.style.overflowY = scroll ? "auto" : "hidden";
      frame.style.overscrollBehavior = scroll ? "contain" : "auto";
      frame.dataset.copyScroll = scroll ? "1" : "0";
    };

    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(frame);
    const fonts = document.fonts?.ready.then(apply);
    return () => {
      observer.disconnect();
      void fonts;
    };
  }, [slideKey, columns, arrived]);

  return (
    <div ref={frameRef} data-slide-copy data-copy-layout={columns === null ? "stack" : "split"} className="relative min-h-0 min-w-0 flex-1 overflow-hidden" style={{ color }}>
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-0 overflow-hidden">
        <div ref={stackRef} className="w-full overflow-hidden">
          <SlideCopy slide={slide} display={display} arrived={null} columns={null} measure />
        </div>
        <div ref={measureRef} className="w-full overflow-hidden">
          <SlideCopy slide={slide} display={display} arrived={null} columns={columns} measure />
        </div>
      </div>
      <div ref={boxRef} className="w-full">
        <SlideCopy slide={slide} display={display} arrived={arrived} columns={columns} />
      </div>
    </div>
  );
}

function steppedBlock(block: CopyBlock, blockIndex: number, visible: Set<string> | null): CopyBlock | null {
  if (!visible) return block;
  if (block.type === "list") {
    const keptItems: string[] = [];
    const keptMedia: Array<ListItemMedia | null> = [];
    block.items.forEach((item, itemIndex) => {
      if (item.trim() && visible.has(`${blockIndex}:i${itemIndex}`)) {
        keptItems.push(item);
        keptMedia.push(block.itemMedia?.[itemIndex] ?? null);
      }
    });
    if (!keptItems.length) return null;
    return keptMedia.some((media) => Boolean(media?.src))
      ? { type: "list", items: keptItems, itemMedia: keptMedia }
      : { type: "list", items: keptItems };
  }
  if (block.type === "table") {
    const rows = block.rows.filter((_, rowIndex) => visible.has(`${blockIndex}:r${rowIndex}`));
    return rows.length ? { ...block, rows } : null;
  }
  return visible.has(String(blockIndex)) ? block : null;
}

function openingCount(blocks: CopyBlock[]): number {
  let index = 0;
  while (blocks[index]?.type === "kicker") index += 1;
  if (blocks[index]?.type === "title" || blocks[index]?.type === "heading") index += 1;
  return index;
}

function SlideCopy({
  slide,
  display,
  arrived,
  columns,
  measure = false,
}: {
  slide: PitchSlide;
  display: string;
  arrived: number | null;
  /** Body blocks kept in the left column. Null keeps the poster stack. */
  columns: number | null;
  measure?: boolean;
}) {
  const visible =
    arrived === null
      ? null
      : new Set(
          copySteps(slide.blocks)
            .slice(0, arrived)
            .map((step) =>
              typeof step.itemIndex === "number"
                ? `${step.blockIndex}:i${step.itemIndex}`
                : typeof step.rowIndex === "number"
                  ? `${step.blockIndex}:r${step.rowIndex}`
                  : String(step.blockIndex),
            ),
        );
  const pinned = pinnedLine(slide)?.index;
  const flow = slide.blocks.map((_, index) => index).filter((index) => index !== pinned);
  const opening = openingCount(flow.map((index) => slide.blocks[index]));
  const title = flow.slice(0, opening);
  const body = flow.slice(opening);
  const compactHeading = countSlideInlineMedia(slide.blocks) >= 3;

  function hasInlineMedia(block: CopyBlock): boolean {
    if ("image" in block && Boolean(block.image)) return true;
    if (block.type === "list" && block.itemMedia?.some((media) => Boolean(media?.src))) return true;
    return false;
  }

  function renderBlock(blockIndex: number, previous: CopyBlock["type"] | undefined, bodyIndex: number | null) {
    const shown = steppedBlock(slide.blocks[blockIndex], blockIndex, visible);
    if (!shown) return null;
    return (
      <div
        key={`${slide.id}-${blockIndex}`}
        className={measure ? undefined : "slide-line"}
        style={measure ? undefined : { animationDelay: `${140 + blockIndex * 90}ms` }}
        data-copy-block={bodyIndex === null ? undefined : ""}
        data-copy-type={bodyIndex === null ? undefined : hasInlineMedia(shown) ? "inline-image" : shown.type}
      >
        <Block
          block={shown}
          display={display}
          previous={previous}
          indented={paragraphDrawsIndent(slide.blocks, blockIndex)}
          grouped={shown.type === "paragraph" && paragraphIndentChoice(slide.blocks, blockIndex)}
          compactHeading={compactHeading}
        />
      </div>
    );
  }

  function renderRun(indexes: number[], firstPrevious: CopyBlock["type"] | undefined, measured: boolean) {
    const out: ReactNode[] = [];
    let cursor = 0;
    while (cursor < indexes.length) {
      const blockIndex = indexes[cursor]!;
      const raw = slide.blocks[blockIndex];
      const previous = cursor === 0 ? firstPrevious : slide.blocks[indexes[cursor - 1]!]?.type;
      // Group a Heading 2 / Heading 3 that carries an inline supporting image with its indented paragraphs.
      if (raw && (raw.type === "heading2" || raw.type === "heading3") && raw.image) {
        const childIndexes: number[] = [];
        let scan = cursor + 1;
        while (scan < indexes.length) {
          const nextBlockIndex = indexes[scan]!;
          const nextRaw = slide.blocks[nextBlockIndex];
          if (
            nextRaw?.type === "paragraph" &&
            !nextRaw.image &&
            paragraphDrawsIndent(slide.blocks, nextBlockIndex)
          ) {
            childIndexes.push(nextBlockIndex);
            scan += 1;
          } else {
            break;
          }
        }
        if (childIndexes.length > 0) {
          const shownHeading = steppedBlock(raw, blockIndex, visible);
          const shownChildren = childIndexes
            .map((childIdx, offset): { childIdx: number; shown: CopyBlock | null; prevType: CopyBlock["type"] | undefined } => ({
              childIdx,
              shown: steppedBlock(slide.blocks[childIdx]!, childIdx, visible),
              prevType: offset === 0 ? raw.type : slide.blocks[childIndexes[offset - 1]!]?.type,
            }))
            .filter((entry): entry is { childIdx: number; shown: CopyBlock; prevType: CopyBlock["type"] | undefined } => entry.shown !== null);
          if (shownHeading && "text" in shownHeading) {
            const groupFollow = previous ? "mt-3.5 sm:mt-4" : "";
            out.push(
              <div
                key={`${slide.id}-${blockIndex}-group`}
                className={measure ? undefined : "slide-line"}
                style={measure ? undefined : { animationDelay: `${140 + blockIndex * 90}ms` }}
                data-copy-block={measured ? "" : undefined}
                data-copy-type={measured ? "inline-image" : undefined}
              >
                <InlineMediaRow
                  src={raw.image}
                  alt={raw.imageAlt ?? ""}
                  side={raw.imageSide}
                  follow={groupFollow}
                >
                  <Block
                    block={{ ...shownHeading, image: undefined, imageAlt: undefined, imageSide: undefined }}
                    display={display}
                    previous={previous}
                    noFollow
                    compactHeading={compactHeading}
                  />
                  {shownChildren.map(({ childIdx, shown, prevType }) => (
                    <div
                      key={`${slide.id}-${childIdx}`}
                      className={measure ? undefined : "slide-line"}
                      style={measure ? undefined : { animationDelay: `${140 + childIdx * 90}ms` }}
                    >
                      <Block
                        block={shown}
                        display={display}
                        previous={prevType}
                        indented={paragraphDrawsIndent(slide.blocks, childIdx)}
                        grouped={shown.type === "paragraph" && paragraphIndentChoice(slide.blocks, childIdx)}
                      />
                    </div>
                  ))}
                </InlineMediaRow>
              </div>
            );
          }
          cursor = scan;
          continue;
        }
      }
      out.push(renderBlock(blockIndex, previous, measured ? cursor : null));
      cursor += 1;
    }
    return out;
  }

  const titlePrevious = undefined;
  if (columns === null) {
    return (
      <div>
        {renderRun(title, titlePrevious, false)}
        {renderRun(body, slide.blocks[title[title.length - 1]]?.type, measure)}
      </div>
    );
  }

  const left = body.slice(0, columns);
  const right = body.slice(columns);
  return (
    <div>
      {renderRun(title, titlePrevious, false)}
      <div className="mt-6 grid grid-cols-2 items-start gap-x-6 sm:gap-x-14">
        <div className="min-w-0">{renderRun(left, slide.blocks[title[title.length - 1]]?.type, measure)}</div>
        <div className="min-w-0">{renderRun(right, undefined, false)}</div>
      </div>
    </div>
  );
}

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
  const [direction, setDirection] = useState<Exclude<SlideGesture, "none">>("next");
  const [motion, setMotion] = useState(true);
  const [presentMode, setPresentMode] = useState<PresentMode>("off");
  const [playNote, setPlayNote] = useState<string | null>(null);
  const presentModeRef = useRef<PresentMode>("off");
  const shown = useRef(0);
  const indexRef = useRef(0);
  const revealedRef = useRef(false);
  const arrivedRef = useRef(0);
  const slidesRef = useRef(slides);
  slidesRef.current = slides;
  const presenting = presentMode !== "off";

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
      gesture,
    );
    if (next.index !== current && gesture !== "none") setDirection(gesture === "prev" ? "prev" : "next");
    indexRef.current = next.index;
    revealedRef.current = next.revealed;
    arrivedRef.current = next.arrived;
    setIndex(next.index);
    setRevealed(next.revealed);
    setArrived(next.arrived);
  }, []);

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
  }, [go, setPresent]);

  useEffect(() => {
    const sync = () => {
      const root = rootRef.current;
      if (!root) return;
      if (isDeckFullscreen(root)) {
        setPresent("fullscreen");
        setPlayNote(null);
        return;
      }
      // Leaving monitor fullscreen returns to windowed present, not a full stop.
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
      const copy = (event.target as HTMLElement | null)?.closest("[data-slide-copy]");
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (copy instanceof HTMLElement && copy.scrollHeight > copy.clientHeight + 4) {
        const atStart = copy.scrollTop <= 2;
        const atEnd = copy.scrollTop + copy.clientHeight >= copy.scrollHeight - 2;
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

  const slide = slides[index];
  const [copySplit, setCopySplit] = useState(false);
  const [splitSlideId, setSplitSlideId] = useState(slide?.id ?? "");
  if (slide && splitSlideId !== slide.id) {
    setSplitSlideId(slide.id);
    setCopySplit(false);
  }
  if (!slide) return null;
  const pinned = pinnedLine(slide);
  const punchText = punchCopy(slide.blocks, slide.bottom)?.text ?? null;
  const punch = punchText && pinned && plainPitchText(punchText).trim() === pinned.text ? null : punchText;
  const footers = (pinned ? 1 : 0) + (revealed && punch ? 1 : 0);
  const tint = OVERLAYS[index % OVERLAYS.length];
  const wash = typeof slide.wash === "number" ? slide.wash : 0.45;

  async function stopPresenting() {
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
  }

  /** Play stays in the browser window so Meet/Zoom window-share still shows other apps. */
  function play() {
    if (presentModeRef.current !== "off") {
      void stopPresenting();
      return;
    }
    const coarse = prefersImmersiveFallback();
    const started = startWindowedPresent({ coarsePointer: coarse });
    setPresent(started.mode);
    setPlayNote(started.note);
    if (coarse) nudgeMobileChrome();
  }

  async function toggleMonitorFullscreen() {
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
  }

  function onPointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    startRef.current = {
      x: event.clientX,
      y: event.clientY,
      interactive: Boolean(target?.closest("button, a, input, textarea, label")),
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
      }),
    );
  }

  return (
    <main
      ref={rootRef}
      className={`${monoClass} fixed inset-0 z-10 cursor-pointer overflow-hidden bg-black text-white ${motion ? "" : "deck-still"}`}
      data-direction={direction}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        startRef.current = null;
      }}
    >
      <style dangerouslySetInnerHTML={{ __html: DECK_CSS }} />

      <div key={`${slide.id}-photo`} className="slide-photo absolute inset-0">
        <SlideBackground slide={slide} className="h-full w-full" />
      </div>
      {outgoing !== null && slides[outgoing] ? (
        <div className="slide-out absolute inset-0">
          <SlideBackground slide={slides[outgoing]} className="h-full w-full" decorative />
        </div>
      ) : null}
      <div
        key={`${slide.id}-wash`}
        className="slide-wash absolute inset-0 mix-blend-multiply"
        style={{ backgroundColor: tint, ["--wash" as string]: wash, opacity: wash }}
      />
      <div
        className={`absolute inset-0 bg-gradient-to-r ${
          copySplit ? "from-black/90 via-black/72 to-black/55" : "from-black/80 via-black/35 to-transparent"
        }`}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/25" />
      <div className="slide-rule absolute left-0 top-0 h-1 w-full bg-[#CFFF81]" />

      <div
        className={`relative z-10 flex h-full min-w-0 flex-col px-4 ${
          coBranded ? "pt-9 sm:pt-10" : "pt-6 sm:pt-10"
        } sm:px-24 ${footers > 1 ? "pb-56 sm:pb-64" : footers === 1 ? "pb-40 sm:pb-48" : "pb-24 sm:pb-28"}`}
      >
        <div className="mb-6 flex items-center justify-between gap-4">
          <img
            src={activeLogo.src}
            alt={activeLogo.alt}
            className={
              coBranded
                ? `slide-line h-14 w-auto max-w-[54vw] object-contain object-left sm:h-20 lg:h-24 ${
                    activeLogo.tone === "light" ? "drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]" : ""
                  }`
                : "slide-line h-9 w-auto sm:h-11"
            }
          />
          {(() => {
            const buttonBox = coBranded ? "h-5 w-5" : "h-10 w-10";
            const iconBox = coBranded ? "h-4 w-4" : "h-5 w-5";
            const controls = (
              <>
                {presenting ? (
                  <>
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
                )}
              </>
            );
            return coBranded ? (
              <div className="relative flex shrink-0 items-center">
                <div className="absolute bottom-full right-0 -mr-1 mb-1.5 flex items-center gap-1 whitespace-nowrap sm:mb-2">
                  {controls}
                </div>
                <img
                  src={CROWDSOURCE_CHOIR_LOGO.src}
                  alt={CROWDSOURCE_CHOIR_LOGO.alt}
                  className="slide-line h-8 w-auto drop-shadow-[0_1px_6px_rgba(0,0,0,0.7)] sm:h-11"
                />
              </div>
            ) : (
              <div className="flex shrink-0 items-center gap-1 sm:gap-2">{controls}</div>
            );
          })()}
        </div>
        <FitCopy
          slide={slide}
          display={displayClass}
          arrived={slide.reveal === "steps" ? arrived : null}
          color={slide.copyColor || "#FFFFFF"}
          onSplit={(split) => setCopySplit((current) => (current === split ? current : split))}
        />
      </div>

      {pinned || (revealed && punch) ? (
        <div className="pointer-events-none absolute bottom-16 left-6 right-6 z-20 flex max-w-4xl flex-col gap-4 sm:bottom-20 sm:left-24 sm:right-24">
          {revealed && punch ? (
            <p
              key={`${slide.id}-punch`}
              className={`${displayClass} punch-in text-2xl uppercase leading-[0.95] text-[#CFFF81] sm:text-4xl`}
            >
              <PitchText text={punch} />
            </p>
          ) : null}
          {pinned ? (
            <p className={`${displayClass} text-2xl uppercase leading-[0.95] text-[#CFFF81] sm:text-4xl`}>
              <PitchText text={pinned.text} />
            </p>
          ) : null}
        </div>
      ) : null}

      {playNote ? (
        <p className="absolute bottom-14 left-1/2 z-30 w-[min(22rem,calc(100%-2rem))] -translate-x-1/2 bg-black/85 px-3 py-2 text-center text-xs text-[#CFFF81]">
          {playNote}
        </p>
      ) : null}
      <div className="absolute bottom-6 left-0 right-0 z-20 flex items-center justify-center gap-2">
        {slides.map((item, dot) => (
          <button
            key={item.id}
            type="button"
            aria-label={`Slide ${dot + 1}`}
            aria-current={dot === index ? "true" : undefined}
            className={`h-1.5 rounded-full transition-all duration-500 ${dot === index ? "w-8 bg-[#CFFF81]" : "w-2 bg-white/45 hover:bg-white"}`}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => {
              setDirection(dot > index ? "next" : "prev");
              indexRef.current = dot;
              revealedRef.current = false;
              arrivedRef.current = 0;
              setRevealed(false);
              setArrived(0);
              setIndex(dot);
            }}
          />
        ))}
      </div>
    </main>
  );
}
