"use client";

import { useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { CopyBlock, ListItemMedia, PitchSlide } from "@/app/sobeca-song-garden/content";
import { HeadingMark } from "@/components/pitch/HeadingMark";
import { InlineMediaRow, InlinePitchImage } from "@/components/pitch/InlinePitchImage";
import { PitchInsetVideo } from "@/components/pitch/PitchInsetVideo";
import { PitchText } from "@/components/pitch/PitchText";
import { StageText } from "@/components/pitch/StageText";
import { StageEditContext, stageFieldKey, type StageField, type StageSession } from "@/components/pitch/stage-edit";
import { SlideBackground } from "@/components/pitch/SlideBackground";
import { pitchBlockCountsForSpace, pitchFollowMargin } from "@/lib/pitches/block-space";
import { paragraphUsesHeadingMark, resolveHeadingMark } from "@/lib/pitches/heading-marks";
import {
  PAGE_PHOTO_WIDTH_MAX,
  PAGE_PHOTO_WIDTH_MIN,
  PAGE_PHOTO_WIDTH_STEP,
  PAGE_VIDEO_HEIGHT_MAX,
  PAGE_VIDEO_HEIGHT_MIN,
  PAGE_VIDEO_HEIGHT_STEP,
  clampPageVideoHeight,
  resolvePagePhotoWidth,
} from "@/lib/pitches/inline-photo";
import { CROWDSOURCE_CHOIR_LOGO, type PitchLogo } from "@/lib/pitches/logo-library";
import { plainPitchText } from "@/lib/pitches/rich-text";
import { paragraphDrawsIndent, paragraphIndentChoice } from "@/lib/pitches/section-indent";
import { blockShare, blockSharesRow, rowColumnSpans } from "@/lib/pitches/structure";
import { copySteps, pinnedLine, punchCopy } from "@/lib/pitches/slideshow";

export const SLIDE_OVERLAYS = ["#CFFF81", "#FF2D95", "#C026D3"] as const;

// Injected as HTML so the browser's CSS parser cannot hydrate-mismatch the text node.
export const DECK_CSS = `
@keyframes photo-in-next {
  from { opacity: 0; transform: scale(1.08) translate3d(2%, 0, 0); }
  to { opacity: 1; transform: scale(1.05) translate3d(0, 0, 0); }
}
@keyframes photo-in-prev {
  from { opacity: 0; transform: scale(1.08) translate3d(-2%, 0, 0); }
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
@keyframes rule-in {
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
}
.slide-photo.is-shown { opacity: 1; }
.slide-photo.is-ready { animation: photo-in-next 0.85s cubic-bezier(0.16, 1, 0.3, 1) both; }
.slide-out { animation: photo-out-next 0.8s cubic-bezier(0.4, 0, 0.2, 1) both; }
[data-direction="prev"] .slide-out { animation-name: photo-out-prev; }
[data-direction="prev"] .slide-photo.is-ready { animation-name: photo-in-prev; }
.deck-still .slide-photo.is-shown { opacity: 1; }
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
.deck-still .slide-line,
.deck-still .slide-rule { animation: none; }
[data-stage-field][data-empty=""]:before { content: attr(data-placeholder); opacity: 0.4; }
@media (prefers-reduced-motion: reduce) {
  .slide-photo, .slide-out, .slide-line, .slide-rule, .punch-in { animation: none; }
  .slide-photo.is-shown { opacity: 1; }
}
`;

function IncomingSlidePhoto({ slide, motion }: { slide: PitchSlide; motion: boolean }) {
  const [ready, setReady] = useState(false);
  return (
    <div className={`slide-photo absolute inset-0 ${ready ? "is-shown" : ""} ${ready && motion ? "is-ready" : ""}`}>
      <SlideBackground slide={slide} className="h-full w-full" onReady={() => setReady(true)} />
    </div>
  );
}

function weight(block: { bold?: boolean }): string {
  return block.bold ? " font-bold" : "";
}

function BlockWidthHandle({
  side,
  paired,
  selected,
  onSpan,
  onStart,
  onEnd,
}: {
  side: "left" | "right";
  paired: boolean;
  selected: boolean;
  onSpan: (span: number) => void;
  onStart: () => void;
  onEnd: () => void;
}) {
  const bounds = useRef<DOMRect | null>(null);
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize block"
      className={`absolute top-0 z-10 h-full w-3 cursor-ew-resize touch-none ${side === "left" ? "left-0" : "right-0"}`}
      onPointerDown={(event) => {
        event.preventDefault();
        event.stopPropagation();
        const node = event.currentTarget;
        node.setPointerCapture(event.pointerId);
        const row = node.closest("[data-block-row]");
        const column = node.closest("[data-copy-column]");
        bounds.current = ((paired ? row : column) ?? column)?.getBoundingClientRect() ?? null;
        onStart();
      }}
      onPointerMove={(event) => {
        const box = bounds.current;
        if (!box || box.width <= 0 || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
        const percent = Math.round(((event.clientX - box.left) / box.width) * 100);
        onSpan(side === "right" ? percent : 100 - percent);
      }}
      onPointerUp={(event) => {
        bounds.current = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
        onEnd();
      }}
    >
      <span
        className={`pointer-events-none absolute inset-y-0 w-0.5 bg-[var(--csc-accent)] ${
          side === "left" ? "left-0" : "right-0"
        } ${selected ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}
      />
    </div>
  );
}

/** Space above a shared row, matching the top gap that block would have had on its own. */
function rowTopGap(block: CopyBlock, previous?: CopyBlock["type"]): string {
  if (block.type === "image" || block.type === "video" || block.type === "divider") return previous ? "mt-8" : "";
  if (block.type === "kicker") return previous ? "mt-6" : "";
  if (block.type === "line") return previous ? "mt-6 sm:mt-8" : "";
  if (block.type === "list") return previous ? "mt-5 sm:mt-6" : "";
  if (block.type === "table") return previous ? "mt-6" : "";
  return pitchFollowMargin(block.type, previous);
}

function blockOuterFollow(
  block: CopyBlock,
  previous: CopyBlock["type"] | undefined,
  footer: boolean,
  grouped: boolean
): string {
  if ("image" in block && block.image) {
    return previous ? "mt-3.5" : "";
  }
  if (block.type === "kicker") return "mt-6";
  if (block.type === "line") return "mt-6 sm:mt-8";
  return pitchFollowMargin(block.type, previous, footer, grouped);
}

function CopySlot({
  text,
  field,
  interactive,
  label,
  onEnter,
}: {
  text: string;
  field: StageField;
  interactive: boolean;
  label: string;
  onEnter?: () => void;
}) {
  const edit = useContext(StageEditContext);
  if (!interactive || !edit) return <PitchText text={text} />;
  return (
    <StageText
      text={text}
      fieldKey={stageFieldKey(field)}
      label={label}
      onChange={(value) => edit.onText(field, value)}
      onFocus={() => edit.onFocus(field)}
      onBlur={() => edit.onBlur()}
      onEnter={onEnter}
      onSlash={
        field.kind === "text" && edit.structureOpen ? () => edit.onSlash(field.blockIndex) : undefined
      }
    />
  );
}

function photoEditing(edit: StageSession | null, target: { kind: "block"; blockIndex: number } | { kind: "list-item"; blockIndex: number; itemIndex: number }) {
  if (!edit) return {};
  return {
    onOpen: () => edit.onOpenMedia(target),
    onResize: (width: number) => edit.onPhotoWidth(target, width),
    onResizeHeight: (height: number) => edit.onInlineVideoHeight(target, height),
    onResizeStart: () => edit.onGestureStart(),
    onResizeEnd: () => edit.onGestureEnd(),
  };
}

function Block({
  block,
  display,
  footer = false,
  previous,
  indented = false,
  markIndent = false,
  grouped = false,
  noFollow = false,
  flushTop = false,
  compactHeading = false,
  blockIndex = 0,
  interactive = false,
}: {
  block: CopyBlock;
  display: string;
  footer?: boolean;
  previous?: CopyBlock["type"];
  indented?: boolean;
  /** Body under a marked heading clears the icon, not only the thin bar. */
  markIndent?: boolean;
  grouped?: boolean;
  noFollow?: boolean;
  /** Drop the top gap without changing the block's type style. Used inside a shared row. */
  flushTop?: boolean;
  compactHeading?: boolean;
  blockIndex?: number;
  interactive?: boolean;
}) {
  const edit = useContext(StageEditContext);
  const session = interactive ? edit : null;
  const bareTop = noFollow || flushTop;
  const outerFollow = bareTop ? "" : blockOuterFollow(block, previous, footer, grouped);
  if ("image" in block && block.image) {
    return (
      <InlineMediaRow
        src={block.image}
        alt={block.imageAlt ?? ""}
        side={block.imageSide}
        width={block.imageWidth}
        height={block.imageHeight}
        video={block.imageVideo === true}
        follow={outerFollow}
        {...photoEditing(session, { kind: "block", blockIndex })}
      >
        <Block
          block={{
            ...block,
            image: undefined,
            imageAlt: undefined,
            imageSide: undefined,
            imageWidth: undefined,
            imageVideo: undefined,
            imageHeight: undefined,
          }}
          display={display}
          footer={footer}
          previous={previous}
          indented={indented}
          markIndent={markIndent}
          grouped={grouped}
          noFollow
          flushTop={flushTop}
          compactHeading={compactHeading}
          blockIndex={blockIndex}
          interactive={interactive}
        />
      </InlineMediaRow>
    );
  }
  const follow = bareTop ? "" : pitchFollowMargin(block.type, previous, footer, grouped);
  if (block.type === "title") {
    return (
      <h1 className={`${display} ${follow} w-full break-words text-5xl uppercase leading-[0.84] tracking-wide [overflow-wrap:anywhere] sm:text-8xl lg:text-9xl${weight(block)}`}>
        <CopySlot text={block.text} field={{ kind: "text", blockIndex }} interactive={interactive} label={block.type} />
      </h1>
    );
  }
  if (block.type === "heading") {
    return (
      <h2
        className={`${display} ${follow} w-full break-words text-4xl uppercase leading-[0.86] tracking-wide [overflow-wrap:anywhere] ${
          compactHeading ? "sm:text-6xl lg:text-7xl" : "sm:text-7xl lg:text-8xl"
        }${weight(block)}`}
      >
        <CopySlot text={block.text} field={{ kind: "text", blockIndex }} interactive={interactive} label={block.type} />
      </h2>
    );
  }
  if (block.type === "heading2") {
    const mark = resolveHeadingMark(block);
    return (
      <h3
        className={`${display} ${follow} flex w-full items-start text-2xl leading-[0.9] tracking-wide ${
          mark ? "gap-3 sm:gap-4" : "gap-3"
        } ${compactHeading ? "sm:text-3xl lg:text-4xl" : "sm:text-4xl lg:text-5xl"}${weight(block)}`}
      >
        {mark ? (
          <HeadingMark name={mark} />
        ) : (
          <span aria-hidden="true" className="h-[1lh] w-0.5 shrink-0 bg-[#CFFF81]" />
        )}
        <span className="min-w-0 break-words [overflow-wrap:anywhere]">
          <CopySlot text={block.text} field={{ kind: "text", blockIndex }} interactive={interactive} label={block.type} />
        </span>
      </h3>
    );
  }
  if (block.type === "heading3") {
    return (
      <h4 className={`${follow} flex w-full items-start gap-3 ${noFollow ? "pl-1" : "pl-1 sm:pl-12"} text-2xl leading-snug tracking-wide sm:gap-4 sm:text-4xl lg:text-5xl${weight(block)}`}>
        <span aria-hidden="true" className="mt-[0.45em] h-[0.28em] w-[0.28em] shrink-0 rounded-full bg-[#CFFF81]" />
        <span className="min-w-0 break-words [overflow-wrap:anywhere]">
          <CopySlot text={block.text} field={{ kind: "text", blockIndex }} interactive={interactive} label={block.type} />
        </span>
      </h4>
    );
  }
  if (block.type === "kicker") {
    return (
      <p className={`${bareTop ? "" : "mt-6 "}text-xs font-semibold uppercase tracking-[0.28em] text-[#CFFF81] sm:text-sm${weight(block)}`}>
        <CopySlot text={block.text} field={{ kind: "text", blockIndex }} interactive={interactive} label={block.type} />
      </p>
    );
  }
  if (block.type === "line") {
    return (
      <p className={`${display} ${bareTop ? "" : "mt-6 sm:mt-8 "}w-full break-words text-2xl uppercase leading-[0.92] text-[#CFFF81] sm:text-5xl${weight(block)}`}>
        <CopySlot text={block.text} field={{ kind: "text", blockIndex }} interactive={interactive} label={block.type} />
      </p>
    );
  }
  if (block.type === "paragraph") {
    return (
      <p
        className={`w-full break-words text-[15px] ${
          noFollow
            ? "font-medium leading-snug sm:text-xl lg:text-2xl"
            : `sm:text-lg ${indented ? (markIndent ? "pl-10 leading-snug sm:pl-12" : "pl-4 leading-snug") : "leading-relaxed"}`
        }${weight(block)} ${block.rule ? "flex items-start gap-3" : ""} ${footer ? "text-white/85" : follow}`}
      >
        {block.rule ? <span aria-hidden="true" className="h-[1lh] w-0.5 shrink-0 bg-[#CFFF81]" /> : null}
        {block.rule ? (
          <span className="min-w-0">
            <CopySlot text={block.text} field={{ kind: "text", blockIndex }} interactive={interactive} label={block.type} />
          </span>
        ) : (
          <CopySlot text={block.text} field={{ kind: "text", blockIndex }} interactive={interactive} label={block.type} />
        )}
      </p>
    );
  }
  if (block.type === "divider") {
    const field = { kind: "text" as const, blockIndex };
    return (
      <div
        data-stage-field={session ? stageFieldKey(field) : undefined}
        className={bareTop ? "" : "mt-6 sm:mt-8"}
        onClick={
          session
            ? (event) => {
                event.stopPropagation();
                session.onFocus(field);
              }
            : undefined
        }
      >
        <hr className="m-0 h-px w-full border-0 bg-[#CFFF81]" />
      </div>
    );
  }
  if (block.type === "image") {
    const width = resolvePagePhotoWidth(block.width);
    const picture = (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={block.src} alt={block.alt} className="w-full" />
    );
    const top = bareTop ? "" : "mt-8";
    if (!session || !block.src) {
      return (
        <div className={top} style={{ width: `${width}%` }}>
          {picture}
        </div>
      );
    }
    return (
      <div
        data-stage-block={String(blockIndex)}
        data-stage-field={stageFieldKey({ kind: "image", blockIndex })}
        className={`relative ${top}`}
        style={{ width: `${width}%` }}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          aria-label={block.alt ? `Photo: ${block.alt}` : "Photo"}
          className="block w-full text-left"
          onClick={(event) => {
            event.stopPropagation();
            session.onFocus({ kind: "image", blockIndex });
          }}
        >
          {picture}
        </button>
        <button
          type="button"
          aria-label="Resize photo"
          title="Drag to resize"
          className="absolute right-0 top-0 z-10 h-full w-2 cursor-ew-resize bg-[#CFFF81]/70"
          onMouseDown={(event) => event.stopPropagation()}
          onPointerDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            const frame = event.currentTarget.parentElement?.parentElement;
            const frameWidth = frame?.getBoundingClientRect().width || 1;
            const startX = event.clientX;
            const start = width;
            session.onFocus({ kind: "image", blockIndex });
            session.onGestureStart();
            const move = (ev: PointerEvent) => {
              const delta = ((ev.clientX - startX) / frameWidth) * 100;
              const stepped = Math.round((start + delta) / PAGE_PHOTO_WIDTH_STEP) * PAGE_PHOTO_WIDTH_STEP;
              session.onPhotoWidth(
                { kind: "image", blockIndex },
                Math.min(PAGE_PHOTO_WIDTH_MAX, Math.max(PAGE_PHOTO_WIDTH_MIN, stepped))
              );
            };
            const up = () => {
              window.removeEventListener("pointermove", move);
              session.onGestureEnd();
            };
            window.addEventListener("pointermove", move);
            window.addEventListener("pointerup", up, { once: true });
          }}
        />
      </div>
    );
  }
  if (block.type === "video") {
    const width = resolvePagePhotoWidth(block.width);
    const height = clampPageVideoHeight(block.height);
    const picture = block.src ? (
      <PitchInsetVideo src={block.src} label={block.alt} fill={Boolean(height)} />
    ) : (
      <div className="flex h-full min-h-40 w-full items-center justify-center border border-[#CFFF81]/70 bg-black/70 px-4 text-center">
        <p className="text-sm uppercase tracking-[0.18em] text-[#CFFF81]">{block.alt || "Square video"}</p>
      </div>
    );
    const top = bareTop ? "" : "mt-8";
    const frame = {
      width: `${width}%`,
      ...(height ? { aspectRatio: `100 / ${height}` } : {}),
    };
    if (!session) {
      return (
        <div className={`relative ${top}`} style={frame}>
          {height ? <div className="absolute inset-0">{picture}</div> : picture}
        </div>
      );
    }
    return (
      <div
        data-stage-block={String(blockIndex)}
        data-stage-field={stageFieldKey({ kind: "video", blockIndex })}
        className={`relative ${top}`}
        style={frame}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div
          className={height ? "absolute inset-0" : undefined}
          onClick={(event) => {
            event.stopPropagation();
            session.onFocus({ kind: "video", blockIndex });
          }}
        >
          {picture}
        </div>
        <button
          type="button"
          aria-label="Resize video"
          title="Drag to resize"
          className="absolute right-0 top-0 z-10 h-full w-2 cursor-ew-resize bg-[#CFFF81]/70"
          onMouseDown={(event) => event.stopPropagation()}
          onPointerDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            const column = event.currentTarget.parentElement?.parentElement;
            const frameWidth = column?.getBoundingClientRect().width || 1;
            const startX = event.clientX;
            const start = width;
            session.onFocus({ kind: "video", blockIndex });
            session.onGestureStart();
            const move = (ev: PointerEvent) => {
              const delta = ((ev.clientX - startX) / frameWidth) * 100;
              const stepped = Math.round((start + delta) / PAGE_PHOTO_WIDTH_STEP) * PAGE_PHOTO_WIDTH_STEP;
              session.onPhotoWidth(
                { kind: "video", blockIndex },
                Math.min(PAGE_PHOTO_WIDTH_MAX, Math.max(PAGE_PHOTO_WIDTH_MIN, stepped))
              );
            };
            const up = () => {
              window.removeEventListener("pointermove", move);
              session.onGestureEnd();
            };
            window.addEventListener("pointermove", move);
            window.addEventListener("pointerup", up, { once: true });
          }}
        />
        <button
          type="button"
          aria-label="Resize video height"
          title="Drag the bottom to make the video taller"
          className="absolute bottom-0 left-0 z-20 h-2.5 w-full cursor-ns-resize bg-[#CFFF81]/70"
          onMouseDown={(event) => event.stopPropagation()}
          onPointerDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            const box = event.currentTarget.parentElement;
            const rect = box?.getBoundingClientRect();
            const boxWidth = rect?.width || 1;
            const startY = event.clientY;
            const start = height ?? ((rect?.height || boxWidth) / boxWidth) * 100;
            session.onFocus({ kind: "video", blockIndex });
            session.onGestureStart();
            const move = (ev: PointerEvent) => {
              const nextPx = (start / 100) * boxWidth + (ev.clientY - startY);
              const percent = (nextPx / boxWidth) * 100;
              const stepped = Math.round(percent / PAGE_VIDEO_HEIGHT_STEP) * PAGE_VIDEO_HEIGHT_STEP;
              session.onVideoHeight(
                blockIndex,
                Math.min(PAGE_VIDEO_HEIGHT_MAX, Math.max(PAGE_VIDEO_HEIGHT_MIN, stepped))
              );
            };
            const up = () => {
              window.removeEventListener("pointermove", move);
              session.onGestureEnd();
            };
            window.addEventListener("pointermove", move);
            window.addEventListener("pointerup", up, { once: true });
          }}
        />
      </div>
    );
  }
  if (block.type === "list") {
    const hasMedia = Boolean(block.itemMedia?.some((media) => Boolean(media?.src)));
    return (
      <ul
        className={`${bareTop ? "" : "mt-5 sm:mt-6"} w-full ${
          hasMedia
            ? "space-y-3.5 leading-snug sm:text-xl lg:text-2xl"
            : "space-y-2 leading-relaxed sm:text-lg"
        } text-[15px]`}
      >
        {block.items.map((item, index) => {
          const media = block.itemMedia?.[index];
          const itemField: StageField = { kind: "list-item", blockIndex, itemIndex: index };
          const itemCopy = (
            <CopySlot
              text={item}
              field={itemField}
              interactive={interactive}
              label={`Bullet ${index + 1}`}
              onEnter={
                session
                  ? () => session.onEnterList(blockIndex, index)
                  : undefined
              }
            />
          );
          if (!media?.src) {
            return (
              <li key={index} className="border-l-2 border-[#CFFF81] pl-4 [overflow-wrap:anywhere]">
                {itemCopy}
              </li>
            );
          }
          const copy = (
            <span className="min-w-0 flex-1 border-l-2 border-[#CFFF81] pl-4 font-medium [overflow-wrap:anywhere] [text-shadow:0_2px_14px_rgba(0,0,0,0.85),0_1px_3px_rgba(0,0,0,0.9)]">
              {itemCopy}
            </span>
          );
          const photo = (
            <InlinePitchImage
              src={media.src}
              alt={media.alt ?? ""}
              width={media.width}
              height={media.height}
              video={media.video === true}
              side={media.side}
              {...photoEditing(session, { kind: "list-item", blockIndex, itemIndex: index })}
            />
          );
          return (
            <li
              key={index}
              data-media-row=""
              className="flex w-full items-start gap-4 sm:gap-7"
            >
              {media.side === "right" ? (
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
            </li>
          );
        })}
      </ul>
    );
  }
  return (
    <div className={`${bareTop ? "" : "mt-6"} w-full overflow-x-auto`}>
      <table className="w-full min-w-[36rem] border-collapse text-left text-sm sm:text-base">
        <thead>
          <tr>
            {block.headers.map((header, idx) => (
              <th
                key={idx}
                className="border-b border-[#CFFF81] py-3 pr-6 font-bold uppercase tracking-[0.14em] text-[#CFFF81]"
              >
                {interactive ? (
                  <CopySlot
                    text={header}
                    field={{ kind: "table-header", blockIndex, column: idx }}
                    interactive
                    label={`Column ${idx + 1}`}
                  />
                ) : (
                  header
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="align-top">
              {row.map((cell, index) => (
                <td
                  key={`${rowIndex}-${index}`}
                  className={`border-b border-white/15 py-3 pr-6 leading-relaxed ${index === 0 ? "text-[#CFFF81]" : ""}`}
                >
                  {interactive ? (
                    <CopySlot
                      text={cell}
                      field={{ kind: "table-cell", blockIndex, row: rowIndex, column: index }}
                      interactive
                      label={block.headers[index]?.trim() || `Column ${index + 1}`}
                    />
                  ) : (
                    cell
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PageCopy({
  slide,
  display,
  arrived,
  color,
}: {
  slide: PitchSlide;
  display: string;
  arrived: number | null;
  color?: string;
}) {
  return (
    <div data-slide-copy data-copy-layout="stack" data-copy-column="" className="relative w-full" style={{ color }}>
      <SlideCopy slide={slide} display={display} arrived={arrived} columns={null} />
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
    const layout = {
      ...(block.row ? { row: block.row } : {}),
      ...(block.span ? { span: block.span } : {}),
    };
    return keptMedia.some((media) => Boolean(media?.src))
      ? { type: "list", items: keptItems, itemMedia: keptMedia, ...layout }
      : { type: "list", items: keptItems, ...layout };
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

function slideInlineMediaCount(blocks: CopyBlock[]): number {
  let count = 0;
  for (const block of blocks) {
    if ("image" in block && block.image) count += 1;
    else if (block.type === "list" && block.itemMedia) {
      count += block.itemMedia.filter((media) => Boolean(media?.src)).length;
    }
  }
  return count;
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
  columns: number | null;
  measure?: boolean;
}) {
  const session = useContext(StageEditContext);
  const edit = measure ? null : session;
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
                  : String(step.blockIndex)
            )
        );
  const pinned = pinnedLine(slide)?.index;
  const flow = slide.blocks.map((_, index) => index).filter((index) => index !== pinned);
  const opening = openingCount(flow.map((index) => slide.blocks[index]));
  const title = flow.slice(0, opening);
  const body = flow.slice(opening);
  const compactHeading = slideInlineMediaCount(slide.blocks) >= 3;

  function hasInlineMedia(block: CopyBlock): boolean {
    if ("image" in block && Boolean(block.image)) return true;
    if (block.type === "list" && block.itemMedia?.some((media) => Boolean(media?.src))) return true;
    return false;
  }

  function renderBlock(blockIndex: number, previous: CopyBlock["type"] | undefined, bodyIndex: number | null, flush = false) {
    const shown = steppedBlock(slide.blocks[blockIndex], blockIndex, visible);
    if (!shown) return null;
    const selected = Boolean(edit?.selected && "blockIndex" in edit.selected && edit.selected.blockIndex === blockIndex);
    const paired = blockSharesRow(slide.blocks, blockIndex);
    const share = blockShare(slide.blocks, blockIndex);
    const narrowed = !paired && share < 100;
    const resizeSide =
      paired && slide.blocks[blockIndex - 1]?.row === slide.blocks[blockIndex]?.row ? "left" : "right";
    return (
      <div
        key={`${slide.id}-${blockIndex}`}
        id={edit ? `block-${slide.id}-${blockIndex}` : undefined}
        className={`group relative min-w-0 ${narrowed ? "" : "w-full"} ${measure ? "" : "slide-line"} ${selected ? "rounded-sm outline outline-2 outline-[#CFFF81]" : ""}`.trim()}
        style={{
          ...(measure ? {} : { animationDelay: `${140 + blockIndex * 90}ms` }),
          ...(narrowed ? { width: `${share}%` } : {}),
        }}
        data-copy-block={bodyIndex === null ? undefined : ""}
        data-copy-type={bodyIndex === null ? undefined : hasInlineMedia(shown) ? "inline-image" : shown.type}
        data-stage-block={edit ? String(blockIndex) : undefined}
        onDragOver={
          edit?.structureOpen
            ? (event) => edit.onDragOverBlock(blockIndex, event)
            : undefined
        }
        onDrop={
          edit?.structureOpen
            ? (event) => {
                event.preventDefault();
                edit.onDropBlock();
              }
            : undefined
        }
      >
        <Block
          block={shown}
          display={display}
          previous={previous}
          indented={paragraphDrawsIndent(slide.blocks, blockIndex)}
          markIndent={paragraphUsesHeadingMark(slide.blocks, blockIndex)}
          grouped={shown.type === "paragraph" && paragraphIndentChoice(slide.blocks, blockIndex)}
          flushTop={flush}
          compactHeading={compactHeading}
          blockIndex={blockIndex}
          interactive={Boolean(edit)}
        />
        {edit?.structureOpen && shown.type !== "image" && shown.type !== "video" ? (
          <BlockWidthHandle
            side={resizeSide}
            paired={paired}
            selected={selected}
            onSpan={(span) => edit.onBlockSpan(blockIndex, span)}
            onStart={() => edit.onGestureStart()}
            onEnd={() => edit.onGestureEnd()}
          />
        ) : null}
      </div>
    );
  }

  function renderRun(indexes: number[], firstPrevious: CopyBlock["type"] | undefined, measured: boolean) {
    const out: ReactNode[] = [];
    let cursor = 0;
    while (cursor < indexes.length) {
      const blockIndex = indexes[cursor]!;
      const raw = slide.blocks[blockIndex];
      let previous = firstPrevious;
      for (let back = cursor - 1; back >= 0; back -= 1) {
        const earlierIndex = indexes[back]!;
        const earlier = slide.blocks[earlierIndex];
        if (!earlier || !steppedBlock(earlier, earlierIndex, visible) || !pitchBlockCountsForSpace(earlier)) continue;
        previous = earlier.type;
        break;
      }
      if (raw && !edit && !pitchBlockCountsForSpace(raw)) {
        cursor += 1;
        continue;
      }
      const nextIndex = indexes[cursor + 1];
      const nextRaw = nextIndex === undefined ? undefined : slide.blocks[nextIndex];
      if (raw?.row && nextRaw?.row === raw.row && nextIndex !== undefined) {
        const [leftSpan, rightSpan] = rowColumnSpans(raw, nextRaw);
        out.push(
          <div
            key={`${slide.id}-row-${blockIndex}`}
            data-block-row=""
            className={`grid items-start gap-x-6 sm:gap-x-10 ${rowTopGap(raw, previous)}`}
            style={{ gridTemplateColumns: `${leftSpan}fr ${rightSpan}fr` }}
          >
            {renderBlock(blockIndex, previous, measured ? cursor : null, true)}
            {/* Both cells start on the same line. The row carries the gap under the block above. */}
            {renderBlock(nextIndex, previous, measured ? cursor + 1 : null, true)}
          </div>
        );
        cursor += 2;
        continue;
      }
      if (raw && (raw.type === "heading2" || raw.type === "heading3") && raw.image) {
        const childIndexes: number[] = [];
        let scan = cursor + 1;
        while (scan < indexes.length) {
          const nextBlockIndex = indexes[scan]!;
          const nextRaw = slide.blocks[nextBlockIndex];
          if (
            nextRaw?.type === "paragraph" &&
            !nextRaw.row &&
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
            const groupShare = blockShare(slide.blocks, blockIndex);
            const groupNarrow = groupShare < 100;
            const groupSelected = Boolean(
              edit?.selected && "blockIndex" in edit.selected && edit.selected.blockIndex === blockIndex
            );
            out.push(
              <div
                key={`${slide.id}-${blockIndex}-group`}
                id={edit ? `block-${slide.id}-${blockIndex}` : undefined}
                className={`group relative min-w-0 ${groupNarrow ? "" : "w-full"} ${measure ? "" : "slide-line"} ${
                  groupSelected ? "rounded-sm outline outline-2 outline-[#CFFF81]" : ""
                }`.trim()}
                style={{
                  ...(measure ? {} : { animationDelay: `${140 + blockIndex * 90}ms` }),
                  ...(groupNarrow ? { width: `${groupShare}%` } : {}),
                }}
                data-copy-block={measured ? "" : undefined}
                data-copy-type={measured ? "inline-image" : undefined}
                data-stage-block={edit ? String(blockIndex) : undefined}
                onDragOver={edit?.structureOpen ? (event) => edit.onDragOverBlock(blockIndex, event) : undefined}
                onDrop={
                  edit?.structureOpen
                    ? (event) => {
                        event.preventDefault();
                        edit.onDropBlock();
                      }
                    : undefined
                }
              >
                <InlineMediaRow
                  src={raw.image}
                  alt={raw.imageAlt ?? ""}
                  side={raw.imageSide}
                  width={raw.imageWidth}
                  height={raw.imageHeight}
                  video={raw.imageVideo === true}
                  follow={groupFollow}
                  {...photoEditing(edit, { kind: "block", blockIndex })}
                >
                  <Block
                    block={{
                      ...shownHeading,
                      image: undefined,
                      imageAlt: undefined,
                      imageSide: undefined,
                      imageVideo: undefined,
                      imageHeight: undefined,
                    }}
                    display={display}
                    previous={previous}
                    noFollow
                    compactHeading={compactHeading}
                    blockIndex={blockIndex}
                    interactive={Boolean(edit)}
                  />
                  {shownChildren.map(({ childIdx, shown, prevType }) => (
                    <div
                      key={`${slide.id}-${childIdx}`}
                      id={edit ? `block-${slide.id}-${childIdx}` : undefined}
                      className={measure ? undefined : "slide-line"}
                      style={measure ? undefined : { animationDelay: `${140 + childIdx * 90}ms` }}
                      data-stage-block={edit ? String(childIdx) : undefined}
                      onDragOver={edit?.structureOpen ? (event) => edit.onDragOverBlock(childIdx, event) : undefined}
                      onDrop={
                        edit?.structureOpen
                          ? (event) => {
                              event.preventDefault();
                              edit.onDropBlock();
                            }
                          : undefined
                      }
                    >
                      <Block
                        block={shown}
                        display={display}
                        previous={prevType}
                        indented={paragraphDrawsIndent(slide.blocks, childIdx)}
                        markIndent={paragraphUsesHeadingMark(slide.blocks, childIdx)}
                        grouped={shown.type === "paragraph" && paragraphIndentChoice(slide.blocks, childIdx)}
                        blockIndex={childIdx}
                        interactive={Boolean(edit)}
                      />
                    </div>
                  ))}
                </InlineMediaRow>
                {edit?.structureOpen ? (
                  <BlockWidthHandle
                    side="right"
                    paired={false}
                    selected={groupSelected}
                    onSpan={(span) => edit.onBlockSpan(blockIndex, span)}
                    onStart={() => edit.onGestureStart()}
                    onEnd={() => edit.onGestureEnd()}
                  />
                ) : null}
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
    return <div>{renderRun(flow, titlePrevious, measure)}</div>;
  }

  const left = body.slice(0, columns);
  const right = body.slice(columns);
  return (
    <div>
      {renderRun(title, titlePrevious, false)}
      <div className="mt-6 grid grid-cols-2 items-start gap-x-6 sm:gap-x-14">
        <div className="min-w-0" data-copy-column="">
          {renderRun(left, slide.blocks[title[title.length - 1]]?.type, measure)}
        </div>
        <div className="min-w-0" data-copy-column="">
          {renderRun(right, undefined, false)}
        </div>
      </div>
    </div>
  );
}

export function PitchSlideStage({
  slide,
  slideIndex,
  slides,
  outgoingSlide = null,
  arrived,
  revealed,
  displayClass,
  monoClass,
  logo,
  motion = true,
  direction = "next",
  headerControls,
  playNote = null,
  contentScale = 1,
  onSelectDot,
  edit = null,
}: {
  slide: PitchSlide;
  slideIndex: number;
  slides?: ReadonlyArray<Pick<PitchSlide, "id">>;
  outgoingSlide?: PitchSlide | null;
  arrived: number | null;
  revealed: boolean;
  displayClass: string;
  monoClass: string;
  logo?: PitchLogo;
  motion?: boolean;
  direction?: "next" | "prev";
  headerControls?: ReactNode;
  playNote?: string | null;
  /** Live-deck content size. Below 1, photos and type shrink so more of the slide fits. */
  contentScale?: number;
  onSelectDot?: (dotIndex: number) => void;
  edit?: StageSession | null;
}) {
  const activeLogo = logo ?? CROWDSOURCE_CHOIR_LOGO;
  const coBranded = activeLogo.coBrandCrowdsourceChoir && activeLogo.id !== CROWDSOURCE_CHOIR_LOGO.id;
  const scaleRoot = useRef<HTMLDivElement>(null);
  const [scaledHeight, setScaledHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (contentScale === 1) {
      setScaledHeight(null);
      return;
    }
    const node = scaleRoot.current;
    if (!node) return;
    const update = () => setScaledHeight(node.scrollHeight);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [contentScale, slide, arrived, revealed]);

  const pinned = pinnedLine(slide);
  const punchText = punchCopy(slide.blocks, slide.bottom)?.text ?? null;
  const punch = punchText && pinned && plainPitchText(punchText).trim() === pinned.text ? null : punchText;
  const tint = SLIDE_OVERLAYS[Math.max(0, slideIndex) % SLIDE_OVERLAYS.length];
  const wash = typeof slide.wash === "number" ? slide.wash : 0.45;
  const hasFoot = Boolean(pinned || (revealed && punch) || (edit && slide.bottom !== undefined));
  const pager =
    slides && slides.length > 0 ? (
      <div
        data-slide-pager
        className={`z-20 flex items-center justify-center gap-2 pb-2 ${
          hasFoot ? "pointer-events-auto mt-2" : "sticky bottom-4 mt-auto"
        }`}
      >
        {slides.map((item, dot) =>
          onSelectDot ? (
            <button
              key={item.id}
              type="button"
              aria-label={`Slide ${dot + 1}`}
              aria-current={dot === slideIndex ? "true" : undefined}
              className={`h-1.5 rounded-full transition-all duration-500 ${
                dot === slideIndex ? "w-8 bg-[#CFFF81]" : "w-2 bg-white/45 hover:bg-white"
              }`}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                onSelectDot(dot);
              }}
            />
          ) : (
            <span
              key={item.id}
              aria-hidden="true"
              className={`h-1.5 rounded-full ${dot === slideIndex ? "w-8 bg-[#CFFF81]" : "w-2 bg-white/45"}`}
            />
          )
        )}
      </div>
    ) : null;

  return (
    <StageEditContext.Provider value={edit}>
    <div
      className={`${monoClass} relative w-full bg-black text-white ${motion ? "" : "deck-still"}`}
      data-direction={direction}
      data-pitch-page
    >
      <style dangerouslySetInnerHTML={{ __html: DECK_CSS }} />

      <div className="sticky top-0 -mb-[100dvh] h-[100dvh] overflow-hidden">
        <IncomingSlidePhoto key={`${slide.id}-${slide.image}-${slide.video ?? ""}`} slide={slide} motion={motion} />
        {outgoingSlide ? (
          <div className="slide-out absolute inset-0">
            <SlideBackground slide={outgoingSlide} className="h-full w-full" decorative />
          </div>
        ) : null}
        <div
          key={`${slide.id}-wash`}
          className="slide-wash absolute inset-0 mix-blend-multiply"
          style={{ backgroundColor: tint, ["--wash" as string]: wash, opacity: wash }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/35 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/25" />
        <div className="slide-rule absolute left-0 top-0 h-1 w-full bg-[#CFFF81]" />
        {playNote ? (
          <p className="absolute bottom-14 left-1/2 z-30 w-[min(22rem,calc(100%-2rem))] -translate-x-1/2 bg-black/85 px-3 py-2 text-center text-xs text-[#CFFF81]">
            {playNote}
          </p>
        ) : null}
      </div>

      <div
        className={`relative z-10 flex min-h-[100dvh] min-w-0 flex-col px-4 ${
          coBranded ? "pt-9 sm:pt-10" : "pt-6 sm:pt-10"
        } pb-8 sm:px-24 ${contentScale === 1 ? "" : "items-center"}`}
      >
        <div
          className="flex w-full min-w-0 flex-1 flex-col"
          style={
            contentScale === 1
              ? undefined
              : { height: scaledHeight ? Math.round(scaledHeight * contentScale) : undefined }
          }
        >
        <div
          ref={scaleRoot}
          className="flex min-h-full w-full min-w-0 flex-1 flex-col"
          style={
            contentScale === 1
              ? undefined
              : { transform: `scale(${contentScale})`, transformOrigin: "top center" }
          }
        >
        <div className="mb-6 flex items-center justify-between gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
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
          {coBranded ? (
            <div className="relative flex shrink-0 items-center">
              {headerControls ? (
                <div className="absolute bottom-full right-0 -mr-1 mb-1.5 flex items-center gap-1 whitespace-nowrap sm:mb-2">
                  {headerControls}
                </div>
              ) : null}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={CROWDSOURCE_CHOIR_LOGO.src}
                alt={CROWDSOURCE_CHOIR_LOGO.alt}
                className="slide-line h-8 w-auto drop-shadow-[0_1px_6px_rgba(0,0,0,0.7)] sm:h-11"
              />
            </div>
          ) : headerControls ? (
            <div className="flex shrink-0 items-center gap-1 sm:gap-2">{headerControls}</div>
          ) : null}
        </div>
        <PageCopy
          slide={slide}
          display={displayClass}
          arrived={arrived}
          color={slide.copyColor || "#FFFFFF"}
        />
        {hasFoot ? (
        <div className={`${edit ? "" : "pointer-events-none"} mt-auto flex w-full flex-col gap-4 pt-12`}>
          {edit && slide.bottom !== undefined ? (
            <p
              key={`${slide.id}-punch`}
              data-stage-block="closing"
              className={`${displayClass} text-2xl uppercase leading-[0.95] text-[#CFFF81] sm:text-4xl ${
                edit.selected?.kind === "closing" ? "rounded-sm outline outline-2 outline-[#CFFF81]" : ""
              }`}
            >
              <CopySlot text={slide.bottom} field={{ kind: "closing" }} interactive label="Closing reveal" />
            </p>
          ) : revealed && punch ? (
            <p
              key={`${slide.id}-punch`}
              className={`${displayClass} punch-in text-2xl uppercase leading-[0.95] text-[#CFFF81] sm:text-4xl`}
            >
              <PitchText text={punch} />
            </p>
          ) : null}
          {pinned ? (
            <p
              data-stage-block={edit ? String(pinned.index) : undefined}
              className={`${displayClass} text-2xl uppercase leading-[0.95] text-[#CFFF81] sm:text-4xl ${
                edit?.selected?.kind === "text" && edit.selected.blockIndex === pinned.index
                  ? "rounded-sm outline outline-2 outline-[#CFFF81]"
                  : ""
              }`}
            >
              {edit ? (
                <CopySlot
                  text={pinned.text}
                  field={{ kind: "text", blockIndex: pinned.index }}
                  interactive
                  label="line"
                />
              ) : (
                <PitchText text={pinned.text} />
              )}
            </p>
          ) : null}
          {pager}
        </div>
      ) : (
        pager
      )}
        </div>
        </div>
      </div>
    </div>
    </StageEditContext.Provider>
  );
}
