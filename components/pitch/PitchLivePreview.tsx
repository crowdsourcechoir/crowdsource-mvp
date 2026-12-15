"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { CopyBlock, PitchSlide } from "@/app/sobeca-song-garden/content";
import { HeadingMark } from "@/components/pitch/HeadingMark";
import { PitchSlideStage } from "@/components/pitch/PitchSlideStage";
import { stageFieldKey, type StageField, type StageSession } from "@/components/pitch/stage-edit";
import { AddBlockMenu } from "@/components/settings/AddBlockMenu";
import type { PitchLogo } from "@/lib/pitches/logo-library";
import {
  INLINE_PHOTO_WIDTH_MAX,
  INLINE_PHOTO_WIDTH_MIN,
  INLINE_PHOTO_WIDTH_STEP,
  PAGE_PHOTO_WIDTH_MAX,
  PAGE_PHOTO_WIDTH_MIN,
  PAGE_PHOTO_WIDTH_STEP,
  resolveInlinePhotoWidth,
  resolvePagePhotoWidth,
} from "@/lib/pitches/inline-photo";
import { HEADING_MARK_LABEL, HEADING_MARKS, resolveHeadingMark } from "@/lib/pitches/heading-marks";
import { blockShare, blockSharesRow, blockWidthLabel, type BlockWidthMode } from "@/lib/pitches/structure";
import { paragraphIndentChoice } from "@/lib/pitches/section-indent";
import { clampPreviewFrameIndex, type SlidePreviewFrame } from "@/lib/pitches/preview-steps";
import type { TextBlockType } from "@/lib/pitches/structure";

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
  edit = null,
  playing = false,
  onPlayingChange,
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
  edit?: StageSession | null;
  playing?: boolean;
  onPlayingChange?: (playing: boolean) => void;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);

  const authoring = Boolean(edit) && !playing;
  const [toolbarBox, setToolbarBox] = useState<{ top: number; left: number; width: number } | null>(null);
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
  const selectedKey = edit?.selected ? stageFieldKey(edit.selected) : "";

  useLayoutEffect(() => {
    const root = viewportRef.current;
    if (!root || !authoring || !selectedKey) {
      setToolbarBox(null);
      return;
    }
    const place = () => {
      const field = root.querySelector<HTMLElement>(`[data-stage-field="${selectedKey}"]`);
      const anchor = field?.closest<HTMLElement>("[data-stage-block]") ?? field;
      if (!anchor) {
        setToolbarBox(null);
        return;
      }
      const frame = root.getBoundingClientRect();
      const rect = anchor.getBoundingClientRect();
      const top = Math.max(8, rect.top - frame.top - 36);
      setToolbarBox({ top, left: Math.max(8, rect.left - frame.left), width: rect.width });
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(root);
    window.addEventListener("scroll", place, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", place, true);
    };
  }, [authoring, selectedKey, slide]);

  return (
    <div className="space-y-3 rounded-lg border border-[var(--csc-row-divider)] bg-[var(--csc-shell-bg)] p-3.5">
      {/* Playback header (#10: reveal timing lives under Playback) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-white">Live preview & playback</p>
          <p className="text-[11px] text-white/50">
            {sobeca
              ? `Section ${slideIndex + 1} of ${slides.length} · Stage preview`
              : `Slide ${slideIndex + 1} of ${slides.length} · scrolling page`}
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

      <div
        ref={viewportRef}
        data-live-slide-preview
        className="relative w-full overflow-visible rounded-md border border-white/15 bg-black"
        onPointerDown={() => {
          if (playing) onPlayingChange?.(false);
        }}
      >
          <PitchSlideStage
            slide={slide}
            slideIndex={slideIndex}
            slides={slides}
            arrived={authoring ? null : currentFrame.arrived}
            revealed={authoring ? slide.bottom !== undefined : currentFrame.revealed}
            displayClass={displayClass}
            monoClass={monoClass}
            logo={logo}
            motion={false}
            onSelectDot={onSelectSlide}
            edit={authoring ? edit : null}
          />
        {authoring && edit && toolbarBox ? (
          <StageToolbar slide={slide} edit={edit} box={toolbarBox} />
        ) : null}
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

        <div className="flex items-center gap-2">
          {edit ? (
            <button
              type="button"
              onClick={() => onPlayingChange?.(!playing)}
              className={`rounded px-2 py-1 text-xs ${
                playing
                  ? "border border-[var(--csc-accent)] font-medium text-[var(--csc-accent)]"
                  : "border border-white/15 text-white/75 hover:text-white"
              }`}
            >
              {playing ? "Edit" : "Play"}
            </button>
          ) : null}
          <div className="min-w-0 text-right">
            <p className="text-xs font-medium tabular-nums text-white" data-preview-step-label>
              {authoring ? "Editing" : currentFrame.label}
            </p>
            <p className="truncate text-[11px] text-white/50">
              {authoring ? "The full slide" : currentFrame.detail}
            </p>
          </div>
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

const TEXT_TYPES: readonly TextBlockType[] = ["title", "heading", "heading2", "heading3", "kicker", "line", "paragraph"];

function toolButton(active: boolean) {
  return `rounded border px-1.5 py-0.5 text-[11px] ${
    active
      ? "border-[var(--csc-accent)] text-[var(--csc-accent)]"
      : "border-white/15 text-white/75 hover:text-white"
  }`;
}

function WidthMenu({
  blocks,
  index,
  onChoose,
}: {
  blocks: CopyBlock[];
  index: number;
  onChoose: (mode: BlockWidthMode) => void;
}) {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const share = blockShare(blocks, index);
  const paired = blockSharesRow(blocks, index);
  const next = blocks[index + 1];
  const sameRow = Boolean(blocks[index]?.row) && next?.row === blocks[index]?.row;
  const canShare = Boolean(next) && !sameRow;
  const choices: Array<{ mode: BlockWidthMode; label: string; active: boolean }> = [
    { mode: "full", label: "Full width", active: !paired && share === 100 },
    { mode: "half", label: "Half", active: share === 50 },
    { mode: "two-thirds", label: "Two thirds", active: share === 66 },
  ];
  if (canShare) choices.push({ mode: "share", label: "Share with next", active: false });
  if (paired) choices.push({ mode: "own", label: "Own row", active: false });

  return (
    <details ref={detailsRef} className="relative">
      <summary
        className={`${toolButton(paired || share < 100)} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
      >
        {blockWidthLabel(blocks, index)}
      </summary>
      <div
        role="menu"
        aria-label="Block width"
        className="absolute left-0 top-full z-30 mt-1 w-40 rounded-md border border-[var(--csc-row-divider)] bg-[var(--csc-shell-bg)] py-1 shadow-lg"
      >
        {choices.map((choice) => (
          <button
            key={choice.mode}
            type="button"
            role="menuitem"
            className={`block w-full px-3 py-1.5 text-left text-xs hover:bg-white/5 hover:text-white ${
              choice.active ? "text-[var(--csc-accent)]" : "text-white/85"
            }`}
            onClick={() => {
              if (detailsRef.current) detailsRef.current.open = false;
              onChoose(choice.mode);
            }}
          >
            {choice.label}
          </button>
        ))}
      </div>
    </details>
  );
}

function StageToolbar({
  slide,
  edit,
  box,
}: {
  slide: PitchSlide;
  edit: StageSession;
  box: { top: number; left: number; width: number };
}) {
  const field = edit.selected;
  if (!field || field.kind === "closing") return null;
  const active = field;
  const block = slide.blocks[active.blockIndex];
  if (!block) return null;
  const textBlock = "text" in block ? block : null;
  const media =
    active.kind === "list-item" && block.type === "list"
      ? block.itemMedia?.[active.itemIndex] ?? null
      : textBlock?.image
        ? {
            src: textBlock.image,
            alt: textBlock.imageAlt,
            side: textBlock.imageSide,
            width: textBlock.imageWidth,
          }
        : null;
  const mediaTarget =
    active.kind === "list-item"
      ? { kind: "list-item" as const, blockIndex: active.blockIndex, itemIndex: active.itemIndex }
      : { kind: "block" as const, blockIndex: active.blockIndex };
  const indentOn =
    block.type === "heading2" || block.type === "heading3"
      ? block.indent !== false
      : block.type === "paragraph" && paragraphIndentChoice(slide.blocks, active.blockIndex);

  function applyBold() {
    const root = document.querySelector(`[data-stage-field="${stageFieldKey(active)}"]`);
    const sel = window.getSelection();
    if (root && sel && !sel.isCollapsed && root.contains(sel.anchorNode)) {
      document.execCommand("bold");
      return;
    }
    if (textBlock && active.kind === "text") edit.onToggleBold(active.blockIndex);
  }

  return (
    <div
      className="absolute z-40 flex max-w-[calc(100%-1rem)] flex-wrap items-center gap-1 rounded-md border border-[var(--csc-row-divider)] bg-black/95 px-1.5 py-1"
      style={{ top: box.top, left: box.left, maxWidth: Math.max(220, box.width) }}
      onMouseDown={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest("select, input, summary, [draggable='true']")) return;
        event.preventDefault();
      }}
    >
      {textBlock && (TEXT_TYPES as readonly string[]).includes(textBlock.type) ? (
        <select
          aria-label="Block style"
          value={textBlock.type}
          onChange={(event) => {
            const next = event.target.value;
            if ((TEXT_TYPES as readonly string[]).includes(next)) edit.onStyle(active.blockIndex, next as TextBlockType);
          }}
          className="rounded border border-white/15 bg-black px-1 py-0.5 text-[11px] text-white/80"
        >
          <option value="title">Title</option>
          <option value="heading">Heading</option>
          <option value="heading2">Heading 2</option>
          <option value="heading3">Heading 3</option>
          <option value="kicker">Kicker</option>
          <option value="line">Line</option>
          <option value="paragraph">Paragraph</option>
        </select>
      ) : (
        <span className="px-1 text-[11px] text-white/55">
          {block.type === "list"
            ? "List"
            : block.type === "table"
              ? "Table"
              : block.type === "video"
                ? "Video"
                : block.type === "divider"
                  ? "Divider"
                  : "Photo"}
        </span>
      )}
      {block.type === "image" || block.type === "video" ? (
        <>
          <button
            type="button"
            className={toolButton(false)}
            onClick={() =>
              edit.onOpenMedia(
                block.type === "video"
                  ? { kind: "video", blockIndex: active.blockIndex }
                  : { kind: "image", blockIndex: active.blockIndex }
              )
            }
          >
            Change
          </button>
          <input
            type="range"
            min={PAGE_PHOTO_WIDTH_MIN}
            max={PAGE_PHOTO_WIDTH_MAX}
            step={PAGE_PHOTO_WIDTH_STEP}
            aria-label={block.type === "video" ? "Video size" : "Photo size"}
            value={resolvePagePhotoWidth(block.width)}
            onPointerDown={() => edit.onGestureStart()}
            onPointerUp={() => edit.onGestureEnd()}
            onChange={(event) =>
              edit.onPhotoWidth(
                block.type === "video"
                  ? { kind: "video", blockIndex: active.blockIndex }
                  : { kind: "image", blockIndex: active.blockIndex },
                Number(event.target.value)
              )
            }
            className="w-16 accent-[var(--csc-accent)]"
          />
        </>
      ) : null}
      {textBlock ? (
        <button type="button" className={toolButton(textBlock.bold === true)} onClick={applyBold}>
          Bold
        </button>
      ) : null}
      {block.type === "heading2"
        ? HEADING_MARKS.map((name) => {
            const chosen = resolveHeadingMark(block) === name;
            return (
              <button
                key={name}
                type="button"
                aria-label={HEADING_MARK_LABEL[name]}
                title={HEADING_MARK_LABEL[name]}
                className={toolButton(chosen)}
                onClick={() => edit.onSetIcon(active.blockIndex, chosen ? "none" : name)}
              >
                <HeadingMark name={name} className="h-3.5 w-3.5" />
              </button>
            );
          })
        : null}
      {edit.structureOpen && (block.type === "paragraph" || block.type === "heading2" || block.type === "heading3") ? (
        <button type="button" className={toolButton(Boolean(indentOn))} onClick={() => edit.onToggleIndent(active.blockIndex)}>
          Indent
        </button>
      ) : null}
      {edit.structureOpen && block.type === "paragraph" ? (
        <button type="button" className={toolButton(block.rule === true)} onClick={() => edit.onToggleRule(active.blockIndex)}>
          Bar
        </button>
      ) : null}
      {textBlock || block.type === "list" ? (
        <button type="button" className={toolButton(Boolean(media?.src))} onClick={() => edit.onOpenMedia(mediaTarget)}>
          Photo
        </button>
      ) : null}
      {media?.src ? (
        <>
          <button
            type="button"
            className={toolButton(media.side !== "right")}
            onClick={() => edit.onPhotoSide(mediaTarget, "left")}
          >
            Left
          </button>
          <button
            type="button"
            className={toolButton(media.side === "right")}
            onClick={() => edit.onPhotoSide(mediaTarget, "right")}
          >
            Right
          </button>
          <input
            type="range"
            min={INLINE_PHOTO_WIDTH_MIN}
            max={INLINE_PHOTO_WIDTH_MAX}
            step={INLINE_PHOTO_WIDTH_STEP}
            aria-label="Photo size"
            value={resolveInlinePhotoWidth(media.width)}
            onPointerDown={() => edit.onGestureStart()}
            onPointerUp={() => edit.onGestureEnd()}
            onChange={(event) => edit.onPhotoWidth(mediaTarget, Number(event.target.value))}
            className="w-16 accent-[var(--csc-accent)]"
          />
          <button type="button" className={toolButton(false)} onClick={() => edit.onClearPhoto(mediaTarget)}>
            Remove photo
          </button>
        </>
      ) : null}
      {edit.structureOpen && block.type === "table" ? (
        <>
          <button type="button" className={toolButton(false)} onClick={() => edit.onAddTableRow(active.blockIndex)}>
            Add row
          </button>
          <button type="button" className={toolButton(false)} onClick={() => edit.onAddTableColumn(active.blockIndex)}>
            Add column
          </button>
          {active.kind === "table-cell" && block.rows.length > 1 ? (
            <button type="button" className={toolButton(false)} onClick={() => edit.onDeleteTableRow(active.blockIndex, active.row)}>
              Delete row
            </button>
          ) : null}
        </>
      ) : null}
      {edit.structureOpen && active.kind === "list-item" && block.type === "list" && block.items.length > 1 ? (
        <button type="button" className={toolButton(false)} onClick={() => edit.onDeleteListItem(active.blockIndex, active.itemIndex)}>
          Delete bullet
        </button>
      ) : null}
      {edit.structureOpen ? (
        <WidthMenu blocks={slide.blocks} index={active.blockIndex} onChoose={(mode) => edit.onBlockWidth(active.blockIndex, mode)} />
      ) : null}
      {edit.structureOpen ? (
        <AddBlockMenu compact placement="down" label="Add block after" onChoose={(choice) => edit.onInsert(active.blockIndex + 1, choice)} />
      ) : null}
      {edit.structureOpen && block ? (
        <button
          type="button"
          draggable
          aria-label="Drag block"
          className="csc-btn-circle cursor-grab text-[11px] text-white/70"
          onDragStart={(event) => edit.onDragStartBlock(active.blockIndex, event)}
          onDragEnd={() => edit.onDragEndBlock()}
        >
          ⋮⋮
        </button>
      ) : null}
      {edit.structureOpen ? (
        <button type="button" className={toolButton(false)} onClick={() => edit.onDeleteBlock(active.blockIndex)}>
          Delete
        </button>
      ) : null}
    </div>
  );
}
