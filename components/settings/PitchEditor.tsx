"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { CopyBlock, InlineMediaSide, ListItemMedia, PitchSlide } from "@/app/sobeca-song-garden/content";
import { DEFAULT_COPY_COLOR } from "@/lib/sobeca-pitch/copy";
import { PHOTO_LIBRARY } from "@/lib/pitches/photo-library";
import { uploadedLibraryVideos, videoTitleFromFilename, type LibraryVideo } from "@/lib/pitches/video-library";
import { plainPitchText, toggleBoldMarkup } from "@/lib/pitches/rich-text";
import { paragraphIndentChoice, sectionIndentDefault } from "@/lib/pitches/section-indent";
import { SOBECA_PITCH_ID } from "@/lib/pitches/model";
import { pitchDraftKey, shouldApplySavedDraft } from "@/lib/pitches/autosave";
import {
  describeAutosaveStatus,
  describeResetConsequences,
  visibleEditorSlides,
  type AutosaveState,
  type EditorViewMode,
} from "@/lib/pitches/editor-shell";
import {
  addListItem,
  addTableRow,
  blockForAddChoice,
  duplicateBlock,
  duplicateSlide,
  insertBlock,
  insertSlide,
  moveBlock,
  moveSlide,
  removeBlock,
  reorderSlides,
  removeListItem,
  removeSlide,
  removeTableRow,
  reorderBlocks,
  type SlideEdit,
} from "@/lib/pitches/structure";
import { GradedPhoto } from "@/components/pitch/GradedPhoto";
import { PitchLivePreview } from "@/components/pitch/PitchLivePreview";
import { AddBlockMenu, type AddBlockChoice } from "@/components/settings/AddBlockMenu";
import { PitchMediaLibrary } from "@/components/settings/PitchMediaLibrary";
import {
  CROWDSOURCE_CHOIR_LOGO,
  DEFAULT_PITCH_LOGO_ID,
  LOGO_LIBRARY,
  type PitchLogo,
} from "@/lib/pitches/logo-library";
import { ensureBlockKeys, insertBlockKey, moveBlockKey, removeBlockKey } from "@/lib/pitches/block-keys";
import { insertionIndex, scrollDelta } from "@/lib/pitches/drag";
import { pushEditorHistory, redoEditorHistory, undoEditorHistory } from "@/lib/pitches/editor-history";
import {
  INLINE_PHOTO_WIDTH_DEFAULT,
  INLINE_PHOTO_WIDTH_MAX,
  INLINE_PHOTO_WIDTH_MIN,
  INLINE_PHOTO_WIDTH_STEP,
  clampInlinePhotoWidth,
  resolveInlinePhotoWidth,
} from "@/lib/pitches/inline-photo";
import {
  buildSlidePreviewFrames,
  clampPreviewFrameIndex,
  previewFrameIndexForTarget,
  type PreviewEditTarget,
} from "@/lib/pitches/preview-steps";
import { SALMON_OVERLAY_COLOR } from "@/lib/pitches/photo-overlay";
import PitchLogosSection from "@/components/settings/PitchLogosSection";
import PitchOrgField from "@/components/settings/PitchOrgField";
import SettingsSubpage from "@/components/settings/SettingsSubpage";
import { PITCH_CATEGORY_OPTIONS, PITCH_WORK_OPTIONS } from "@/lib/pitches/library";
import { ToggleRow } from "@/components/settings/ui";

type PitchPayload = {
  id: string;
  name: string;
  prompt: string;
  live: boolean;
  protected: boolean;
  href: string;
  builtin: boolean;
  organizationId: string | null;
  organizationName: string | null;
  category: string | null;
  workstream: string | null;
  logo?: string;
  slides: PitchSlide[];
};

type RecoverySnapshot = {
  message: string;
  slides: PitchSlide[];
  activeId: string | null;
};

type ConfirmDialogState =
  | { kind: "reset" }
  | { kind: "delete-slide"; slide: PitchSlide; index: number };

function cloneSlides(slides: PitchSlide[]): PitchSlide[] {
  return JSON.parse(JSON.stringify(slides)) as PitchSlide[];
}

function slideLabel(slide: PitchSlide): string {
  const titled = slide.blocks.find((block) => block.type === "title" || block.type === "heading");
  const raw = titled && "text" in titled ? plainPitchText(titled.text).trim() : "";
  return raw || slide.id;
}

function updateBlock(slide: PitchSlide, index: number, block: CopyBlock): PitchSlide {
  const blocks = slide.blocks.slice();
  blocks[index] = block;
  return { ...slide, blocks };
}

const BLOCK_LABEL: Record<string, string> = {
  title: "Title",
  kicker: "Kicker",
  heading: "Heading",
  heading2: "Heading 2",
  heading3: "Heading 3",
  line: "Line",
  paragraph: "Paragraph",
};

const TEXT_STYLES = ["title", "heading", "heading2", "heading3", "kicker", "line", "paragraph"] as const;

/**
 * Sentence-case editor button built on Design System tokens.
 * Reserves lime (`--csc-accent`) strictly for selected states and primary actions.
 */
function EditorButton({
  children,
  onClick,
  disabled,
  variant = "quiet",
  type = "button",
  title,
  href,
  target,
  expanded,
  ariaLabel,
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variant?: "quiet" | "active" | "primary" | "danger";
  type?: "button" | "submit";
  title?: string;
  href?: string;
  target?: string;
  expanded?: boolean;
  ariaLabel?: string;
}) {
  const base =
    "inline-flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45";
  const styles =
    variant === "primary"
      ? "border-[var(--csc-accent)] bg-[var(--csc-accent)] font-semibold text-black hover:brightness-105"
      : variant === "active"
        ? "border-[var(--csc-accent)] text-[var(--csc-accent)]"
        : variant === "danger"
          ? "border-red-500/50 text-red-200 hover:border-red-400 hover:text-red-100"
          : "border-white/15 text-white/75 hover:border-white/35 hover:text-white";

  if (href) {
    return (
      <a
        href={disabled ? undefined : href}
        title={title}
        target={target}
        rel={target === "_blank" ? "noreferrer" : undefined}
        aria-label={ariaLabel}
        aria-disabled={disabled || undefined}
        className={`${base} ${styles} ${disabled ? "pointer-events-none opacity-45" : ""}`}
      >
        {children}
      </a>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={ariaLabel}
      aria-expanded={expanded}
      className={`${base} ${styles}`}
    >
      {children}
    </button>
  );
}

function SegmentedSwitch<K extends string>({
  ariaLabel,
  value,
  options,
  onChange,
}: {
  ariaLabel: string;
  value: K;
  options: ReadonlyArray<{ key: K; label: string; title?: string }>;
  onChange: (next: K) => void;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex items-center rounded-md border border-[var(--csc-row-divider)] bg-[var(--csc-shell-bg)] p-0.5"
    >
      {options.map((option) => {
        const selected = option.key === value;
        return (
          <button
            key={option.key}
            type="button"
            title={option.title}
            aria-pressed={selected}
            onClick={() => onChange(option.key)}
            className={`rounded px-2.5 py-1 text-xs transition-colors ${
              selected
                ? "border border-[var(--csc-accent)] font-medium text-[var(--csc-accent)]"
                : "border border-transparent text-white/60 hover:text-white"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function RoundButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="csc-btn-circle shrink-0 text-sm text-white/70 disabled:cursor-not-allowed disabled:opacity-35"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function BlockOrder({
  label,
  index,
  count,
  onMove,
  onRemove,
  onDragStart,
  onDragEnd,
}: {
  label: string;
  index: number;
  count: number;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
  onDragStart?: (event: DragEvent) => void;
  onDragEnd?: (event: DragEvent) => void;
}) {
  return (
    <span className="flex items-center gap-1">
      <button
        type="button"
        draggable={Boolean(onDragStart)}
        aria-label={`Drag ${label}`}
        title={`Drag ${label}`}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        className="csc-btn-circle shrink-0 cursor-grab text-xs text-white/70 active:cursor-grabbing"
      >
        ⋮⋮
      </button>
      <RoundButton label={`Move ${label} up`} disabled={index === 0} onClick={() => onMove(-1)}>
        ↑
      </RoundButton>
      <RoundButton label={`Move ${label} down`} disabled={index === count - 1} onClick={() => onMove(1)}>
        ↓
      </RoundButton>
      <RoundButton
        label={count <= 1 ? "A slide needs at least one block" : `Delete ${label}`}
        disabled={count <= 1}
        onClick={onRemove}
      >
        ×
      </RoundButton>
    </span>
  );
}

function FormatToggle({
  active,
  label,
  title,
  onClick,
  children,
}: {
  active: boolean;
  label: string;
  title?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      title={title}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`rounded border px-2 py-0.5 text-xs transition-colors ${
        active
          ? "border-[var(--csc-accent)] font-medium text-[var(--csc-accent)]"
          : "border-transparent text-white/55 hover:border-white/15 hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}

function FitText({
  value,
  onChange,
  onFocusField,
  label,
  styleName,
  onStyle,
  bold = false,
  onToggleBold,
  rule = false,
  onToggleRule,
  indent = false,
  onToggleIndent,
  inlineMedia = null,
  onInlineMedia,
  onUploadInlineMedia,
  onOpenLibrary,
  onEnter,
  onSlash,
  uploadingInline = false,
  tools,
}: {
  value: string;
  onChange: (value: string) => void;
  onFocusField?: () => void;
  label: string;
  styleName?: string;
  onStyle?: (style: (typeof TEXT_STYLES)[number]) => void;
  bold?: boolean;
  onToggleBold?: () => void;
  rule?: boolean;
  onToggleRule?: () => void;
  indent?: boolean;
  onToggleIndent?: () => void;
  inlineMedia?: ListItemMedia | null;
  onInlineMedia?: (next: ListItemMedia | null) => void;
  onUploadInlineMedia?: (file: File) => void;
  onOpenLibrary?: () => void;
  onEnter?: () => void;
  onSlash?: () => void;
  uploadingInline?: boolean;
  tools?: ReactNode;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  }, [value, inlineMedia?.src]);

  function applyBold() {
    const el = ref.current;
    const start = el?.selectionStart ?? 0;
    const end = el?.selectionEnd ?? 0;
    if (el && start !== end) {
      const next = toggleBoldMarkup(value, start, end);
      onChange(next.value);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(next.start, next.end);
      });
      return;
    }
    onToggleBold?.();
  }

  const hasPhoto = Boolean(inlineMedia?.src);
  const currentSide: InlineMediaSide = inlineMedia?.side === "right" ? "right" : "left";

  const typographyClass =
    styleName === "title"
      ? "text-lg font-semibold"
      : styleName === "heading"
        ? "text-base font-semibold"
        : styleName === "heading2"
          ? "text-[15px] font-medium"
          : styleName === "heading3"
            ? "font-mono text-sm"
            : styleName === "kicker"
              ? "font-mono text-xs uppercase tracking-wide"
              : styleName === "line"
                ? "text-xs"
                : "text-sm";

  const textareaNode = (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      aria-label={label}
      onFocus={onFocusField}
      onKeyDown={(event) => {
        if (event.key === "Enter" && onEnter && !event.shiftKey) {
          event.preventDefault();
          onEnter();
          return;
        }
        if (event.key === "/" && value.trim() === "" && onSlash) {
          event.preventDefault();
          onSlash();
        }
      }}
      onChange={(event) => onChange(event.target.value)}
      placeholder={`Write ${label.toLowerCase()}…`}
      className={`min-w-0 flex-1 resize-none bg-transparent leading-relaxed text-white placeholder:text-white/25 focus:outline-none ${typographyClass} ${
        bold ? "font-bold" : ""
      } ${indent && styleName === "paragraph" ? "pl-4" : ""} ${
        rule ? "border-l-2 border-[var(--csc-accent)] pl-3" : ""
      }`}
    />
  );

  const previewThumb = hasPhoto && inlineMedia ? (
    <button
      type="button"
      onClick={() => onOpenLibrary?.()}
      title="Change or remove inline photo"
      aria-label={`Edit inline photo for ${label}`}
      className="h-12 w-20 shrink-0 overflow-hidden rounded border border-[var(--csc-accent)] bg-black"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={inlineMedia.src} alt={inlineMedia.alt ?? ""} className="h-full w-full object-cover" />
    </button>
  ) : null;

  return (
    <div className="group relative border-b border-[var(--csc-row-divider)] py-2.5">
      <div className="pointer-events-none absolute right-0 top-0 z-10 flex max-w-full flex-wrap items-center justify-end gap-2 opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-[.is-dragging]:pointer-events-auto group-[.is-dragging]:opacity-100">
        <div className="flex items-center gap-2">
          {onStyle && styleName ? (
            <select
              aria-label={`${label} style`}
              value={styleName}
              onChange={(event) => {
                const next = event.target.value;
                if ((TEXT_STYLES as readonly string[]).includes(next)) onStyle(next as (typeof TEXT_STYLES)[number]);
              }}
              className="rounded border border-white/15 bg-black px-2 py-0.5 text-xs font-medium text-white/80 focus:border-[var(--csc-accent)] focus:outline-none"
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
            <span className="text-xs font-medium text-white/50">{label}</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {onStyle ? (
            <FormatToggle
              active={bold}
              label={`Bold ${label}`}
              title="Bold the whole line, or select words first"
              onClick={applyBold}
            >
              Bold
            </FormatToggle>
          ) : null}
          {onToggleIndent ? (
            <FormatToggle
              active={indent}
              label={`Indent ${label}`}
              title={
                styleName === "heading2" || styleName === "heading3"
                  ? "Indent paragraphs beneath this heading until the next heading"
                  : "Indent this paragraph"
              }
              onClick={onToggleIndent}
            >
              Indent
            </FormatToggle>
          ) : null}
          {onToggleRule ? (
            <FormatToggle
              active={rule}
              label={`Accent bar on ${label}`}
              title="Add a vertical accent bar beside this paragraph"
              onClick={onToggleRule}
            >
              Bar
            </FormatToggle>
          ) : null}
          {onOpenLibrary ? (
            <FormatToggle
              active={hasPhoto}
              label={`Inline photo for ${label}`}
              title="Choose a supporting photo from the media library"
              onClick={onOpenLibrary}
            >
              Photo
            </FormatToggle>
          ) : null}
          {hasPhoto && inlineMedia && onInlineMedia ? (
            <SegmentedSwitch
              ariaLabel="Inline photo side"
              value={currentSide}
              options={[
                { key: "left", label: "Left" },
                { key: "right", label: "Right" },
              ]}
              onChange={(side) =>
                onInlineMedia({
                  src: inlineMedia.src,
                  alt: inlineMedia.alt,
                  ...(inlineMedia.width ? { width: inlineMedia.width } : {}),
                  ...(side === "right" ? { side: "right" } : {}),
                })
              }
            />
          ) : null}
          {tools}
        </div>
      </div>

      <div className="mt-1.5 flex items-center gap-3">
        {currentSide === "left" ? previewThumb : null}
        {textareaNode}
        {currentSide === "right" ? previewThumb : null}
      </div>

      {hasPhoto && inlineMedia && onInlineMedia ? (
        <label className="mt-2 hidden items-center gap-2 text-xs text-white/65 group-hover:flex group-focus-within:flex">
          <span className="w-16 shrink-0 tabular-nums">Size {resolveInlinePhotoWidth(inlineMedia.width)}%</span>
          <input
            type="range"
            min={INLINE_PHOTO_WIDTH_MIN}
            max={INLINE_PHOTO_WIDTH_MAX}
            step={INLINE_PHOTO_WIDTH_STEP}
            aria-label={`Photo size for ${label}`}
            value={resolveInlinePhotoWidth(inlineMedia.width)}
            onChange={(event) => {
              const width = clampInlinePhotoWidth(Number(event.target.value));
              onInlineMedia({
                src: inlineMedia.src,
                alt: inlineMedia.alt,
                ...(inlineMedia.side === "right" ? { side: "right" } : {}),
                ...(width && width !== INLINE_PHOTO_WIDTH_DEFAULT ? { width } : {}),
              });
            }}
            className="w-full max-w-[12rem] accent-[var(--csc-accent)]"
          />
        </label>
      ) : null}
      {hasPhoto && onInlineMedia ? (
        <button
          type="button"
          onClick={() => onInlineMedia(null)}
          className="mt-1 hidden text-xs text-white/55 hover:text-white group-hover:inline group-focus-within:inline"
        >
          Remove photo
        </button>
      ) : null}
    </div>
  );
}

export default function PitchEditor({
  id,
  initialName = "",
  displayClass = "",
  monoClass = "",
}: {
  id: string;
  initialName?: string;
  displayClass?: string;
  monoClass?: string;
}) {
  const router = useRouter();
  const [pitch, setPitch] = useState<PitchPayload | null>(null);
  const [name, setName] = useState(initialName);
  const [prompt, setPrompt] = useState("");
  const [slides, setSlides] = useState<PitchSlide[] | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<EditorViewMode>("single");
  const [previewStepBySlide, setPreviewStepBySlide] = useState<Record<string, number>>({});
  const [compactPreviewOpen, setCompactPreviewOpen] = useState(true);
  const [autosaveState, setAutosaveState] = useState<AutosaveState>("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [uploadingInlineKey, setUploadingInlineKey] = useState<string | null>(null);
  const [blockKeys, setBlockKeys] = useState<Record<string, string[]>>({});
  const blockKeysRef = useRef(blockKeys);
  blockKeysRef.current = blockKeys;
  const pastRef = useRef<Array<{ slides: PitchSlide[]; keys: Record<string, string[]> }>>([]);
  const futureRef = useRef<Array<{ slides: PitchSlide[]; keys: Record<string, string[]> }>>([]);
  const historyArm = useRef<string | null>(null);
  const dragRef = useRef<{ slideId: string; index: number } | null>(null);
  const slideDragRef = useRef<{ index: number } | null>(null);
  const slideListRef = useRef<HTMLElement>(null);
  const pointerRef = useRef<number | null>(null);
  const scrollRaf = useRef<number | null>(null);
  const dropLineRef = useRef<{ kind: "slide" | "block"; slideId: string | null; gap: number } | null>(null);
  const lineEl = useRef<HTMLDivElement>(null);
  const focusRef = useRef<{ slideId: string; blockIndex: number; itemIndex?: number } | null>(null);
  const [mediaTarget, setMediaTarget] = useState<
    | { kind: "slide"; slideId: string }
    | { kind: "block"; slideId: string; blockIndex: number }
    | { kind: "list-item"; slideId: string; blockIndex: number; itemIndex: number }
    | null
  >(null);
  const [slashTarget, setSlashTarget] = useState<{ slideId: string; blockIndex: number } | null>(null);
  const [closingOpenBySlide, setClosingOpenBySlide] = useState<Record<string, boolean>>({});
  const [pagePassword, setPagePassword] = useState("");
  const [passwordOn, setPasswordOn] = useState(false);
  const [live, setLive] = useState(true);
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const [organizationName, setOrganizationName] = useState<string | null>(null);
  const [category, setCategory] = useState("");
  const [workstream, setWorkstream] = useState("");
  const [logo, setLogo] = useState(DEFAULT_PITCH_LOGO_ID);
  const [logos, setLogos] = useState<PitchLogo[]>([...LOGO_LIBRARY]);
  const [href, setHref] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);
  const [otherVideos, setOtherVideos] = useState<LibraryVideo[]>([]);

  const [shareOpen, setShareOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pitchMenuOpen, setPitchMenuOpen] = useState(false);
  const [openSlideMenuId, setOpenSlideMenuId] = useState<string | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [recoverySnapshot, setRecoverySnapshot] = useState<RecoverySnapshot | null>(null);

  const shareWrapRef = useRef<HTMLDivElement>(null);
  const pitchMenuWrapRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);
  const savedCategory = useRef("");
  const savedWorkstream = useRef("");
  const savedLogo = useRef(DEFAULT_PITCH_LOGO_ID);
  const savedHref = useRef("");
  const slidesRef = useRef<PitchSlide[] | null>(null);
  const nameRef = useRef(initialName);
  const promptRef = useRef("");
  const savedKey = useRef<string | null>(null);
  const saveGeneration = useRef(0);
  const saveAbort = useRef<AbortController | null>(null);
  const saveTimer = useRef<number | null>(null);
  const saveDraftRef = useRef<(reset: boolean) => Promise<boolean>>(async () => false);
  slidesRef.current = slides;
  nameRef.current = name;
  promptRef.current = prompt;

  const sobeca = id === SOBECA_PITCH_ID;
  const displayTitle = sobeca ? "Song Garden pitch" : name.trim() || initialName || "Pitch";

  function showToast(message: string) {
    setToast(message);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToast(null);
    }, 3000);
  }

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  function currentDraftKey() {
    const currentSlides = slidesRef.current;
    if (!currentSlides) return null;
    return pitchDraftKey({ name: nameRef.current, prompt: promptRef.current, slides: currentSlides });
  }

  function applyPitch(next: PitchPayload) {
    savedKey.current = pitchDraftKey({ name: next.name, prompt: next.prompt, slides: next.slides });
    setPitch(next);
    setName(next.name);
    setPrompt(next.prompt);
    setSlides(next.slides);
    setLive(next.live);
    setOrganizationId(next.organizationId ?? null);
    setOrganizationName(next.organizationName ?? null);
    setActiveId((current) =>
      next.slides.some((slide) => slide.id === current) ? current : next.slides[0]?.id ?? null
    );
    setAutosaveState("saved");
    setSaveError(null);
  }

  function queueSave(delay: number) {
    if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      saveTimer.current = null;
      void saveDraftRef.current(false);
    }, delay);
  }

  function flushSaveNow() {
    if (saveTimer.current !== null) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    void saveDraftRef.current(false);
  }

  async function saveDraft(reset: boolean): Promise<boolean> {
    const currentSlides = slidesRef.current;
    if (!currentSlides) return false;
    const sentKey = pitchDraftKey({ name: nameRef.current, prompt: promptRef.current, slides: currentSlides });
    if (!reset && sentKey === savedKey.current) {
      setAutosaveState("saved");
      setSaveError(null);
      return true;
    }
    saveAbort.current?.abort();
    const controller = new AbortController();
    saveAbort.current = controller;
    const generation = ++saveGeneration.current;
    setAutosaveState("saving");
    setSaveError(null);
    try {
      const res = await fetch(`/api/pitches/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          reset
            ? { reset: true, name: nameRef.current, prompt: promptRef.current }
            : { slides: currentSlides, name: nameRef.current, prompt: promptRef.current }
        ),
        signal: controller.signal,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Save failed");
      if (generation !== saveGeneration.current) return false;
      const next = data.pitch as PitchPayload;
      const latestKey = currentDraftKey();
      if (!reset && (latestKey === null || !shouldApplySavedDraft(latestKey, sentKey))) {
        setAutosaveState("dirty");
        queueSave(200);
        return true;
      }
      applyPitch(next);
      return true;
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return false;
      if (generation !== saveGeneration.current) return false;
      const message = err instanceof Error ? err.message : "Save failed";
      setAutosaveState("error");
      setSaveError(message);
      return false;
    }
  }
  saveDraftRef.current = saveDraft;

  useEffect(() => {
    let cancelled = false;
    savedKey.current = null;
    setLoadError(null);
    fetch(`/api/pitches/${id}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Could not load the pitch");
        const next = data.pitch as PitchPayload;
        if (cancelled) return;
        savedKey.current = pitchDraftKey({ name: next.name, prompt: next.prompt, slides: next.slides });
        setPitch(next);
        setName(next.name);
        setPrompt(next.prompt);
        setSlides(next.slides);
        setLive(next.live);
        setPasswordOn(next.protected);
        setOrganizationId(next.organizationId ?? null);
        setOrganizationName(next.organizationName ?? null);
        savedCategory.current = next.category ?? "";
        savedWorkstream.current = next.workstream ?? "";
        savedLogo.current = next.logo ?? DEFAULT_PITCH_LOGO_ID;
        savedHref.current = next.href;
        setCategory(savedCategory.current);
        setWorkstream(savedWorkstream.current);
        setLogo(savedLogo.current);
        if (Array.isArray(data.logos)) setLogos(data.logos as PitchLogo[]);
        setHref(savedHref.current);
        setActiveId(next.slides?.[0]?.id ?? null);
        setAutosaveState("saved");
        setSaveError(null);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : "Could not load the pitch");
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/pitches", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || cancelled) return;
        const pitches = Array.isArray(data.pitches) ? data.pitches : [];
        setOtherVideos(
          uploadedLibraryVideos(
            pitches
              .filter((item: { id?: string }) => item.id !== id)
              .map((item: { name?: string; slides?: PitchSlide[] }) => ({
                name: item.name ?? "",
                slides: Array.isArray(item.slides) ? item.slides : [],
              }))
          )
        );
      })
      .catch(() => {
        if (!cancelled) setOtherVideos([]);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!slides || savedKey.current === null) return;
    const key = pitchDraftKey({ name, prompt, slides });
    if (key === savedKey.current) {
      setAutosaveState((current) => (current === "saving" ? current : "saved"));
      return;
    }
    setAutosaveState("dirty");
    setSaveError(null);
    queueSave(600);
    return () => {
      if (saveTimer.current !== null) {
        window.clearTimeout(saveTimer.current);
        saveTimer.current = null;
      }
    };
  }, [name, prompt, slides]);

  useEffect(() => {
    const flush = () => {
      const currentSlides = slidesRef.current;
      if (!currentSlides || savedKey.current === null) return;
      const key = pitchDraftKey({ name: nameRef.current, prompt: promptRef.current, slides: currentSlides });
      if (key === savedKey.current) return;
      saveAbort.current?.abort();
      if (saveTimer.current !== null) {
        window.clearTimeout(saveTimer.current);
        saveTimer.current = null;
      }
      void fetch(`/api/pitches/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slides: currentSlides, name: nameRef.current, prompt: promptRef.current }),
        keepalive: true,
      });
    };
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, [id]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const key = event.key.toLowerCase();
      if ((event.metaKey || event.ctrlKey) && key === "s") {
        event.preventDefault();
        flushSaveNow();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && key === "z") {
        event.preventDefault();
        if (event.shiftKey) redoHistory();
        else undoHistory();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && key === "b") {
        event.preventDefault();
        toggleFocusedBold();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && key === "d") {
        event.preventDefault();
        duplicateFocusedBlock();
        return;
      }
      if (event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
        event.preventDefault();
        moveFocusedBlock(event.key === "ArrowUp" ? -1 : 1);
        return;
      }
      if (event.key === "Escape") {
        if (confirmDialog) {
          setConfirmDialog(null);
          return;
        }
        if (openSlideMenuId) {
          setOpenSlideMenuId(null);
          return;
        }
        if (pitchMenuOpen) {
          setPitchMenuOpen(false);
          return;
        }
        if (shareOpen) {
          setShareOpen(false);
          return;
        }
        if (settingsOpen) {
          setSettingsOpen(false);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmDialog, openSlideMenuId, pitchMenuOpen, shareOpen, settingsOpen, id]);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (shareOpen && !shareWrapRef.current?.contains(target)) {
        setShareOpen(false);
      }
      if (pitchMenuOpen && !pitchMenuWrapRef.current?.contains(target)) {
        setPitchMenuOpen(false);
      }
      if (openSlideMenuId) {
        const menuEl = document.getElementById(`slide-menu-${openSlideMenuId}`);
        if (menuEl && !menuEl.contains(target)) {
          setOpenSlideMenuId(null);
        }
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [shareOpen, pitchMenuOpen, openSlideMenuId]);

  async function saveAddress(raw: string) {
    const next = raw.trim();
    if (!next || next === savedHref.current) {
      setHref(savedHref.current);
      return;
    }
    const res = await fetch(`/api/pitches/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: next }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error ?? "Could not save that address");
      setHref(savedHref.current);
      return;
    }
    const saved = data.pitch?.href ?? next;
    savedHref.current = saved;
    setHref(saved);
    setPitch((current) => (current ? { ...current, href: saved } : current));
    showToast("Address updated");
  }

  async function copyPublicLink() {
    const targetPath = href || pitch?.href || "/";
    const url = new URL(targetPath, window.location.origin).toString();
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        throw new Error("clipboard unavailable");
      }
    } catch {
      const area = document.createElement("textarea");
      area.value = url;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.left = "-9999px";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      if (!ok) {
        showToast("Could not copy link");
        return;
      }
    }
    setCopiedLink(true);
    showToast("Link copied");
    window.setTimeout(() => setCopiedLink(false), 1800);
  }

  async function toggleLive() {
    setSaving(true);
    try {
      const res = await fetch(`/api/pitches/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ live: !live }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not update the page");
      const nextLive = Boolean(data.pitch?.live);
      setLive(nextLive);
      showToast(nextLive ? "Pitch is live" : "Pitch is hidden");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not update the page");
    } finally {
      setSaving(false);
    }
  }

  async function duplicateCurrentPitch() {
    setSaving(true);
    setPitchMenuOpen(false);
    try {
      const res = await fetch(`/api/pitches/${id}/duplicate`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not duplicate the pitch");
      router.push(`/admin/settings/pitches/${data.pitch.id}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not duplicate the pitch");
      setSaving(false);
    }
  }

  async function confirmResetDeck() {
    const beforeSlides = slidesRef.current ? cloneSlides(slidesRef.current) : null;
    const beforeHistory = historySnapshot();
    const beforeActiveId = activeId;
    setConfirmDialog(null);
    setSaving(true);
    if (saveTimer.current !== null) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    const ok = await saveDraft(true);
    setSaving(false);
    if (ok && beforeSlides) {
      if (beforeHistory) {
        pastRef.current = pushEditorHistory(pastRef.current, beforeHistory);
        futureRef.current = [];
        historyArm.current = null;
      }
      setRecoverySnapshot({
        message: sobeca ? "Song Garden sections reset to defaults." : "Deck reset to starting template.",
        slides: beforeSlides,
        activeId: beforeActiveId,
      });
    }
  }

  function restoreSnapshot() {
    if (!recoverySnapshot) return;
    const restored = cloneSlides(recoverySnapshot.slides);
    slidesRef.current = restored;
    setSlides(restored);
    if (recoverySnapshot.activeId) {
      setActiveId(recoverySnapshot.activeId);
    }
    setRecoverySnapshot(null);
    setAutosaveState("dirty");
    if (saveTimer.current !== null) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    void saveDraftRef.current(false);
    showToast("Previous slides restored");
  }

  async function replaceMedia(slide: PitchSlide, file: File, kind: "image" | "video") {
    setUploadingId(slide.id);
    try {
      const prepared = await fetch(`/api/pitches/${id}/background`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slideId: slide.id,
          name: file.name,
          contentType: file.type,
          size: file.size,
          kind,
        }),
      });
      const prep = await prepared.json();
      if (!prepared.ok) throw new Error(prep.error ?? "Could not prepare upload");
      const put = await fetch(prep.upload.signedUrl, {
        method: "PUT",
        headers: { "Content-Type": prep.upload.contentType },
        body: file,
      });
      if (!put.ok) throw new Error("Upload failed");
      const url = prep.upload.publicUrl as string;
      const next = (slidesRef.current ?? []).map((item) => {
        if (item.id !== slide.id) return item;
        if (kind === "video") return { ...item, video: url, videoLabel: videoTitleFromFilename(file.name) || undefined };
        return { ...item, image: url };
      });
      slidesRef.current = next;
      setSlides(next);
      showToast(kind === "video" ? "Video uploaded" : "Photo uploaded");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingId(null);
    }
  }

  async function uploadInlinePhoto(
    slideId: string,
    targetKey: string,
    file: File,
    apply: (url: string, alt: string) => void
  ) {
    setUploadingInlineKey(targetKey);
    try {
      const prepared = await fetch(`/api/pitches/${id}/background`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slideId: `${slideId}-inline`,
          name: file.name,
          contentType: file.type,
          size: file.size,
          kind: "image",
        }),
      });
      const prep = await prepared.json();
      if (!prepared.ok) throw new Error(prep.error ?? "Could not prepare upload");
      const put = await fetch(prep.upload.signedUrl, {
        method: "PUT",
        headers: { "Content-Type": prep.upload.contentType },
        body: file,
      });
      if (!put.ok) throw new Error("Upload failed");
      const url = prep.upload.publicUrl as string;
      const alt = videoTitleFromFilename(file.name) || "Supporting image";
      apply(url, alt);
      showToast("Supporting photo uploaded");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingInlineKey(null);
    }
  }

  useEffect(() => {
    if (!slides) return;
    setBlockKeys((current) => {
      let changed = false;
      const next = { ...current };
      for (const slide of slides) {
        const existing = current[slide.id];
        if (!existing || existing.length !== slide.blocks.length) {
          next[slide.id] = ensureBlockKeys(existing, slide.blocks.length);
          changed = true;
        }
      }
      return changed ? next : current;
    });
  }, [slides]);

  if (!slides || !pitch) {
    return (
      <SettingsSubpage
        eyebrow="Pitches"
        title={displayTitle}
        backHref="/admin/settings/pitches"
        backLabel="← Pitches"
      >
        <p className="text-sm text-white/70">{loadError ?? "Loading pitch…"}</p>
      </SettingsSubpage>
    );
  }

  const deck = slides;
  const libraryVideos = uploadedLibraryVideos([
    { name, slides: deck },
    { slides: otherVideos.map((video) => ({ video: video.src, videoLabel: video.label })) },
  ]);
  const structureOpen = pitch.id !== SOBECA_PITCH_ID;
  const unitNoun = sobeca ? "Section" : "Slide";
  const unitNounPlural = sobeca ? "sections" : "slides";

  const { entries: visibleEntries, activeIndex, resolvedActiveId } = visibleEditorSlides(
    deck,
    activeId,
    viewMode
  );
  const autosaveInfo = describeAutosaveStatus(autosaveState, saveError);
  const resetInfo = describeResetConsequences({
    id: pitch.id,
    name: displayTitle,
    builtin: pitch.builtin,
  });

  const activeLogoItem = logos.find((item) => item.id === logo);
  const resolvedPreviewLogo = structureOpen
    ? activeLogoItem ?? CROWDSOURCE_CHOIR_LOGO
    : CROWDSOURCE_CHOIR_LOGO;
  const coBrandName =
    structureOpen && activeLogoItem?.coBrandCrowdsourceChoir && activeLogoItem.id !== DEFAULT_PITCH_LOGO_ID
      ? activeLogoItem.brand
      : null;

  const previewSlideIndex = activeIndex >= 0 ? activeIndex : 0;
  const previewSlide = deck[previewSlideIndex] ?? null;
  const previewFrames = previewSlide ? buildSlidePreviewFrames(previewSlide) : [];
  const previewFrameIndex = previewSlide
    ? clampPreviewFrameIndex(previewStepBySlide[previewSlide.id] ?? 0, previewFrames.length)
    : 0;

  function syncPreviewTarget(nextSlide: PitchSlide, target: PreviewEditTarget) {
    if (activeId !== nextSlide.id) {
      setActiveId(nextSlide.id);
    }
    const frames = buildSlidePreviewFrames(nextSlide);
    const matched = previewFrameIndexForTarget(frames, target);
    if (matched !== null) {
      setPreviewStepBySlide((current) =>
        current[nextSlide.id] === matched ? current : { ...current, [nextSlide.id]: matched }
      );
    }
  }

  function setPreviewFrameForSlide(slideId: string, nextFrame: number) {
    setPreviewStepBySlide((current) => ({ ...current, [slideId]: nextFrame }));
  }

  function selectSlide(sectionId: string) {
    setActiveId(sectionId);
    setOpenSlideMenuId(null);
    if (viewMode === "all") {
      document.getElementById(`pitch-${sectionId}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function patchSlide(
    sectionId: string,
    recipe: (slide: PitchSlide) => PitchSlide,
    previewTarget?: PreviewEditTarget
  ) {
    const base = slidesRef.current ?? deck;
    let updatedSlide: PitchSlide | null = null;
    const next = base.map((item) => {
      if (item.id !== sectionId) return item;
      updatedSlide = recipe(item);
      return updatedSlide;
    });
    slidesRef.current = next;
    setSlides(next);
    if (previewTarget && updatedSlide) {
      syncPreviewTarget(updatedSlide, previewTarget);
    }
  }

  function commit(result: SlideEdit) {
    if ("error" in result) {
      showToast(result.error);
      return null;
    }
    slidesRef.current = result.slides;
    setSlides(result.slides);
    return result;
  }

  function historySnapshot() {
    const current = slidesRef.current;
    if (!current) return null;
    const keys: Record<string, string[]> = {};
    for (const [id, list] of Object.entries(blockKeysRef.current)) keys[id] = list.slice();
    return { slides: cloneSlides(current), keys };
  }

  function rememberHistory() {
    const snap = historySnapshot();
    if (!snap) return;
    pastRef.current = pushEditorHistory(pastRef.current, snap);
    futureRef.current = [];
    historyArm.current = null;
  }

  function restoreHistory(snap: { slides: PitchSlide[]; keys: Record<string, string[]> }) {
    slidesRef.current = snap.slides;
    blockKeysRef.current = snap.keys;
    setSlides(snap.slides);
    setBlockKeys(snap.keys);
  }

  function undoHistory() {
    const current = historySnapshot();
    if (!current) return;
    const step = undoEditorHistory(pastRef.current, futureRef.current, current);
    if (!step) return;
    pastRef.current = step.past;
    futureRef.current = step.future;
    restoreHistory(step.current);
  }

  function redoHistory() {
    const current = historySnapshot();
    if (!current) return;
    const step = redoEditorHistory(pastRef.current, futureRef.current, current);
    if (!step) return;
    pastRef.current = step.past;
    futureRef.current = step.future;
    restoreHistory(step.current);
  }

  function armHistory(key: string) {
    if (historyArm.current === key) return;
    rememberHistory();
    historyArm.current = key;
  }

  function writeKeys(slideId: string, keys: string[]) {
    const next = { ...blockKeysRef.current, [slideId]: keys };
    blockKeysRef.current = next;
    setBlockKeys(next);
  }

  function keysFor(slideId: string, count: number) {
    return ensureBlockKeys(blockKeysRef.current[slideId], count);
  }

  function showDropLine(
    next: { kind: "slide" | "block"; slideId: string | null; gap: number } | null,
    rect?: DOMRect,
    before?: boolean
  ) {
    dropLineRef.current = next;
    const el = lineEl.current;
    if (!el) return;
    if (!next || !rect) {
      el.style.display = "none";
      return;
    }
    const y = before ? rect.top : Math.max(rect.top, rect.bottom - 2);
    el.style.display = "block";
    el.style.top = `${y}px`;
    el.style.left = `${rect.left}px`;
    el.style.width = `${rect.width}px`;
  }

  function ensureScrollLoop() {
    if (scrollRaf.current != null) return;
    const tick = () => {
      const y = pointerRef.current;
      if (y != null) {
        if (slideDragRef.current && slideListRef.current) {
          const rect = slideListRef.current.getBoundingClientRect();
          const delta = scrollDelta(y, rect.top, rect.bottom);
          if (delta) slideListRef.current.scrollTop += delta;
        }
        if (dragRef.current) {
          const delta = scrollDelta(y, 0, window.innerHeight);
          if (delta) window.scrollBy(0, delta);
        }
      }
      scrollRaf.current = requestAnimationFrame(tick);
    };
    scrollRaf.current = requestAnimationFrame(tick);
  }

  function clearDraggingMarks() {
    document.querySelectorAll(".is-dragging").forEach((el) => el.classList.remove("is-dragging"));
  }

  function stopScrollLoop() {
    if (scrollRaf.current != null) cancelAnimationFrame(scrollRaf.current);
    scrollRaf.current = null;
    pointerRef.current = null;
  }

  function finishBlockDrag() {
    const drag = dragRef.current;
    const line = dropLineRef.current;
    dragRef.current = null;
    showDropLine(null);
    stopScrollLoop();
    clearDraggingMarks();
    if (!drag || !line || line.kind !== "block" || line.slideId !== drag.slideId) return;
    const count = (slidesRef.current ?? []).find((item) => item.id === drag.slideId)?.blocks.length ?? 0;
    const to = insertionIndex(drag.index, line.gap);
    if (to === drag.index || to < 0 || to >= count) return;
    rememberHistory();
    const result = reorderBlocks(slidesRef.current ?? [], drag.slideId, drag.index, to);
    if ("error" in result) return;
    commit(result);
    writeKeys(drag.slideId, moveBlockKey(keysFor(drag.slideId, count), drag.index, to));
  }

  function finishSlideDrag() {
    const drag = slideDragRef.current;
    const line = dropLineRef.current;
    slideDragRef.current = null;
    showDropLine(null);
    stopScrollLoop();
    if (!drag || !line || line.kind !== "slide") return;
    const count = (slidesRef.current ?? []).length;
    const to = insertionIndex(drag.index, line.gap);
    if (to === drag.index || to < 0 || to >= count) return;
    rememberHistory();
    commit(reorderSlides(slidesRef.current ?? [], drag.index, to));
  }

  function placeBlock(slideId: string, index: number, choice: AddBlockChoice) {
    const current = slidesRef.current ?? [];
    const result = insertBlock(current, slideId, index, blockForAddChoice(choice));
    if ("error" in result) {
      showToast(result.error);
      return;
    }
    rememberHistory();
    commit(result);
    const count = current.find((item) => item.id === slideId)?.blocks.length ?? index;
    writeKeys(slideId, insertBlockKey(keysFor(slideId, count), index, `b-${Math.random().toString(36).slice(2, 10)}`));
    revealBlock(slideId, index);
  }

  function replaceFocusedBlock(slideId: string, index: number, choice: AddBlockChoice) {
    const current = slidesRef.current ?? [];
    const removed = removeBlock(current, slideId, index);
    if ("error" in removed) {
      showToast(removed.error);
      return;
    }
    const inserted = insertBlock(removed.slides, slideId, index, blockForAddChoice(choice));
    if ("error" in inserted) {
      showToast(inserted.error);
      return;
    }
    rememberHistory();
    commit(inserted);
    setSlashTarget(null);
  }

  function duplicateFocusedBlock() {
    const focus = focusRef.current;
    if (!focus) return;
    const current = slidesRef.current ?? [];
    const result = duplicateBlock(current, focus.slideId, focus.blockIndex);
    if ("error" in result) {
      showToast(result.error);
      return;
    }
    rememberHistory();
    commit(result);
    const count = current.find((item) => item.id === focus.slideId)?.blocks.length ?? 0;
    writeKeys(
      focus.slideId,
      insertBlockKey(keysFor(focus.slideId, count), focus.blockIndex + 1, `b-${Math.random().toString(36).slice(2, 10)}`)
    );
  }

  function moveFocusedBlock(direction: -1 | 1) {
    const focus = focusRef.current;
    if (!focus) return;
    const current = slidesRef.current ?? [];
    const from = focus.blockIndex;
    const to = from + direction;
    const result = reorderBlocks(current, focus.slideId, from, to);
    if ("error" in result) return;
    const slide = result.slides.find((item) => item.id === focus.slideId);
    const moved = slide?.blocks[to];
    if (!slide || !moved || slide.blocks === current.find((item) => item.id === focus.slideId)?.blocks) return;
    rememberHistory();
    commit(result);
    writeKeys(focus.slideId, moveBlockKey(keysFor(focus.slideId, slide.blocks.length), from, to));
    focusRef.current = { ...focus, blockIndex: to };
  }

  function toggleFocusedBold() {
    const focus = focusRef.current;
    if (!focus || typeof focus.itemIndex === "number") return;
    const slide = (slidesRef.current ?? []).find((item) => item.id === focus.slideId);
    const block = slide?.blocks[focus.blockIndex];
    if (!block || !("text" in block)) return;
    rememberHistory();
    patchSlide(focus.slideId, (current) => {
      const existing = current.blocks[focus.blockIndex];
      if (!existing || !("text" in existing)) return current;
      return updateBlock(current, focus.blockIndex, { ...existing, bold: existing.bold ? undefined : true });
    });
  }

  function addSlide(afterId: string | null) {
    const current = slidesRef.current ?? deck;
    rememberHistory();
    const result = commit(insertSlide(current, afterId));
    if (!result?.id) return;
    setActiveId(result.id);
    setOpenSlideMenuId(null);
    if (viewMode === "all") {
      window.setTimeout(() => {
        document.getElementById(`pitch-${result.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 0);
    }
  }

  function handleDuplicateSlide(slideId: string) {
    const current = slidesRef.current ?? deck;
    rememberHistory();
    const result = commit(duplicateSlide(current, slideId));
    if (!result?.id) return;
    setActiveId(result.id);
    setOpenSlideMenuId(null);
    showToast("Slide duplicated");
    if (viewMode === "all") {
      window.setTimeout(() => {
        document.getElementById(`pitch-${result.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 0);
    }
  }

  function confirmDeleteSlide(slide: PitchSlide, index: number) {
    const current = slidesRef.current ?? deck;
    if (current.length <= 1) return;
    const beforeSlides = cloneSlides(current);
    const beforeActiveId = resolvedActiveId;
    const label = slideLabel(slide).slice(0, 80) || `${unitNoun} ${index + 1}`;
    const neighbor = current[index + 1]?.id ?? current[index - 1]?.id ?? null;
    setConfirmDialog(null);
    setOpenSlideMenuId(null);
    rememberHistory();
    if (commit(removeSlide(current, slide.id))) {
      const nextKeys = { ...blockKeysRef.current };
      delete nextKeys[slide.id];
      blockKeysRef.current = nextKeys;
      setBlockKeys(nextKeys);
      setActiveId(neighbor);
      setRecoverySnapshot({
        message: `Deleted ${unitNoun.toLowerCase()} ${index + 1}, "${label}".`,
        slides: beforeSlides,
        activeId: beforeActiveId,
      });
    }
  }

  function revealBlock(slideId: string, blockIndex: number) {
    window.setTimeout(() => {
      document.getElementById(`block-${slideId}-${blockIndex}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 0);
  }

  const headerMeta =
    organizationName || coBrandName ? (
      <div className="flex flex-wrap items-center gap-2 text-xs text-white/55">
        {organizationId && organizationName ? (
          <Link href={`/admin/sales/organizations/${organizationId}`} className="csc-link">
            {organizationName}
          </Link>
        ) : null}
        {organizationId && organizationName && coBrandName ? <span aria-hidden>·</span> : null}
        {coBrandName ? <span>{coBrandName}</span> : null}
      </div>
    ) : undefined;

  return (
    <SettingsSubpage
      eyebrow="Pitches"
      title={displayTitle}
      actions={headerMeta}
      backHref="/admin/settings/pitches"
      backLabel="← Pitches"
    >
      <div>
        <div
          ref={lineEl}
          aria-hidden
          className="pointer-events-none fixed z-[70] hidden h-0.5 bg-[var(--csc-accent)]"
        />
        {/* Persistent compact workspace top bar */}
        <div className="sticky top-0 z-30 -mx-1 border-y border-[var(--csc-row-divider)] bg-[var(--csc-shell-bg)] px-1 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <SegmentedSwitch<EditorViewMode>
                ariaLabel="Slide editing view"
                value={viewMode}
                options={[
                  {
                    key: "single",
                    label: sobeca ? "One section" : "One slide",
                    title: "Focus on one slide at a time",
                  },
                  {
                    key: "all",
                    label: "Edit all",
                    title: "Review and edit the full pitch from top to bottom",
                  },
                ]}
                onChange={setViewMode}
              />

              <span className="hidden text-xs tabular-nums text-white/50 sm:inline">
                {viewMode === "single" && activeIndex >= 0
                  ? `${unitNoun} ${activeIndex + 1} of ${deck.length}`
                  : `${deck.length} ${unitNounPlural}`}
              </span>

              <span className="hidden h-3.5 w-px bg-[var(--csc-row-divider)] sm:inline" aria-hidden />

              {/* Honest autosave status (#12) */}
              <div className="flex items-center gap-2 text-xs" aria-live="polite">
                <span
                  className={
                    autosaveInfo.tone === "error"
                      ? "text-amber-200"
                      : autosaveInfo.tone === "active"
                        ? "text-white/85"
                        : "text-white/50"
                  }
                >
                  {autosaveInfo.label}
                </span>
                {autosaveInfo.canRetry ? (
                  <button type="button" onClick={flushSaveNow} className="csc-link font-medium">
                    Retry
                  </button>
                ) : null}
                {toast ? <span className="text-[var(--csc-accent)]">· {toast}</span> : null}
              </div>
            </div>

            {/* Grouped Preview, Share & Publish, Pitch Settings, and Contextual Menu (#8, #13, #14) */}
            <div className="flex flex-wrap items-center gap-2">
              <EditorButton href={href || pitch.href} target="_blank" title="Open public pitch in a new tab">
                <span>Open</span>
                <span aria-hidden className="text-white/55">
                  ↗
                </span>
              </EditorButton>

              <div ref={shareWrapRef} className="relative">
                <EditorButton
                  variant={shareOpen ? "active" : "quiet"}
                  expanded={shareOpen}
                  onClick={() => {
                    setShareOpen((open) => !open);
                    setPitchMenuOpen(false);
                  }}
                >
                  <span
                    aria-hidden
                    className={`h-2 w-2 rounded-full ${live ? "bg-[var(--csc-accent)]" : "bg-white/30"}`}
                  />
                  <span>Share</span>
                  {!live ? <span className="text-white/50">· Hidden</span> : null}
                  {passwordOn ? <LockIcon /> : null}
                </EditorButton>

                {shareOpen ? (
                  <div
                    role="dialog"
                    aria-label="Share and access settings"
                    className="absolute right-0 z-40 mt-2 w-[min(23rem,calc(100vw-2rem))] space-y-4 rounded-lg border border-[var(--csc-row-divider)] bg-[var(--csc-shell-bg)] p-4 shadow-2xl"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-white">Share & access</p>
                      <RoundButton label="Close share panel" onClick={() => setShareOpen(false)}>
                        ×
                      </RoundButton>
                    </div>

                    <ToggleRow
                      label={live ? "Live page" : "Page hidden"}
                      hint={
                        live
                          ? "Visitors with access can open this pitch."
                          : "Visitors see an unavailable screen until turned on."
                      }
                      checked={live}
                      disabled={saving}
                      onChange={() => void toggleLive()}
                    />

                    <div className="space-y-2 border-t border-[var(--csc-row-divider)] pt-3">
                      <label className="block">
                        <span className="text-xs font-medium text-white/60">Public address</span>
                        <input
                          value={href}
                          aria-label="Public address"
                          spellCheck={false}
                          onChange={(event) => setHref(event.target.value)}
                          onBlur={() => void saveAddress(href)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              event.currentTarget.blur();
                            }
                          }}
                          className="mt-1 w-full rounded-md border border-white/15 bg-black px-2.5 py-1.5 font-mono text-xs text-white focus:border-[var(--csc-accent)] focus:outline-none"
                        />
                      </label>
                      <div className="flex items-center gap-2">
                        <EditorButton
                          variant={copiedLink ? "active" : "quiet"}
                          onClick={() => void copyPublicLink()}
                        >
                          {copiedLink ? "Copied link" : "Copy link"}
                        </EditorButton>
                        <a
                          href={href || pitch.href}
                          target="_blank"
                          rel="noreferrer"
                          className="csc-link text-xs font-medium"
                        >
                          Open page ↗
                        </a>
                      </div>
                    </div>

                    <form
                      className="space-y-2 border-t border-[var(--csc-row-divider)] pt-3"
                      onSubmit={async (event) => {
                        event.preventDefault();
                        setSaving(true);
                        try {
                          const res = await fetch(`/api/pitches/${id}/access`, {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ password: pagePassword }),
                          });
                          const data = await res.json();
                          if (!res.ok) throw new Error(data.error ?? "Could not save the password");
                          setPasswordOn(true);
                          setPagePassword("");
                          showToast("Password saved");
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : "Could not save the password");
                        } finally {
                          setSaving(false);
                        }
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-white/60">Password protection</span>
                        <span className="text-xs text-white/50">
                          {passwordOn ? "Password required" : "Public link"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="password"
                          value={pagePassword}
                          autoComplete="new-password"
                          aria-label="Page password"
                          placeholder={passwordOn ? "Replace password…" : "Set a password…"}
                          onChange={(event) => setPagePassword(event.target.value)}
                          className="min-w-0 flex-1 rounded-md border border-white/15 bg-black px-2.5 py-1.5 text-xs text-white placeholder:text-white/35 focus:border-[var(--csc-accent)] focus:outline-none"
                        />
                        <EditorButton
                          type="submit"
                          variant="primary"
                          disabled={saving || !pagePassword.trim()}
                        >
                          Save
                        </EditorButton>
                      </div>
                      {passwordOn ? (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={async () => {
                            setSaving(true);
                            try {
                              const res = await fetch(`/api/pitches/${id}/access`, {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ clear: true }),
                              });
                              const data = await res.json();
                              if (!res.ok) throw new Error(data.error ?? "Could not remove the password");
                              setPasswordOn(false);
                              setPagePassword("");
                              showToast("Password removed");
                            } catch (err) {
                              showToast(err instanceof Error ? err.message : "Could not remove the password");
                            } finally {
                              setSaving(false);
                            }
                          }}
                          className="text-xs text-white/60 hover:text-white disabled:opacity-50"
                        >
                          Remove password
                        </button>
                      ) : null}
                    </form>
                  </div>
                ) : null}
              </div>

              <EditorButton
                variant={settingsOpen ? "active" : "quiet"}
                expanded={settingsOpen}
                onClick={() => {
                  setSettingsOpen(true);
                  setShareOpen(false);
                  setPitchMenuOpen(false);
                }}
              >
                Pitch settings
              </EditorButton>

              <div ref={pitchMenuWrapRef} className="relative">
                <RoundButton
                  label="More pitch actions"
                  onClick={() => {
                    setPitchMenuOpen((open) => !open);
                    setShareOpen(false);
                  }}
                >
                  ⋯
                </RoundButton>

                {pitchMenuOpen ? (
                  <div
                    role="menu"
                    aria-label="Pitch actions"
                    className="absolute right-0 z-40 mt-2 w-56 rounded-lg border border-[var(--csc-row-divider)] bg-[var(--csc-shell-bg)] py-1 shadow-2xl"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      disabled={saving}
                      onClick={() => void duplicateCurrentPitch()}
                      className="block w-full px-3.5 py-2 text-left text-xs text-white/85 hover:bg-white/5 hover:text-white disabled:opacity-50"
                    >
                      Duplicate pitch
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setPitchMenuOpen(false);
                        setSettingsOpen(true);
                      }}
                      className="block w-full px-3.5 py-2 text-left text-xs text-white/85 hover:bg-white/5 hover:text-white"
                    >
                      Pitch settings…
                    </button>
                    <div className="my-1 border-t border-[var(--csc-row-divider)]" />
                    <button
                      type="button"
                      role="menuitem"
                      disabled={saving}
                      onClick={() => {
                        setPitchMenuOpen(false);
                        setConfirmDialog({ kind: "reset" });
                      }}
                      className="block w-full px-3.5 py-2 text-left text-xs text-red-300 hover:bg-white/5 hover:text-red-200 disabled:opacity-50"
                    >
                      {resetInfo.menuLabel}
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {/* Recovery banner after Reset or Delete slide (#14) */}
        {recoverySnapshot ? (
          <div
            role="status"
            className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--csc-row-divider)] bg-black px-3.5 py-2.5 text-xs"
          >
            <span className="text-white/80">{recoverySnapshot.message}</span>
            <span className="flex items-center gap-3">
              <button type="button" onClick={restoreSnapshot} className="csc-link font-semibold">
                Undo
              </button>
              <button
                type="button"
                aria-label="Dismiss recovery notice"
                onClick={() => setRecoverySnapshot(null)}
                className="text-white/50 hover:text-white"
              >
                Dismiss
              </button>
            </span>
          </div>
        ) : null}

        {/* Mobile slide outline strip */}
        <div className="sticky top-12 z-20 -mx-4 border-b border-[var(--csc-row-divider)] bg-[var(--csc-shell-bg)] px-4 py-2.5 lg:hidden">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-white/55">
              {sobeca ? "Sections" : "Slides"} ({deck.length})
            </span>
            {structureOpen ? (
              <EditorButton onClick={() => addSlide(resolvedActiveId)}>+ Add slide</EditorButton>
            ) : null}
          </div>
          <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-1">
            {deck.map((item, index) => {
              const selected = item.id === resolvedActiveId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectSlide(item.id)}
                  className={`shrink-0 rounded-md border px-2.5 py-1 text-xs transition-colors ${
                    selected
                      ? "border-[var(--csc-accent)] font-medium text-[var(--csc-accent)]"
                      : "border-white/15 text-white/75 hover:text-white"
                  }`}
                >
                  {index + 1}. {slideLabel(item)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Persistent desktop 3-pane workspace: Slide outline · Editor · 16:9 Live stage preview (#1, #6, #7, #17, #18) */}
        <div className="mt-5 lg:grid lg:grid-cols-[224px_minmax(0,1fr)] lg:gap-6 xl:grid-cols-[220px_minmax(0,1fr)_minmax(352px,420px)] xl:gap-7">
          <aside className="sticky top-16 hidden max-h-[calc(100dvh-5rem)] lg:flex lg:flex-col">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-white/60">
                {sobeca ? "Sections" : "Slides"} ({deck.length})
              </span>
              {structureOpen ? (
                <EditorButton onClick={() => addSlide(resolvedActiveId)}>+ Add slide</EditorButton>
              ) : null}
            </div>
            <nav
              ref={slideListRef}
              aria-label={sobeca ? "Pitch sections" : "Pitch slides"}
              className="csc-list min-h-0 overflow-y-auto"
              onDragOver={(event) => {
                if (!slideDragRef.current) return;
                event.preventDefault();
                pointerRef.current = event.clientY;
              }}
            >
              {deck.map((item, index) => {
                const selected = item.id === resolvedActiveId;
                      return (
                  <div
                    key={item.id}
                    className="csc-list-row relative w-full !flex-row !items-center !justify-between !gap-2 !py-2 !px-2"
                    aria-current={selected ? "true" : undefined}
                    style={selected ? { outlineColor: "var(--csc-accent)" } : undefined}
                    onDragOver={(event) => {
                      if (!slideDragRef.current) return;
                      event.preventDefault();
                      pointerRef.current = event.clientY;
                      const rect = event.currentTarget.getBoundingClientRect();
                      const before = event.clientY < rect.top + rect.height / 2;
                      showDropLine({ kind: "slide", slideId: null, gap: before ? index : index + 1 }, rect, before);
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      finishSlideDrag();
                    }}
                  >
                    {structureOpen ? (
                      <button
                        type="button"
                        draggable
                        aria-label={`Drag slide ${index + 1}`}
                        title={`Drag slide ${index + 1}`}
                        className="csc-btn-circle shrink-0 cursor-grab text-xs text-white/70 active:cursor-grabbing"
                        onDragStart={(event) => {
                          event.dataTransfer.effectAllowed = "move";
                          event.dataTransfer.setData("text/plain", `slide:${index}`);
                          slideDragRef.current = { index };
                          ensureScrollLoop();
                        }}
                        onDragEnd={() => {
                          if (!slideDragRef.current) return;
                          finishSlideDrag();
                        }}
                      >
                        ⋮⋮
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => selectSlide(item.id)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span
                        className={`w-5 shrink-0 text-xs tabular-nums ${
                          selected ? "font-semibold text-[var(--csc-accent)]" : "text-white/45"
                        }`}
                      >
                        {index + 1}
                      </span>
                      <span
                        className={`min-w-0 flex-1 truncate text-sm ${
                          selected ? "font-medium text-white" : "text-white/80"
                        }`}
                      >
                        {slideLabel(item)}
                      </span>
                    </button>
                    {item.reveal === "steps" ? (
                      <span className="shrink-0 text-[11px] text-white/40" title="Reveals step by step">
                        Steps
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </nav>
          </aside>

          <div className="min-w-0 space-y-8">
            {/* Compact viewport live preview card (<1280px) */}
            {previewSlide ? (
              <div className="xl:hidden">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-white/55">Stage preview</span>
                  <button
                    type="button"
                    onClick={() => setCompactPreviewOpen((open) => !open)}
                    className="text-xs text-white/60 hover:text-white"
                  >
                    {compactPreviewOpen ? "Hide preview" : "Show preview"}
                  </button>
                </div>
                {compactPreviewOpen ? (
                  <PitchLivePreview
                    slide={previewSlide}
                    slideIndex={previewSlideIndex}
                    slides={deck}
                    frames={previewFrames}
                    frameIndex={previewFrameIndex}
                    onFrameChange={(nextIdx) => setPreviewFrameForSlide(previewSlide.id, nextIdx)}
                    onSelectSlide={(dotIdx) => {
                      const target = deck[dotIdx];
                      if (target) selectSlide(target.id);
                    }}
                    structureOpen={structureOpen}
                    onRevealModeChange={(mode) => {
                      patchSlide(previewSlide.id, (current) => ({
                        ...current,
                        reveal: mode === "steps" ? "steps" : undefined,
                      }));
                      setPreviewFrameForSlide(previewSlide.id, 0);
                    }}
                    displayClass={displayClass}
                    monoClass={monoClass}
                    logo={resolvedPreviewLogo}
                    sobeca={sobeca}
                  />
                ) : null}
              </div>
            ) : null}

            {visibleEntries.map(({ slide, index }) => {
              const closingOpen = Boolean(slide.bottom) || Boolean(closingOpenBySlide[slide.id]);
              const slideMenuOpen = openSlideMenuId === slide.id;

              return (
                <section
                  key={slide.id}
                  id={`pitch-${slide.id}`}
                  onClick={() => {
                    if (viewMode === "all" && activeId !== slide.id) {
                      setActiveId(slide.id);
                    }
                  }}
                  className={`scroll-mt-20 ${
                    viewMode === "all" ? "border-b border-[var(--csc-row-divider)] pb-8" : ""
                  }`}
                >
                  {/* Slide header & slide-scoped settings (#14, #18) */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--csc-row-divider)] pb-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-white/45">
                        {unitNoun} {index + 1} of {deck.length}
                      </p>
                      <h2 className="mt-0.5 truncate text-lg font-semibold text-white">
                        {slideLabel(slide)}
                      </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {structureOpen && slide.reveal === "steps" ? (
                        <span className="rounded border border-white/15 px-2 py-0.5 text-[11px] text-white/55">
                          Step by step
                        </span>
                      ) : null}

                      <label
                        className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-2.5 py-1 text-xs text-white/75"
                        title="Slide copy color"
                      >
                        <input
                          type="color"
                          value={slide.copyColor || DEFAULT_COPY_COLOR}
                          aria-label={`Copy color for ${slideLabel(slide)}`}
                          className="h-4 w-5 cursor-pointer bg-transparent"
                          onChange={(event) =>
                            patchSlide(slide.id, (current) => ({
                              ...current,
                              copyColor: event.target.value.toUpperCase(),
                            }))
                          }
                        />
                        <span className="font-mono text-[11px]">{slide.copyColor || DEFAULT_COPY_COLOR}</span>
                      </label>

                      {structureOpen ? (
                        <div id={`slide-menu-${slide.id}`} className="relative">
                          <RoundButton
                            label={`More actions for ${unitNoun.toLowerCase()} ${index + 1}`}
                            onClick={() =>
                              setOpenSlideMenuId((current) => (current === slide.id ? null : slide.id))
                            }
                          >
                            ⋯
                          </RoundButton>

                          {slideMenuOpen ? (
                            <div
                              role="menu"
                              aria-label={`${unitNoun} ${index + 1} actions`}
                              className="absolute right-0 z-30 mt-2 w-48 rounded-lg border border-[var(--csc-row-divider)] bg-[var(--csc-shell-bg)] py-1 shadow-2xl"
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => addSlide(slide.id)}
                                className="block w-full px-3.5 py-2 text-left text-xs text-white/85 hover:bg-white/5 hover:text-white"
                              >
                                Add slide after
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => handleDuplicateSlide(slide.id)}
                                className="block w-full px-3.5 py-2 text-left text-xs text-white/85 hover:bg-white/5 hover:text-white"
                              >
                                Duplicate slide
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                disabled={index === 0}
                                onClick={() => {
                                  setOpenSlideMenuId(null);
                                  rememberHistory();
                                  commit(moveSlide(slidesRef.current ?? deck, slide.id, -1));
                                }}
                                className="block w-full px-3.5 py-2 text-left text-xs text-white/85 hover:bg-white/5 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                Move slide up
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                disabled={index === deck.length - 1}
                                onClick={() => {
                                  setOpenSlideMenuId(null);
                                  rememberHistory();
                                  commit(moveSlide(slidesRef.current ?? deck, slide.id, 1));
                                }}
                                className="block w-full px-3.5 py-2 text-left text-xs text-white/85 hover:bg-white/5 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                Move slide down
                              </button>
                              <div className="my-1 border-t border-[var(--csc-row-divider)]" />
                              <button
                                type="button"
                                role="menuitem"
                                disabled={deck.length < 2}
                                title={deck.length < 2 ? "A pitch needs at least one slide." : undefined}
                                onClick={() => {
                                  setOpenSlideMenuId(null);
                                  setConfirmDialog({ kind: "delete-slide", slide, index });
                                }}
                                className="block w-full px-3.5 py-2 text-left text-xs text-red-300 hover:bg-white/5 hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                Delete slide…
                              </button>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-4 max-w-md">
                    <button
                      type="button"
                      onClick={() => setMediaTarget({ kind: "slide", slideId: slide.id })}
                      className="group relative block aspect-video w-full overflow-hidden rounded-md border border-white/15 bg-black text-left"
                    >
                      <GradedPhoto
                        src={slide.image}
                        alt=""
                        overlay={slide.photoOverlay}
                        amount={slide.photoOverlayAmount ?? 1}
                        color={slide.photoOverlayColor}
                        className="h-full w-full"
                      />
                      {slide.video ? (
                        <video
                          key={slide.video}
                          className="absolute inset-0 h-full w-full object-cover"
                          src={slide.video}
                          poster={slide.image}
                          muted
                          playsInline
                          autoPlay
                          loop
                          preload="metadata"
                        />
                      ) : null}
                      <span className="absolute left-2 top-2 rounded bg-black/75 px-2 py-0.5 text-[11px] text-white">
                        {slide.video ? "Video" : "Photo"}
                      </span>
                      {slide.photoOverlay === "salmon" ? (
                        <span
                          aria-hidden="true"
                          className="absolute right-2 top-2 h-4 w-4 rounded-full border border-white/40"
                          style={{ background: slide.photoOverlayColor || "#E6579E" }}
                        />
                      ) : null}
                      <span className="absolute bottom-2 right-2 rounded bg-black/75 px-2 py-1 text-xs font-medium text-white">
                        Change media
                      </span>
                    </button>
                    <p className="mt-1.5 truncate text-xs text-white/50">
                      {slide.video
                        ? slide.videoLabel || "Background video"
                        : slide.imageAlt || "Background photo"}
                    </p>
                  </div>


                  {/* Content blocks */}
                  <div
                    className="relative mt-4"
                    onDragOver={(event) => {
                      if (!dragRef.current || dragRef.current.slideId !== slide.id) return;
                      event.preventDefault();
                      pointerRef.current = event.clientY;
                    }}
                    onDrop={(event) => {
                      if (!dragRef.current || dragRef.current.slideId !== slide.id) return;
                      event.preventDefault();
                      finishBlockDrag();
                    }}
                  >
                    {slide.blocks.map((block, blockIndex) => {
                      const blockKey = blockKeys[slide.id]?.[blockIndex] ?? `${slide.id}-${blockIndex}`;
                      const dragProps = structureOpen
                        ? {
                            onDragOver: (event: DragEvent<HTMLDivElement>) => {
                              if (!dragRef.current || dragRef.current.slideId !== slide.id) return;
                              event.preventDefault();
                              pointerRef.current = event.clientY;
                              const rect = event.currentTarget.getBoundingClientRect();
                              const before = event.clientY < rect.top + rect.height / 2;
                              showDropLine(
                                {
                                  kind: "block",
                                  slideId: slide.id,
                                  gap: before ? blockIndex : blockIndex + 1,
                                },
                                rect,
                                before
                              );
                            },
                            onDrop: (event: DragEvent<HTMLDivElement>) => {
                              event.preventDefault();
                              finishBlockDrag();
                            },
                          }
                        : {};
                      const order = structureOpen ? (
                        <BlockOrder
                          label={(BLOCK_LABEL[block.type] ?? block.type).toLowerCase()}
                          index={blockIndex}
                          count={slide.blocks.length}
                          onDragStart={(event) => {
                            event.dataTransfer.effectAllowed = "move";
                            event.dataTransfer.setData("text/plain", `block:${slide.id}:${blockIndex}`);
                            event.currentTarget.closest(".group")?.classList.add("is-dragging");
                            dragRef.current = { slideId: slide.id, index: blockIndex };
                            ensureScrollLoop();
                          }}
                          onDragEnd={() => {
                            if (!dragRef.current) return;
                            finishBlockDrag();
                          }}
                          onMove={(direction) => {
                            const from = blockIndex;
                            const to = blockIndex + direction;
                            rememberHistory();
                            commit(moveBlock(slidesRef.current ?? deck, slide.id, from, direction));
                            writeKeys(slide.id, moveBlockKey(keysFor(slide.id, slide.blocks.length), from, to));
                          }}
                          onRemove={() => {
                            rememberHistory();
                            commit(removeBlock(slidesRef.current ?? deck, slide.id, blockIndex));
                            writeKeys(slide.id, removeBlockKey(keysFor(slide.id, slide.blocks.length), blockIndex));
                          }}
                        />
                      ) : null;
                      if (block.type === "image") {
                        if (!structureOpen) return null;
                        return (
                          <div
                            key={blockKey}
                            id={`block-${slide.id}-${blockIndex}`}
                            className="group relative flex items-center justify-between gap-3 border-b border-[var(--csc-row-divider)] py-2.5"
                            {...dragProps}
                          >
                            <span className="min-w-0">
                              <span className="text-xs font-medium text-white/50">Image</span>
                              <span className="mt-1 block truncate text-sm text-white">{block.alt}</span>
                            </span>
                            {order}
                          </div>
                        );
                      }

                      if (block.type === "list") {
                        return (
                          <div key={blockKey}>
                            {structureOpen ? (
                              <div className="flex justify-center py-0.5 opacity-0 hover:opacity-100 focus-within:opacity-100">
                                <AddBlockMenu
                                  compact
                                  label={`Add block before item ${blockIndex + 1}`}
                                  onChoose={(choice) => placeBlock(slide.id, blockIndex, choice)}
                                />
                              </div>
                            ) : null}
                          <div
                            id={`block-${slide.id}-${blockIndex}`}
                            className="group relative border-b border-[var(--csc-row-divider)] py-3"
                            {...dragProps}
                          >
                            <div className="pointer-events-none absolute right-0 top-0 z-10 flex flex-wrap items-center justify-end gap-2 opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-[.is-dragging]:pointer-events-auto group-[.is-dragging]:opacity-100">
                              <span className="text-xs font-medium text-white/55">
                                List ({block.items.length})
                              </span>
                              {order}
                            </div>
                            <div className="mt-1 pl-2">
                              {block.items.map((item, itemIndex) => {
                                const itemKey = `${slide.id}-${blockIndex}-item-${itemIndex}`;
                                const currentItemMedia = block.itemMedia?.[itemIndex] ?? null;
                                function applyListItemMedia(nextMedia: ListItemMedia | null) {
                                  patchSlide(slide.id, (current) => {
                                    const existing = current.blocks[blockIndex];
                                    if (existing?.type !== "list") return current;
                                    const mediaList = Array.from(
                                      { length: existing.items.length },
                                      (_, idx) =>
                                        idx === itemIndex ? nextMedia : existing.itemMedia?.[idx] ?? null
                                    );
                                    const hasAny = mediaList.some((entry) => Boolean(entry?.src));
                                    return updateBlock(
                                      current,
                                      blockIndex,
                                      hasAny
                                        ? { type: "list", items: existing.items, itemMedia: mediaList }
                                        : { type: "list", items: existing.items }
                                    );
                                  });
                                }
                                return (
                                  <FitText
                                    key={itemIndex}
                                    label={`Bullet ${itemIndex + 1}`}
                                    value={item}
                                    onFocusField={() => {
                                      focusRef.current = { slideId: slide.id, blockIndex, itemIndex };
                                      armHistory(`list:${slide.id}:${blockIndex}:${itemIndex}`);
                                      syncPreviewTarget(slide, {
                                        kind: "list-item",
                                        blockIndex,
                                        itemIndex,
                                      });
                                    }}
                                    onEnter={() => {
                                      rememberHistory();
                                      commit(
                                        addListItem(slidesRef.current ?? deck, slide.id, blockIndex, itemIndex)
                                      );
                                    }}
                                    onOpenLibrary={() =>
                                      setMediaTarget({
                                        kind: "list-item",
                                        slideId: slide.id,
                                        blockIndex,
                                        itemIndex,
                                      })
                                    }
                                    inlineMedia={currentItemMedia}
                                    onInlineMedia={applyListItemMedia}
                                    uploadingInline={uploadingInlineKey === itemKey}
                                    onUploadInlineMedia={(file) =>
                                      void uploadInlinePhoto(slide.id, itemKey, file, (url, alt) =>
                                        applyListItemMedia({
                                          src: url,
                                          alt,
                                          ...(currentItemMedia?.side === "right" ? { side: "right" } : {}),
                                          ...(currentItemMedia?.width ? { width: currentItemMedia.width } : {}),
                                        })
                                      )
                                    }
                                    tools={
                                      structureOpen && block.items.length > 1 ? (
                                        <RoundButton
                                          label={`Delete bullet ${itemIndex + 1}`}
                                          onClick={() =>
                                            commit(
                                              removeListItem(
                                                slidesRef.current ?? deck,
                                                slide.id,
                                                blockIndex,
                                                itemIndex
                                              )
                                            )
                                          }
                                        >
                                          ×
                                        </RoundButton>
                                      ) : undefined
                                    }
                                    onChange={(value) =>
                                      patchSlide(
                                        slide.id,
                                        (current) => {
                                          const existing = current.blocks[blockIndex];
                                          if (existing?.type !== "list") return current;
                                          const items = existing.items.slice();
                                          items[itemIndex] = value;
                                          return updateBlock(current, blockIndex, {
                                            ...existing,
                                            items,
                                          });
                                        },
                                        { kind: "list-item", blockIndex, itemIndex }
                                      )
                                    }
                                  />
                                );
                              })}
                            </div>
                            {structureOpen ? (
                              <div className="pt-2.5">
                                <EditorButton
                                  onClick={() =>
                                    commit(addListItem(slidesRef.current ?? deck, slide.id, blockIndex))
                                  }
                                >
                                  + Add bullet
                                </EditorButton>
                              </div>
                            ) : null}
                          </div>
                          </div>
                        );
                      }

                      if (block.type === "table") {
                        const columns =
                          block.headers.length === 2
                            ? "grid gap-x-4 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)]"
                            : "grid gap-x-4";
                        const columnStyle =
                          block.headers.length === 2
                            ? undefined
                            : {
                                gridTemplateColumns: `repeat(${Math.max(block.headers.length, 1)}, minmax(0, 1fr))`,
                              };
                        return (
                          <div key={blockKey}>
                            {structureOpen ? (
                              <div className="flex justify-center py-0.5 opacity-0 hover:opacity-100 focus-within:opacity-100">
                                <AddBlockMenu
                                  compact
                                  label={`Add block before row group ${blockIndex + 1}`}
                                  onChoose={(choice) => placeBlock(slide.id, blockIndex, choice)}
                                />
                              </div>
                            ) : null}
                          <div
                            id={`block-${slide.id}-${blockIndex}`}
                            className="group relative border-b border-[var(--csc-row-divider)] py-3"
                            {...dragProps}
                          >
                            <div className="pointer-events-none absolute right-0 top-0 z-10 flex flex-wrap items-center justify-end gap-2 opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-[.is-dragging]:pointer-events-auto group-[.is-dragging]:opacity-100">
                              <span className="text-xs font-medium text-white/55">Table</span>
                              {order}
                            </div>
                            <div className={columns} style={columnStyle}>
                              {block.headers.map((header, headerIndex) => (
                                <FitText
                                  key={`header-${headerIndex}`}
                                  label={`Column ${headerIndex + 1} header`}
                                  value={header}
                                  onChange={(value) =>
                                    patchSlide(slide.id, (current) => {
                                      const existing = current.blocks[blockIndex];
                                      if (existing?.type !== "table") return current;
                                      const headers = existing.headers.slice();
                                      headers[headerIndex] = value;
                                      return updateBlock(current, blockIndex, { ...existing, headers });
                                    })
                                  }
                                />
                              ))}
                            </div>
                            {block.rows.map((row, rowIndex) => (
                              <div key={rowIndex} className="flex items-start gap-2">
                                <div className={`min-w-0 flex-1 ${columns}`} style={columnStyle}>
                                  {row.map((cell, cellIndex) => (
                                    <FitText
                                      key={cellIndex}
                                      label={block.headers[cellIndex]?.trim() || `Column ${cellIndex + 1}`}
                                      value={cell}
                                      onFocusField={() =>
                                        syncPreviewTarget(slide, {
                                          kind: "table-row",
                                          blockIndex,
                                          rowIndex,
                                        })
                                      }
                                      onChange={(value) =>
                                        patchSlide(
                                          slide.id,
                                          (current) => {
                                            const existing = current.blocks[blockIndex];
                                            if (existing?.type !== "table") return current;
                                            const rows = existing.rows.map((currentRow) =>
                                              currentRow.slice()
                                            );
                                            rows[rowIndex][cellIndex] = value;
                                            return updateBlock(current, blockIndex, {
                                              ...existing,
                                              rows,
                                            });
                                          },
                                          { kind: "table-row", blockIndex, rowIndex }
                                        )
                                      }
                                    />
                                  ))}
                                </div>
                                {structureOpen && block.rows.length > 1 ? (
                                  <div className="pt-2.5">
                                    <RoundButton
                                      label={`Delete row ${rowIndex + 1}`}
                                      onClick={() =>
                                        commit(
                                          removeTableRow(
                                            slidesRef.current ?? deck,
                                            slide.id,
                                            blockIndex,
                                            rowIndex
                                          )
                                        )
                                      }
                                    >
                                      ×
                                    </RoundButton>
                                  </div>
                                ) : null}
                              </div>
                            ))}
                            {structureOpen ? (
                              <div className="pt-2.5">
                                <EditorButton
                                  onClick={() =>
                                    commit(addTableRow(slidesRef.current ?? deck, slide.id, blockIndex))
                                  }
                                >
                                  + Add row
                                </EditorButton>
                              </div>
                            ) : null}
                          </div>
                          </div>
                        );
                      }

                      const blockInlineKey = `${slide.id}-${blockIndex}-inline`;
                      const currentBlockMedia: ListItemMedia | null = block.image
                        ? {
                            src: block.image,
                            alt: block.imageAlt,
                            ...(block.imageSide === "right" ? { side: "right" } : {}),
                            ...(block.imageWidth ? { width: block.imageWidth } : {}),
                          }
                        : null;
                      function applyBlockMedia(nextMedia: ListItemMedia | null) {
                        patchSlide(slide.id, (current) => {
                          const existing = current.blocks[blockIndex];
                          if (!existing || !("text" in existing)) return current;
                          if (!nextMedia?.src) {
                            const cleared = { ...existing };
                            delete cleared.image;
                            delete cleared.imageAlt;
                            delete cleared.imageSide;
                            delete cleared.imageWidth;
                            return updateBlock(current, blockIndex, cleared);
                          }
                          return updateBlock(current, blockIndex, {
                            ...existing,
                            image: nextMedia.src,
                            ...(nextMedia.alt ? { imageAlt: nextMedia.alt } : { imageAlt: undefined }),
                            ...(nextMedia.side === "right"
                              ? { imageSide: "right" }
                              : { imageSide: undefined }),
                            ...(nextMedia.width ? { imageWidth: nextMedia.width } : { imageWidth: undefined }),
                          });
                        });
                      }

                      return (
                        <div key={blockKey}>
                          {structureOpen ? (
                            <div className="flex justify-center py-0.5 opacity-0 hover:opacity-100 focus-within:opacity-100">
                              <AddBlockMenu
                                compact
                                label={`Add block before ${blockIndex + 1}`}
                                onChoose={(choice) => placeBlock(slide.id, blockIndex, choice)}
                              />
                            </div>
                          ) : null}
                        <div
                          id={`block-${slide.id}-${blockIndex}`}
                          className="group relative"
                          {...dragProps}
                        >
                          <FitText
                            label={BLOCK_LABEL[block.type] ?? block.type}
                            styleName={block.type}
                            bold={block.bold === true}
                            indent={
                              block.type === "heading2" || block.type === "heading3"
                                ? block.indent !== false
                                : block.type === "paragraph" &&
                                  paragraphIndentChoice(slide.blocks, blockIndex)
                            }
                            onToggleIndent={
                              block.type === "heading2" ||
                              block.type === "heading3" ||
                              block.type === "paragraph"
                                ? () => {
                                    rememberHistory();
                                    patchSlide(slide.id, (current) => {
                                      const existing = current.blocks[blockIndex];
                                      if (!existing) return current;
                                      if (
                                        existing.type === "heading2" ||
                                        existing.type === "heading3"
                                      ) {
                                        return updateBlock(current, blockIndex, {
                                          ...existing,
                                          indent: existing.indent === false ? undefined : false,
                                        });
                                      }
                                      if (existing.type !== "paragraph") return current;
                                      const next = !paragraphIndentChoice(current.blocks, blockIndex);
                                      const fallback = sectionIndentDefault(current.blocks, blockIndex);
                                      return updateBlock(current, blockIndex, {
                                        ...existing,
                                        indent: next === fallback ? undefined : next,
                                      });
                                    });
                                  }
                                : undefined
                            }
                            rule={block.type === "paragraph" && block.rule === true}
                            onToggleRule={
                              block.type === "paragraph"
                                ? () => {
                                    rememberHistory();
                                    patchSlide(slide.id, (current) => {
                                      const existing = current.blocks[blockIndex];
                                      if (existing?.type !== "paragraph") return current;
                                      return updateBlock(current, blockIndex, {
                                        ...existing,
                                        rule: existing.rule ? undefined : true,
                                      });
                                    });
                                  }
                                : undefined
                            }
                            inlineMedia={currentBlockMedia}
                            onInlineMedia={applyBlockMedia}
                            uploadingInline={uploadingInlineKey === blockInlineKey}
                            onUploadInlineMedia={(file) =>
                              void uploadInlinePhoto(slide.id, blockInlineKey, file, (url, alt) =>
                                applyBlockMedia({
                                  src: url,
                                  alt,
                                  ...(currentBlockMedia?.side === "right" ? { side: "right" } : {}),
                                  ...(currentBlockMedia?.width ? { width: currentBlockMedia.width } : {}),
                                })
                              )
                            }
                            onOpenLibrary={() =>
                              setMediaTarget({ kind: "block", slideId: slide.id, blockIndex })
                            }
                            onSlash={() => setSlashTarget({ slideId: slide.id, blockIndex })}
                            tools={order}
                            value={block.text}
                            onFocusField={() => {
                              focusRef.current = { slideId: slide.id, blockIndex };
                              armHistory(`block:${slide.id}:${blockIndex}`);
                              syncPreviewTarget(slide, { kind: "block", blockIndex });
                            }}
                            onToggleBold={() => {
                              rememberHistory();
                              patchSlide(slide.id, (current) => {
                                const existing = current.blocks[blockIndex];
                                if (!existing || !("text" in existing)) return current;
                                return updateBlock(current, blockIndex, {
                                  ...existing,
                                  bold: existing.bold ? undefined : true,
                                });
                              });
                            }}
                            onStyle={(style) => {
                              rememberHistory();
                              patchSlide(slide.id, (current) => {
                                const existing = current.blocks[blockIndex];
                                if (!existing || !("text" in existing)) return current;
                                const keepIndent =
                                  (existing.type === "paragraph" ||
                                    existing.type === "heading2" ||
                                    existing.type === "heading3") &&
                                  (style === "paragraph" ||
                                    style === "heading2" ||
                                    style === "heading3") &&
                                  typeof existing.indent === "boolean";
                                return updateBlock(current, blockIndex, {
                                  type: style,
                                  text: existing.text,
                                  ...(existing.bold ? { bold: true } : {}),
                                  ...(style === "paragraph" &&
                                  existing.type === "paragraph" &&
                                  existing.rule
                                    ? { rule: true }
                                    : {}),
                                  ...(keepIndent ? { indent: existing.indent } : {}),
                                  ...(existing.image ? { image: existing.image } : {}),
                                  ...(existing.image && existing.imageAlt
                                    ? { imageAlt: existing.imageAlt }
                                    : {}),
                                  ...(existing.image && existing.imageSide === "right"
                                    ? { imageSide: "right" }
                                    : {}),
                                  ...(existing.image && existing.imageWidth
                                    ? { imageWidth: existing.imageWidth }
                                    : {}),
                                });
                              });
                            }}
                            onChange={(value) =>
                              patchSlide(
                                slide.id,
                                (current) => {
                                  const existing = current.blocks[blockIndex];
                                  if (!existing || !("text" in existing)) return current;
                                  return updateBlock(current, blockIndex, {
                                    ...existing,
                                    text: value,
                                  });
                                },
                                { kind: "block", blockIndex }
                              )
                            }
                          />
                          {slashTarget?.slideId === slide.id && slashTarget.blockIndex === blockIndex ? (
                            <AddBlockMenu
                              label="Change block"
                              forceOpen
                              onClose={() => setSlashTarget(null)}
                              onChoose={(choice) => replaceFocusedBlock(slide.id, blockIndex, choice)}
                            />
                          ) : null}
                        </div>
                        </div>
                      );
                    })}
                  </div>

                  {structureOpen ? (
                    <div className="mt-3">
                      <AddBlockMenu
                        onChoose={(choice) => placeBlock(slide.id, slide.blocks.length, choice)}
                      />
                    </div>
                  ) : null}

                  {/* Dedicated Closing Reveal slot at the bottom of the slide (Decision #2) */}
                  <div className="mt-4">
                    {closingOpen ? (
                      <div className="rounded-lg border border-[var(--csc-row-divider)] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-medium text-white">Closing reveal</p>
                            <p className="text-[11px] text-white/50">
                              Revealed at the bottom of the slide on one final click before advancing.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              patchSlide(slide.id, (current) => ({ ...current, bottom: undefined }));
                              setClosingOpenBySlide((current) => ({
                                ...current,
                                [slide.id]: false,
                              }));
                            }}
                            className="text-xs text-white/55 hover:text-white"
                          >
                            Remove
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          value={slide.bottom ?? ""}
                          aria-label={`Closing reveal for ${unitNoun.toLowerCase()} ${index + 1}`}
                          placeholder="Write the closing punchline revealed on the final click…"
                          onFocus={() => syncPreviewTarget(slide, { kind: "closing" })}
                          onChange={(event) => {
                            const value = event.target.value;
                            patchSlide(
                              slide.id,
                              (current) => ({
                                ...current,
                                bottom: value ? value : undefined,
                              }),
                              { kind: "closing" }
                            );
                          }}
                          className="mt-2 w-full resize-y bg-transparent text-sm leading-snug text-white placeholder:text-white/30 focus:outline-none"
                        />
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setClosingOpenBySlide((current) => ({
                            ...current,
                            [slide.id]: true,
                          }))
                        }
                        className="text-xs text-white/55 hover:text-[var(--csc-accent)]"
                      >
                        + Add closing reveal
                      </button>
                    )}
                  </div>

                  {/* Single-slide bottom Prev / Next navigation (#1) */}
                  {viewMode === "single" ? (
                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--csc-row-divider)] pt-4">
                      {index > 0 ? (
                        <button
                          type="button"
                          onClick={() => selectSlide(deck[index - 1]!.id)}
                          className="csc-link max-w-[45%] truncate text-xs font-medium"
                        >
                          ← {index}. {slideLabel(deck[index - 1]!)}
                        </button>
                      ) : (
                        <span className="text-xs text-white/35">First {unitNoun.toLowerCase()}</span>
                      )}

                      {index < deck.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => selectSlide(deck[index + 1]!.id)}
                          className="csc-link max-w-[45%] truncate text-xs font-medium"
                        >
                          {index + 2}. {slideLabel(deck[index + 1]!)} →
                        </button>
                      ) : structureOpen ? (
                        <EditorButton onClick={() => addSlide(slide.id)}>+ Add next slide</EditorButton>
                      ) : (
                        <span className="text-xs text-white/35">Last {unitNoun.toLowerCase()}</span>
                      )}
                    </div>
                  ) : null}
                </section>
              );
            })}
          </div>

          {previewSlide ? (
            <aside
              aria-label="Live stage preview"
              className="sticky top-16 hidden self-start xl:block"
            >
              <PitchLivePreview
                slide={previewSlide}
                slideIndex={previewSlideIndex}
                slides={deck}
                frames={previewFrames}
                frameIndex={previewFrameIndex}
                onFrameChange={(nextIdx) => setPreviewFrameForSlide(previewSlide.id, nextIdx)}
                onSelectSlide={(dotIdx) => {
                  const target = deck[dotIdx];
                  if (target) selectSlide(target.id);
                }}
                structureOpen={structureOpen}
                onRevealModeChange={(mode) => {
                  patchSlide(previewSlide.id, (current) => ({
                    ...current,
                    reveal: mode === "steps" ? "steps" : undefined,
                  }));
                  setPreviewFrameForSlide(previewSlide.id, 0);
                }}
                displayClass={displayClass}
                monoClass={monoClass}
                logo={resolvedPreviewLogo}
                sobeca={sobeca}
              />
            </aside>
          ) : null}
        </div>

        {/* Pitch settings slide-over drawer (#8, #18) */}
        {settingsOpen ? (
          <div className="fixed inset-0 z-50 flex justify-end">
            <div
              aria-hidden="true"
              className="fixed inset-0 bg-black/75"
              onClick={() => setSettingsOpen(false)}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Pitch settings"
              className="relative z-10 h-full w-full max-w-xl overflow-y-auto border-l border-[var(--csc-row-divider)] bg-[var(--csc-shell-bg)] p-6 text-white shadow-2xl"
            >
              <div className="flex items-start justify-between gap-4 border-b border-[var(--csc-row-divider)] pb-4">
                <div>
                  <p className="csc-eyebrow">Pitch settings</p>
                  <h2 className="mt-1 text-xl font-semibold text-white">{displayTitle}</h2>
                  <p className="mt-1 text-xs text-white/55">
                    Deck-wide identity, organization link, co-branding, and brief.
                  </p>
                </div>
                <RoundButton label="Close pitch settings" onClick={() => setSettingsOpen(false)}>
                  ×
                </RoundButton>
              </div>

              <div className="mt-5 space-y-6">
                <section className="space-y-4 border-b border-[var(--csc-row-divider)] pb-5">
                  <p className="text-xs font-semibold text-white">Identity & filing</p>

                  <label className="block">
                    <span className="text-xs font-medium text-white/60">Internal name</span>
                    <input
                      value={name}
                      aria-label="Internal name"
                      onChange={(event) => setName(event.target.value)}
                      className="mt-1 w-full rounded-md border border-white/15 bg-black px-3 py-2 text-sm text-white focus:border-[var(--csc-accent)] focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-medium text-white/60">Public address</span>
                    <input
                      value={href}
                      aria-label="Address"
                      spellCheck={false}
                      onChange={(event) => setHref(event.target.value)}
                      onBlur={() => void saveAddress(href)}
                      className="mt-1 w-full rounded-md border border-white/15 bg-black px-3 py-2 font-mono text-sm text-white focus:border-[var(--csc-accent)] focus:outline-none"
                    />
                  </label>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <FilingMenu
                      label="Work"
                      value={workstream}
                      options={PITCH_WORK_OPTIONS}
                      onChange={(next) => {
                        setWorkstream(next);
                        if (next === savedWorkstream.current) return;
                        void fetch(`/api/pitches/${id}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ workstream: next }),
                        }).then(async (res) => {
                          const data = await res.json();
                          if (!res.ok) {
                            showToast(data.error ?? "Could not save workstream");
                            return;
                          }
                          savedWorkstream.current = data.pitch?.workstream ?? "";
                          setWorkstream(savedWorkstream.current);
                          showToast("Work updated");
                        });
                      }}
                    />
                    <FilingMenu
                      label="Category"
                      value={category}
                      options={PITCH_CATEGORY_OPTIONS}
                      onChange={(next) => {
                        setCategory(next);
                        if (next === savedCategory.current) return;
                        void fetch(`/api/pitches/${id}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ category: next }),
                        }).then(async (res) => {
                          const data = await res.json();
                          if (!res.ok) {
                            showToast(data.error ?? "Could not save category");
                            return;
                          }
                          savedCategory.current = data.pitch?.category ?? "";
                          setCategory(savedCategory.current);
                          showToast("Category updated");
                        });
                      }}
                    />
                  </div>
                </section>

                <PitchOrgField
                  pitchId={pitch.id}
                  organizationId={organizationId}
                  organizationName={organizationName}
                  onAssigned={(next) => {
                    setOrganizationId(next.organizationId);
                    setOrganizationName(next.organizationName);
                  }}
                />

                {structureOpen ? (
                  <PitchLogosSection
                    logos={logos}
                    selectedId={logo}
                    disabled={saving}
                    onLogosChange={setLogos}
                    onSelect={(nextLogo) => {
                      setLogo(nextLogo);
                      if (nextLogo === savedLogo.current) return;
                      void fetch(`/api/pitches/${id}`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ logo: nextLogo }),
                      }).then(async (res) => {
                        const data = await res.json();
                        if (!res.ok) {
                          showToast(data.error ?? "Could not save logo");
                          setLogo(savedLogo.current);
                          return;
                        }
                        savedLogo.current = data.pitch?.logo ?? nextLogo;
                        setLogo(savedLogo.current);
                        showToast("Logo saved");
                      });
                    }}
                  />
                ) : null}

                <section className="space-y-2 pb-4">
                  <label className="block">
                    <span className="text-xs font-medium text-white/60">Creative brief & prompt</span>
                    <textarea
                      value={prompt}
                      rows={4}
                      aria-label="Prompt"
                      onChange={(event) => setPrompt(event.target.value)}
                      className="mt-1.5 w-full resize-y rounded-md border border-white/15 bg-black px-3 py-2 text-sm leading-relaxed text-white focus:border-[var(--csc-accent)] focus:outline-none"
                    />
                  </label>
                </section>
              </div>
            </div>
          </div>
        ) : null}

        {mediaTarget ? (
          <PitchMediaLibrary
            title={mediaTarget.kind === "slide" ? "Slide background" : "Supporting photo"}
            photos={PHOTO_LIBRARY}
            videos={libraryVideos}
            selectedPhoto={
              mediaTarget.kind === "slide"
                ? deck.find((item) => item.id === mediaTarget.slideId)?.image
                : undefined
            }
            selectedVideo={
              mediaTarget.kind === "slide"
                ? deck.find((item) => item.id === mediaTarget.slideId)?.video ?? undefined
                : undefined
            }
            allowVideo={mediaTarget.kind === "slide"}
            uploading={Boolean(uploadingId) || Boolean(uploadingInlineKey)}
            overlay={
              mediaTarget.kind === "slide"
                ? {
                    enabled:
                      deck.find((item) => item.id === mediaTarget.slideId)?.photoOverlay === "salmon",
                    amount:
                      deck.find((item) => item.id === mediaTarget.slideId)?.photoOverlayAmount ?? 1,
                    color: deck.find((item) => item.id === mediaTarget.slideId)?.photoOverlayColor,
                  }
                : undefined
            }
            onClose={() => setMediaTarget(null)}
            onPickPhoto={(photo) => {
              const target = mediaTarget;
              rememberHistory();
              if (target.kind === "slide") {
                patchSlide(target.slideId, (current) => ({
                  ...current,
                  image: photo.src,
                  imageAlt: photo.alt,
                }));
                return;
              }
              if (target.kind === "block") {
                patchSlide(target.slideId, (current) => {
                  const existing = current.blocks[target.blockIndex];
                  if (!existing || !("text" in existing)) return current;
                  return updateBlock(current, target.blockIndex, {
                    ...existing,
                    image: photo.src,
                    imageAlt: photo.alt,
                  });
                });
                return;
              }
              patchSlide(target.slideId, (current) => {
                const existing = current.blocks[target.blockIndex];
                if (existing?.type !== "list") return current;
                const previous = existing.itemMedia?.[target.itemIndex];
                const nextMedia = {
                  src: photo.src,
                  alt: photo.alt,
                  ...(previous?.side === "right" ? { side: "right" as const } : {}),
                  ...(previous?.width ? { width: previous.width } : {}),
                };
                const mediaList = Array.from({ length: existing.items.length }, (_, idx) =>
                  idx === target.itemIndex ? nextMedia : existing.itemMedia?.[idx] ?? null
                );
                return updateBlock(current, target.blockIndex, {
                  type: "list",
                  items: existing.items,
                  itemMedia: mediaList,
                });
              });
            }}
            onPickVideo={(video) => {
              if (mediaTarget.kind !== "slide") return;
              rememberHistory();
              patchSlide(mediaTarget.slideId, (current) => ({
                ...current,
                video: video.src,
                videoLabel: video.label,
              }));
            }}
            onRemoveVideo={() => {
              if (mediaTarget.kind !== "slide") return;
              rememberHistory();
              patchSlide(mediaTarget.slideId, (current) => ({
                ...current,
                video: undefined,
                videoLabel: undefined,
              }));
            }}
            onOverlay={(next) => {
              if (mediaTarget.kind !== "slide") return;
              patchSlide(mediaTarget.slideId, (current) => ({
                ...current,
                photoOverlay: next.enabled ? "salmon" : undefined,
                photoOverlayAmount: next.amount,
                ...(next.color ? { photoOverlayColor: next.color } : {}),
              }));
            }}
            onUploadPhoto={(file) => {
              const target = mediaTarget;
              const slide = deck.find((item) => item.id === target.slideId);
              if (!slide) return;
              if (target.kind === "slide") {
                rememberHistory();
                void replaceMedia(slide, file, "image");
                return;
              }
              const key =
                target.kind === "block"
                  ? `${slide.id}-${target.blockIndex}-inline`
                  : `${slide.id}-${target.blockIndex}-item-${target.itemIndex}`;
              void uploadInlinePhoto(slide.id, key, file, (url, alt) => {
                rememberHistory();
                if (target.kind === "block") {
                  patchSlide(slide.id, (current) => {
                    const existing = current.blocks[target.blockIndex];
                    if (!existing || !("text" in existing)) return current;
                    return updateBlock(current, target.blockIndex, {
                      ...existing,
                      image: url,
                      imageAlt: alt,
                    });
                  });
                  return;
                }
                patchSlide(slide.id, (current) => {
                  const existing = current.blocks[target.blockIndex];
                  if (existing?.type !== "list") return current;
                  const mediaList = Array.from({ length: existing.items.length }, (_, idx) =>
                    idx === target.itemIndex
                      ? { src: url, alt }
                      : existing.itemMedia?.[idx] ?? null
                  );
                  return updateBlock(current, target.blockIndex, {
                    type: "list",
                    items: existing.items,
                    itemMedia: mediaList,
                  });
                });
              });
            }}
            onUploadVideo={(file) => {
              if (mediaTarget.kind !== "slide") return;
              const slide = deck.find((item) => item.id === mediaTarget.slideId);
              if (!slide) return;
              rememberHistory();
              void replaceMedia(slide, file, "video");
            }}
          />
        ) : null}
        {/* Destructive action confirmation modal (#14) */}
        {confirmDialog ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              aria-hidden="true"
              className="fixed inset-0 bg-black/80"
              onClick={() => setConfirmDialog(null)}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="pitch-confirm-heading"
              className="relative z-10 w-full max-w-md rounded-xl border border-[var(--csc-row-divider)] bg-[var(--csc-shell-bg)] p-5 text-white shadow-2xl"
            >
              {confirmDialog.kind === "reset" ? (
                <>
                  <h2 id="pitch-confirm-heading" className="text-base font-semibold text-white">
                    {resetInfo.heading}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-white/70">{resetInfo.detail}</p>
                  <div className="mt-5 flex justify-end gap-2">
                    <EditorButton onClick={() => setConfirmDialog(null)}>Cancel</EditorButton>
                    <EditorButton
                      variant="danger"
                      disabled={saving}
                      onClick={() => void confirmResetDeck()}
                    >
                      {resetInfo.confirmLabel}
                    </EditorButton>
                  </div>
                </>
              ) : (
                <>
                  <h2 id="pitch-confirm-heading" className="text-base font-semibold text-white">
                    Delete {unitNoun.toLowerCase()} {confirmDialog.index + 1}, &ldquo;
                    {slideLabel(confirmDialog.slide)}&rdquo;?
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-white/70">
                    This removes the {unitNoun.toLowerCase()} and its content blocks from this pitch. You can undo right after deleting.
                  </p>
                  <div className="mt-5 flex justify-end gap-2">
                    <EditorButton onClick={() => setConfirmDialog(null)}>Cancel</EditorButton>
                    <EditorButton
                      variant="danger"
                      onClick={() => confirmDeleteSlide(confirmDialog.slide, confirmDialog.index)}
                    >
                      Delete {unitNoun.toLowerCase()}
                    </EditorButton>
                  </div>
                </>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </SettingsSubpage>
  );
}

function LockIcon() {
  return (
    <span role="img" title="Password protected" aria-label="Password protected" className="text-white/60">
      <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden="true">
        <rect x="2.75" y="6" width="8.5" height="6.25" rx="1.25" stroke="currentColor" strokeWidth="1.2" />
        <path d="M4.5 6V4.4a2.5 2.5 0 0 1 5 0V6" stroke="currentColor" strokeWidth="1.2" />
      </svg>
    </span>
  );
}

function FilingMenu({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: ReadonlyArray<{ key: string; label: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-white/60">{label}</span>
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-md border border-white/15 bg-black px-3 py-2 text-sm text-white focus:border-[var(--csc-accent)] focus:outline-none"
      >
        <option value="">None</option>
        {options.map((option) => (
          <option key={option.key} value={option.key}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
