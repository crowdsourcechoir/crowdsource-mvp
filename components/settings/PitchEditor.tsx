"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { CopyBlock, ListItemMedia, PitchSlide } from "@/app/sobeca-song-garden/content";
import { DEFAULT_COPY_COLOR } from "@/lib/sobeca-pitch/copy";
import { PHOTO_LIBRARY } from "@/lib/pitches/photo-library";
import { directVideoUrl } from "@/lib/pitches/video-source";
import { uploadedLibraryVideos, videoTitleFromFilename, type LibraryVideo } from "@/lib/pitches/video-library";
import { pitchUploadLimitError } from "@/lib/pitches/upload-limits";
import { plainPitchText } from "@/lib/pitches/rich-text";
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
  addTableColumn,
  addTableRow,
  besideDestination,
  blockForAddChoice,
  duplicateBlock,
  duplicateSlide,
  insertBlock,
  insertSlide,
  moveSlide,
  applyBlockWidth,
  placeBeside,
  setBlockSpan,
  removeBlock,
  reorderSlides,
  removeListItem,
  removeSlide,
  renameSlide,
  shareSlideBackground,
  removeTableRow,
  reorderBlocks,
  type SlideEdit,
} from "@/lib/pitches/structure";
import { PitchLivePreview } from "@/components/pitch/PitchLivePreview";
import {
  stageFieldKey,
  type StageField,
  type StageMediaTarget,
  type StageSession,
} from "@/components/pitch/stage-edit";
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
import { clampInlinePhotoWidth, clampPagePhotoWidth, clampPageVideoHeight } from "@/lib/pitches/inline-photo";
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

async function uploadFailure(response: Response): Promise<string> {
  const detail = await response.text().catch(() => "");
  if (
    response.status === 413 ||
    /maximum allowed size|payload too large|entity too large|object exceeded|file size/i.test(detail)
  ) {
    return "Storage rejected that file. Raise the Supabase Storage global file size limit above the video size, then try again.";
  }
  if (detail.trim()) {
    try {
      const parsed = JSON.parse(detail) as { error?: string; message?: string };
      if (typeof parsed.error === "string" && parsed.error.trim()) return parsed.error.trim();
      if (typeof parsed.message === "string" && parsed.message.trim()) return parsed.message.trim();
    } catch {
      /* plain text */
    }
  }
  return `Upload failed (${response.status || "network"}).`;
}

function uploadCaughtError(err: unknown): string {
  if (err instanceof Error && err.message.trim()) {
    if (/failed to fetch|networkerror|load failed/i.test(err.message)) {
      return "Upload could not finish. Check the connection, or raise the Supabase Storage file size limit if the clip is large.";
    }
    return err.message;
  }
  return "Upload failed";
}

function slideLabel(slide: PitchSlide): string {
  const named = slide.name?.trim();
  if (named) return named;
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

function SlideRenameField({
  value,
  label,
  onChange,
  onCommit,
  onCancel,
}: {
  value: string;
  label: string;
  onChange: (value: string) => void;
  onCommit: (value: string) => void;
  onCancel: () => void;
}) {
  return (
    <input
      autoFocus
      type="text"
      value={value}
      aria-label={label}
      maxLength={80}
      className="min-w-0 flex-1 rounded-md border border-[var(--csc-accent)] bg-black px-1.5 py-0.5 text-sm text-white focus:outline-none"
      onChange={(event) => onChange(event.target.value)}
      onClick={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onBlur={(event) => onCommit(event.currentTarget.value)}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Enter") {
          event.preventDefault();
          event.currentTarget.blur();
        }
        if (event.key === "Escape") {
          event.preventDefault();
          onCancel();
          event.currentTarget.blur();
        }
      }}
    />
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
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [stageFocus, setStageFocus] = useState<{ slideId: string; field: StageField } | null>(null);
  const gestureRef = useRef(false);
  const [autosaveState, setAutosaveState] = useState<AutosaveState>("saved");
  const [keepBackground, setKeepBackground] = useState(false);
  const keepBackgroundRef = useRef(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [uploadingInlineKey, setUploadingInlineKey] = useState<string | null>(null);
  const [mediaUploadStatus, setMediaUploadStatus] = useState<string | null>(null);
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
  const dropLineRef = useRef<{
    kind: "slide" | "block";
    slideId: string | null;
    gap: number;
    side?: "left" | "right";
    target?: number;
  } | null>(null);
  const lineEl = useRef<HTMLDivElement>(null);
  const focusRef = useRef<{ slideId: string; blockIndex: number; itemIndex?: number } | null>(null);
  const [mediaTarget, setMediaTarget] = useState<
    | { kind: "slide"; slideId: string }
    | { kind: "block"; slideId: string; blockIndex: number }
    | { kind: "list-item"; slideId: string; blockIndex: number; itemIndex: number }
    | { kind: "image"; slideId: string; blockIndex: number }
    | { kind: "new-image"; slideId: string; index: number; replace?: boolean }
    | { kind: "video"; slideId: string; blockIndex: number }
    | { kind: "new-video"; slideId: string; index: number; replace?: boolean }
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
  const [renaming, setRenaming] = useState<{ id: string; place: "chip" | "outline" | "title" } | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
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
  const renameCancel = useRef(false);
  const renamingRef = useRef<{ id: string; place: "chip" | "outline" | "title" } | null>(null);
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
    const holdMs = message.length > 48 ? 8000 : 3500;
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToast(null);
    }, holdMs);
  }

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const mediaOpenKey =
    mediaTarget == null
      ? null
      : `${mediaTarget.kind}:${"slideId" in mediaTarget ? mediaTarget.slideId : ""}`;
  useEffect(() => {
    if (mediaOpenKey) setMediaUploadStatus(null);
  }, [mediaOpenKey]);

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
        const target = event.target as HTMLElement | null;
        const selection = window.getSelection();
        if (
          target?.isContentEditable &&
          selection &&
          !selection.isCollapsed &&
          target.contains(selection.anchorNode)
        ) {
          event.preventDefault();
          document.execCommand("bold");
          return;
        }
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
    const limitError = pitchUploadLimitError(kind, file.size);
    if (limitError) {
      setMediaUploadStatus(limitError);
      showToast(limitError);
      return;
    }
    setUploadingId(slide.id);
    setMediaUploadStatus(kind === "video" ? "Uploading video…" : "Uploading photo…");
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
      const prep = await prepared.json().catch(() => ({}));
      if (!prepared.ok) throw new Error(prep.error ?? "Could not prepare upload");
      const put = await fetch(prep.upload.signedUrl, {
        method: "PUT",
        headers: { "Content-Type": prep.upload.contentType },
        body: file,
      });
      if (!put.ok) throw new Error(await uploadFailure(put));
      const url = prep.upload.publicUrl as string;
      const edited = (slidesRef.current ?? []).map((item) => {
        if (item.id !== slide.id) return item;
        if (kind === "video") return { ...item, video: url, videoLabel: videoTitleFromFilename(file.name) || undefined };
        return { ...item, image: url, video: undefined, videoLabel: undefined };
      });
      const next = keepBackgroundRef.current ? shareSlideBackground(edited, slide.id) : edited;
      slidesRef.current = next;
      setSlides(next);
      setMediaUploadStatus(null);
      setMediaTarget(null);
      showToast(kind === "video" ? "Video uploaded" : "Photo uploaded");
    } catch (err) {
      const message = uploadCaughtError(err);
      setMediaUploadStatus(message);
      showToast(message);
    } finally {
      setUploadingId(null);
    }
  }

  async function uploadInlinePhoto(
    slideId: string,
    targetKey: string,
    file: File,
    apply: (url: string, alt: string) => void,
    kind: "image" | "video" = "image"
  ) {
    const limitError = pitchUploadLimitError(kind, file.size);
    if (limitError) {
      setMediaUploadStatus(limitError);
      showToast(limitError);
      return;
    }
    setUploadingInlineKey(targetKey);
    setMediaUploadStatus(kind === "video" ? "Uploading video…" : "Uploading photo…");
    try {
      const prepared = await fetch(`/api/pitches/${id}/background`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slideId: `${slideId}-inline`,
          name: file.name,
          contentType: file.type,
          size: file.size,
          kind,
        }),
      });
      const prep = await prepared.json().catch(() => ({}));
      if (!prepared.ok) throw new Error(prep.error ?? "Could not prepare upload");
      const put = await fetch(prep.upload.signedUrl, {
        method: "PUT",
        headers: { "Content-Type": prep.upload.contentType },
        body: file,
      });
      if (!put.ok) throw new Error(await uploadFailure(put));
      const url = prep.upload.publicUrl as string;
      const alt = videoTitleFromFilename(file.name) || (kind === "video" ? "Video" : "Supporting image");
      apply(url, alt);
      setMediaUploadStatus(null);
      setMediaTarget(null);
      showToast(kind === "video" ? "Video uploaded" : "Supporting photo uploaded");
    } catch (err) {
      const message = uploadCaughtError(err);
      setMediaUploadStatus(message);
      showToast(message);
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

  function setKeepBackgroundOnAll(next: boolean, sourceId?: string) {
    keepBackgroundRef.current = next;
    setKeepBackground(next);
    if (!next) {
      showToast("Background changes stay on this slide");
      return;
    }
    const current = slidesRef.current ?? deck;
    const idToUse = sourceId ?? activeId ?? current[0]?.id;
    if (!idToUse) return;
    rememberHistory();
    const shared = shareSlideBackground(current, idToUse);
    slidesRef.current = shared;
    setSlides(shared);
    showToast("Background saved on every slide");
  }

  function paintBackground(slideId: string, recipe: (slide: PitchSlide) => PitchSlide) {
    const base = slidesRef.current ?? deck;
    const edited = base.map((item) => (item.id === slideId ? recipe(item) : item));
    const next = keepBackgroundRef.current ? shareSlideBackground(edited, slideId) : edited;
    slidesRef.current = next;
    setSlides(next);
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
    next: {
      kind: "slide" | "block";
      slideId: string | null;
      gap: number;
      side?: "left" | "right";
      target?: number;
    } | null,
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
    el.style.display = "block";
    if (next.side) {
      el.style.top = `${rect.top}px`;
      el.style.left = next.side === "left" ? `${rect.left}px` : `${rect.right - 2}px`;
      el.style.width = "2px";
      el.style.height = `${rect.height}px`;
      return;
    }
    const y = before ? rect.top : Math.max(rect.top, rect.bottom - 2);
    el.style.top = `${y}px`;
    el.style.left = `${rect.left}px`;
    el.style.width = `${rect.width}px`;
    el.style.height = "2px";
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
    if (line.side && line.target !== undefined && line.target !== drag.index) {
      const to = besideDestination(drag.index, line.target, line.side);
      rememberHistory();
      const result = placeBeside(slidesRef.current ?? [], drag.slideId, drag.index, line.target, line.side);
      if ("error" in result) return;
      commit(result);
      writeKeys(drag.slideId, moveBlockKey(keysFor(drag.slideId, count), drag.index, to));
      return;
    }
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
    if (choice === "photo" || choice === "video") {
      setSlashTarget(null);
      setMediaTarget(
        choice === "video" ? { kind: "new-video", slideId, index } : { kind: "new-image", slideId, index }
      );
      return;
    }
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
    const field: StageField =
      choice === "list"
        ? { kind: "list-item", blockIndex: index, itemIndex: 0 }
        : choice === "table"
          ? { kind: "table-header", blockIndex: index, column: 0 }
          : { kind: "text", blockIndex: index };
    focusStageField(slideId, field);
  }

  function replaceFocusedBlock(slideId: string, index: number, choice: AddBlockChoice) {
    if (choice === "photo" || choice === "video") {
      setSlashTarget(null);
      setMediaTarget(
        choice === "video"
          ? { kind: "new-video", slideId, index, replace: true }
          : { kind: "new-image", slideId, index, replace: true }
      );
      return;
    }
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

  function beginRename(slide: PitchSlide, place: "chip" | "outline" | "title") {
    renameCancel.current = false;
    const next = { id: slide.id, place };
    renamingRef.current = next;
    setActiveId(slide.id);
    setOpenSlideMenuId(null);
    setRenameDraft(slideLabel(slide));
    setRenaming(next);
  }

  function cancelRename() {
    renameCancel.current = true;
    renamingRef.current = null;
    setRenaming(null);
  }

  function finishRename(raw: string) {
    if (renameCancel.current) {
      renameCancel.current = false;
      renamingRef.current = null;
      return;
    }
    const current = renamingRef.current;
    if (!current) return;
    renamingRef.current = null;
    setRenaming(null);
    const slide = (slidesRef.current ?? []).find((item) => item.id === current.id);
    const next = raw.trim();
    if (!slide || next === slideLabel(slide)) return;
    const titledIndex = slide.name
      ? -1
      : slide.blocks.findIndex(
          (block) =>
            (block.type === "title" || block.type === "heading") &&
            "text" in block &&
            plainPitchText(block.text).trim()
        );
    rememberHistory();
    if (titledIndex >= 0 && next) {
      const blocks = slide.blocks.slice();
      const block = blocks[titledIndex];
      if (block && "text" in block) {
        blocks[titledIndex] = { ...block, text: next };
        commit({
          slides: (slidesRef.current ?? []).map((item) => (item.id === slide.id ? { ...item, blocks } : item)),
          id: slide.id,
        });
        return;
      }
    }
    commit(renameSlide(slidesRef.current ?? [], current.id, next));
  }

  function addSlide(afterId: string | null) {
    const current = slidesRef.current ?? deck;
    rememberHistory();
    const result = commit(insertSlide(current, afterId));
    if (!result?.id) return;
    if (keepBackgroundRef.current && afterId && slidesRef.current) {
      const shared = shareSlideBackground(slidesRef.current, afterId);
      slidesRef.current = shared;
      setSlides(shared);
    }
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

  function focusStageField(slideId: string, field: StageField) {
    setPlayingId(null);
    setStageFocus({ slideId, field });
    if (field.kind !== "closing") {
      focusRef.current = {
        slideId,
        blockIndex: field.blockIndex,
        ...(field.kind === "list-item" ? { itemIndex: field.itemIndex } : {}),
      };
    }
    window.setTimeout(() => {
      document.querySelector<HTMLElement>(`[data-stage-field="${stageFieldKey(field)}"]`)?.focus();
    }, 40);
  }

  function writeStageText(slideId: string, field: StageField, value: string) {
    if (field.kind === "image" || field.kind === "video") return;
    if (field.kind === "closing") {
      patchSlide(slideId, (current) => ({ ...current, bottom: value }), { kind: "closing" });
      return;
    }
    if (field.kind === "text") {
      patchSlide(
        slideId,
        (current) => {
          const existing = current.blocks[field.blockIndex];
          if (!existing || !("text" in existing)) return current;
          return updateBlock(current, field.blockIndex, { ...existing, text: value });
        },
        { kind: "block", blockIndex: field.blockIndex }
      );
      return;
    }
    if (field.kind === "list-item") {
      patchSlide(
        slideId,
        (current) => {
          const existing = current.blocks[field.blockIndex];
          if (existing?.type !== "list") return current;
          const items = existing.items.slice();
          items[field.itemIndex] = value;
          return updateBlock(current, field.blockIndex, { ...existing, items });
        },
        { kind: "list-item", blockIndex: field.blockIndex, itemIndex: field.itemIndex }
      );
      return;
    }
    if (field.kind === "table-header") {
      patchSlide(slideId, (current) => {
        const existing = current.blocks[field.blockIndex];
        if (existing?.type !== "table") return current;
        const headers = existing.headers.slice();
        headers[field.column] = value;
        return updateBlock(current, field.blockIndex, { ...existing, headers });
      });
      return;
    }
    patchSlide(
      slideId,
      (current) => {
        const existing = current.blocks[field.blockIndex];
        if (existing?.type !== "table") return current;
        const rows = existing.rows.map((row) => row.slice());
        const row = rows[field.row];
        if (!row) return current;
        row[field.column] = value;
        return updateBlock(current, field.blockIndex, { ...existing, rows });
      },
      { kind: "table-row", blockIndex: field.blockIndex, rowIndex: field.row }
    );
  }

  function applyBlockPhoto(slideId: string, blockIndex: number, nextMedia: ListItemMedia | null) {
    patchSlide(slideId, (current) => {
      const existing = current.blocks[blockIndex];
      if (!existing || !("text" in existing)) return current;
      if (!nextMedia?.src) {
        const cleared = { ...existing };
        delete cleared.image;
        delete cleared.imageAlt;
        delete cleared.imageSide;
        delete cleared.imageWidth;
        delete cleared.imageVideo;
        delete cleared.imageHeight;
        return updateBlock(current, blockIndex, cleared);
      }
      const next = {
        ...existing,
        image: nextMedia.src,
        ...(nextMedia.alt ? { imageAlt: nextMedia.alt } : { imageAlt: undefined }),
        ...(nextMedia.side === "right" ? { imageSide: "right" as const } : { imageSide: undefined }),
        ...(nextMedia.width ? { imageWidth: nextMedia.width } : { imageWidth: undefined }),
      };
      if (nextMedia.video) next.imageVideo = true;
      else delete next.imageVideo;
      if (nextMedia.video && nextMedia.height) next.imageHeight = nextMedia.height;
      else delete next.imageHeight;
      return updateBlock(current, blockIndex, next);
    });
  }

  function applyListPhoto(slideId: string, blockIndex: number, itemIndex: number, nextMedia: ListItemMedia | null) {
    patchSlide(slideId, (current) => {
      const existing = current.blocks[blockIndex];
      if (existing?.type !== "list") return current;
      const mediaList = Array.from({ length: existing.items.length }, (_, idx) =>
        idx === itemIndex ? nextMedia : existing.itemMedia?.[idx] ?? null
      );
      const hasAny = mediaList.some((entry) => Boolean(entry?.src));
      return updateBlock(
        current,
        blockIndex,
        hasAny ? { type: "list", items: existing.items, itemMedia: mediaList } : { type: "list", items: existing.items }
      );
    });
  }

  function currentListMedia(slideId: string, blockIndex: number, itemIndex: number): ListItemMedia | null {
    const block = (slidesRef.current ?? []).find((item) => item.id === slideId)?.blocks[blockIndex];
    if (block?.type !== "list") return null;
    return block.itemMedia?.[itemIndex] ?? null;
  }

  function currentBlockMedia(slideId: string, blockIndex: number): ListItemMedia | null {
    const block = (slidesRef.current ?? []).find((item) => item.id === slideId)?.blocks[blockIndex];
    if (!block || !("image" in block) || !block.image) return null;
    return {
      src: block.image,
      alt: block.imageAlt,
      ...(block.imageSide === "right" ? { side: "right" as const } : {}),
      ...(block.imageWidth ? { width: block.imageWidth } : {}),
      ...(block.imageVideo ? { video: true } : {}),
      ...(block.imageVideo && block.imageHeight ? { height: block.imageHeight } : {}),
    };
  }

  function writePhoto(slideId: string, target: StageMediaTarget, next: ListItemMedia | null) {
    if (target.kind === "image" || target.kind === "video") return;
    if (target.kind === "list-item") applyListPhoto(slideId, target.blockIndex, target.itemIndex, next);
    else applyBlockPhoto(slideId, target.blockIndex, next);
  }

  function commitStandalonePhoto(slideId: string, index: number, src: string, alt: string, replace: boolean) {
    const block = { type: "image" as const, src, alt };
    if (replace) {
      patchSlide(slideId, (current) => {
        if (!current.blocks[index]) return current;
        return updateBlock(current, index, block);
      });
      focusStageField(slideId, { kind: "image", blockIndex: index });
      setMediaTarget({ kind: "image", slideId, blockIndex: index });
      return true;
    }
    const current = slidesRef.current ?? [];
    const result = insertBlock(current, slideId, index, block);
    if ("error" in result) {
      showToast(result.error);
      return false;
    }
    commit(result);
    const count = current.find((item) => item.id === slideId)?.blocks.length ?? index;
    writeKeys(slideId, insertBlockKey(keysFor(slideId, count), index, `b-${Math.random().toString(36).slice(2, 10)}`));
    focusStageField(slideId, { kind: "image", blockIndex: index });
    setMediaTarget({ kind: "image", slideId, blockIndex: index });
    return true;
  }

  function commitStandaloneVideo(slideId: string, index: number, src: string, alt: string, replace: boolean) {
    const url = directVideoUrl(src);
    if (!url) {
      showToast("Use an https link, or a YouTube or Vimeo URL.");
      return false;
    }
    const block = { type: "video" as const, src: url, alt };
    if (replace) {
      patchSlide(slideId, (current) => {
        if (!current.blocks[index]) return current;
        const existing = current.blocks[index];
        const width = existing?.type === "video" ? existing.width : existing?.type === "image" ? existing.width : undefined;
        return updateBlock(current, index, { ...block, ...(width ? { width } : {}) });
      });
      focusStageField(slideId, { kind: "video", blockIndex: index });
      setMediaTarget(null);
      return true;
    }
    const current = slidesRef.current ?? [];
    const result = insertBlock(current, slideId, index, block);
    if ("error" in result) {
      showToast(result.error);
      return false;
    }
    commit(result);
    const count = current.find((item) => item.id === slideId)?.blocks.length ?? index;
    writeKeys(slideId, insertBlockKey(keysFor(slideId, count), index, `b-${Math.random().toString(36).slice(2, 10)}`));
    focusStageField(slideId, { kind: "video", blockIndex: index });
    setMediaTarget(null);
    return true;
  }

  function readPhoto(slideId: string, target: StageMediaTarget): ListItemMedia | null {
    if (target.kind === "image" || target.kind === "video") return null;
    return target.kind === "list-item"
      ? currentListMedia(slideId, target.blockIndex, target.itemIndex)
      : currentBlockMedia(slideId, target.blockIndex);
  }

  function stageSession(slideId: string): StageSession {
    return {
      structureOpen,
      selected: stageFocus?.slideId === slideId ? stageFocus.field : null,
      onText: (field, value) => writeStageText(slideId, field, value),
      onFocus: (field) => {
        setPlayingId((current) => (current === slideId ? null : current));
        setStageFocus({ slideId, field });
        if (field.kind !== "closing") {
          focusRef.current = {
            slideId,
            blockIndex: field.blockIndex,
            ...(field.kind === "list-item" ? { itemIndex: field.itemIndex } : {}),
          };
          armHistory(
            field.kind === "list-item"
              ? `list:${slideId}:${field.blockIndex}:${field.itemIndex}`
              : `block:${slideId}:${field.blockIndex}:${field.kind}:${field.kind === "table-cell" ? field.row : ""}:${"column" in field ? field.column : ""}`
          );
        } else {
          armHistory(`closing:${slideId}`);
        }
      },
      onBlur: () => {},
      onEnterList: (blockIndex, itemIndex) => {
        rememberHistory();
        commit(addListItem(slidesRef.current ?? [], slideId, blockIndex, itemIndex));
        focusStageField(slideId, { kind: "list-item", blockIndex, itemIndex: itemIndex + 1 });
      },
      onSlash: (blockIndex) => setSlashTarget({ slideId, blockIndex }),
      onOpenMedia: (target) => setMediaTarget({ ...target, slideId }),
      onPhotoWidth: (target, width) => {
        gestureRef.current = true;
        if (target.kind === "image" || target.kind === "video") {
          const mediaType = target.kind;
          armHistory(`photo:${slideId}:${mediaType}:${target.blockIndex}`);
          const nextWidth = clampPagePhotoWidth(width);
          patchSlide(slideId, (current) => {
            const existing = current.blocks[target.blockIndex];
            if (existing?.type !== mediaType) return current;
            const next = { ...existing };
            if (nextWidth) next.width = nextWidth;
            else delete next.width;
            return updateBlock(current, target.blockIndex, next);
          });
          return;
        }
        armHistory(`photo:${slideId}:${target.kind}:${target.blockIndex}:${"itemIndex" in target ? target.itemIndex : ""}`);
        const current = readPhoto(slideId, target);
        if (!current?.src) return;
        const nextWidth = clampInlinePhotoWidth(width);
        writePhoto(slideId, target, {
          ...current,
          ...(nextWidth ? { width: nextWidth } : { width: undefined }),
        });
      },
      onVideoHeight: (blockIndex, height) => {
        gestureRef.current = true;
        armHistory(`video-height:${slideId}:${blockIndex}`);
        const nextHeight = clampPageVideoHeight(height);
        patchSlide(slideId, (current) => {
          const existing = current.blocks[blockIndex];
          if (existing?.type !== "video") return current;
          const next = { ...existing };
          if (nextHeight) next.height = nextHeight;
          else delete next.height;
          return updateBlock(current, blockIndex, next);
        });
      },
      onInlineVideoHeight: (target, height) => {
        gestureRef.current = true;
        armHistory(
          `inline-video-height:${slideId}:${target.kind}:${target.blockIndex}:${"itemIndex" in target ? target.itemIndex : ""}`
        );
        const current = readPhoto(slideId, target);
        if (!current?.src || !current.video) return;
        const nextHeight = clampPageVideoHeight(height);
        writePhoto(slideId, target, {
          ...current,
          ...(nextHeight ? { height: nextHeight } : { height: undefined }),
        });
      },
      onPhotoSide: (target, side) => {
        const current = readPhoto(slideId, target);
        if (!current?.src) return;
        rememberHistory();
        writePhoto(slideId, target, {
          ...current,
          ...(side === "right" ? { side: "right" } : { side: undefined }),
        });
      },
      onClearPhoto: (target) => {
        rememberHistory();
        writePhoto(slideId, target, null);
      },
      onGestureStart: () => {
        gestureRef.current = true;
      },
      onGestureEnd: () => {
        gestureRef.current = false;
      },
      onBlockSpan: (blockIndex, span) => {
        gestureRef.current = true;
        armHistory(`span:${slideId}:${blockIndex}`);
        const result = setBlockSpan(slidesRef.current ?? [], slideId, blockIndex, span);
        if ("error" in result) return;
        commit(result);
      },
      onBlockWidth: (blockIndex, mode) => {
        rememberHistory();
        const result = applyBlockWidth(slidesRef.current ?? [], slideId, blockIndex, mode);
        if ("error" in result) {
          showToast(result.error);
          return;
        }
        commit(result);
      },
      onDragOverBlock: (blockIndex, event) => {
        if (!dragRef.current || dragRef.current.slideId !== slideId) return;
        event.preventDefault();
        pointerRef.current = event.clientY;
        const rect = event.currentTarget.getBoundingClientRect();
        const localX = event.clientX - rect.left;
        const edge = Math.min(72, rect.width * 0.22);
        if (dragRef.current.index !== blockIndex && localX <= edge) {
          showDropLine({ kind: "block", slideId, gap: blockIndex, side: "left", target: blockIndex }, rect);
          return;
        }
        if (dragRef.current.index !== blockIndex && localX >= rect.width - edge) {
          showDropLine({ kind: "block", slideId, gap: blockIndex + 1, side: "right", target: blockIndex }, rect);
          return;
        }
        const before = event.clientY < rect.top + rect.height / 2;
        showDropLine({ kind: "block", slideId, gap: before ? blockIndex : blockIndex + 1 }, rect, before);
      },
      onDropBlock: () => finishBlockDrag(),
      onStyle: (blockIndex, style) => {
        rememberHistory();
        patchSlide(slideId, (current) => {
          const existing = current.blocks[blockIndex];
          if (!existing || !("text" in existing)) return current;
          const keepIndent =
            (existing.type === "paragraph" || existing.type === "heading2" || existing.type === "heading3") &&
            (style === "paragraph" || style === "heading2" || style === "heading3") &&
            typeof existing.indent === "boolean";
          return updateBlock(current, blockIndex, {
            type: style,
            text: existing.text,
            ...(existing.bold ? { bold: true } : {}),
            ...(style === "paragraph" && existing.type === "paragraph" && existing.rule ? { rule: true } : {}),
            ...(keepIndent ? { indent: existing.indent } : {}),
            ...(existing.image ? { image: existing.image } : {}),
            ...(existing.image && existing.imageAlt ? { imageAlt: existing.imageAlt } : {}),
            ...(existing.image && existing.imageSide === "right" ? { imageSide: "right" as const } : {}),
            ...(existing.image && existing.imageWidth ? { imageWidth: existing.imageWidth } : {}),
            ...(existing.image && existing.imageVideo ? { imageVideo: true as const } : {}),
            ...(existing.image && existing.imageVideo && existing.imageHeight ? { imageHeight: existing.imageHeight } : {}),
            ...(existing.row ? { row: existing.row } : {}),
            ...(existing.span ? { span: existing.span } : {}),
            ...(style === "heading2" && existing.type === "heading2" && existing.icon ? { icon: existing.icon } : {}),
          });
        });
      },
      onToggleBold: (blockIndex) => {
        rememberHistory();
        patchSlide(slideId, (current) => {
          const existing = current.blocks[blockIndex];
          if (!existing || !("text" in existing)) return current;
          return updateBlock(current, blockIndex, { ...existing, bold: existing.bold ? undefined : true });
        });
      },
      onToggleIndent: (blockIndex) => {
        rememberHistory();
        patchSlide(slideId, (current) => {
          const existing = current.blocks[blockIndex];
          if (!existing) return current;
          if (existing.type === "heading2" || existing.type === "heading3") {
            return updateBlock(current, blockIndex, { ...existing, indent: existing.indent === false ? undefined : false });
          }
          if (existing.type !== "paragraph") return current;
          const next = !paragraphIndentChoice(current.blocks, blockIndex);
          const fallback = sectionIndentDefault(current.blocks, blockIndex);
          return updateBlock(current, blockIndex, { ...existing, indent: next === fallback ? undefined : next });
        });
      },
      onSetIcon: (blockIndex, icon) => {
        rememberHistory();
        patchSlide(slideId, (current) => {
          const existing = current.blocks[blockIndex];
          if (existing?.type !== "heading2") return current;
          return updateBlock(current, blockIndex, { ...existing, icon });
        });
      },
      onToggleRule: (blockIndex) => {
        rememberHistory();
        patchSlide(slideId, (current) => {
          const existing = current.blocks[blockIndex];
          if (existing?.type !== "paragraph") return current;
          return updateBlock(current, blockIndex, { ...existing, rule: existing.rule ? undefined : true });
        });
      },
      onDeleteBlock: (blockIndex) => {
        const count = (slidesRef.current ?? []).find((item) => item.id === slideId)?.blocks.length ?? 0;
        const result = removeBlock(slidesRef.current ?? [], slideId, blockIndex);
        if ("error" in result) {
          showToast(result.error);
          return;
        }
        rememberHistory();
        commit(result);
        writeKeys(slideId, removeBlockKey(keysFor(slideId, count), blockIndex));
        setStageFocus(null);
      },
      onDeleteListItem: (blockIndex, itemIndex) => {
        const result = removeListItem(slidesRef.current ?? [], slideId, blockIndex, itemIndex);
        if ("error" in result) {
          showToast(result.error);
          return;
        }
        rememberHistory();
        commit(result);
      },
      onAddTableRow: (blockIndex) => {
        rememberHistory();
        commit(addTableRow(slidesRef.current ?? [], slideId, blockIndex));
      },
      onAddTableColumn: (blockIndex) => {
        rememberHistory();
        commit(addTableColumn(slidesRef.current ?? [], slideId, blockIndex));
      },
      onDeleteTableRow: (blockIndex, rowIndex) => {
        rememberHistory();
        commit(removeTableRow(slidesRef.current ?? [], slideId, blockIndex, rowIndex));
      },
      onInsert: (index, choice) => placeBlock(slideId, index, choice),
      onDragStartBlock: (blockIndex, event) => {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", `block:${slideId}:${blockIndex}`);
        dragRef.current = { slideId, index: blockIndex };
        ensureScrollLoop();
      },
      onDragEndBlock: () => {
        if (!dragRef.current) return;
        finishBlockDrag();
      },
    };
  }

  const activeSlideIndex = deck.findIndex((item) => item.id === resolvedActiveId);
  const activeSlide = activeSlideIndex >= 0 ? deck[activeSlideIndex] : null;

  function duplicateActiveSlide() {
    if (!activeSlide) return;
    handleDuplicateSlide(activeSlide.id);
  }

  function askDeleteActiveSlide() {
    if (!activeSlide || deck.length < 2) return;
    setConfirmDialog({ kind: "delete-slide", slide: activeSlide, index: activeSlideIndex });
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
        {toast ? (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed bottom-6 left-1/2 z-[80] max-w-[min(32rem,92vw)] -translate-x-1/2 rounded-lg border border-[var(--csc-accent)]/50 bg-black/95 px-4 py-2.5 text-center text-sm text-[var(--csc-accent)] shadow-xl"
          >
            {toast}
          </div>
        ) : null}
        <div
          ref={lineEl}
          aria-hidden
          className="pointer-events-none fixed z-[70] hidden bg-[var(--csc-accent)]"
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
                        <span className="mt-1 block text-[11px] text-white/45">
                          Visitors open this link. /2026-wrapped works, and so does /pitch/anthem.
                        </span>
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
                      disabled={!activeSlide}
                      onClick={() => {
                        setPitchMenuOpen(false);
                        duplicateActiveSlide();
                      }}
                      className="block w-full px-3.5 py-2 text-left text-xs text-white/85 hover:bg-white/5 hover:text-white disabled:opacity-50"
                    >
                      Duplicate this slide
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={!activeSlide || deck.length < 2}
                      title={deck.length < 2 ? "A pitch needs at least one slide." : undefined}
                      onClick={() => {
                        setPitchMenuOpen(false);
                        askDeleteActiveSlide();
                      }}
                      className="block w-full px-3.5 py-2 text-left text-xs text-red-300 hover:bg-white/5 hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Delete this slide…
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
              <span className="flex flex-wrap items-center justify-end gap-1.5">
                <EditorButton onClick={() => addSlide(resolvedActiveId)}>+ Add slide</EditorButton>
                <EditorButton onClick={duplicateActiveSlide} disabled={!activeSlide}>
                  Duplicate
                </EditorButton>
                <EditorButton
                  variant="danger"
                  onClick={askDeleteActiveSlide}
                  disabled={!activeSlide || deck.length < 2}
                  title={deck.length < 2 ? "A pitch needs at least one slide." : "Delete this slide"}
                >
                  Delete
                </EditorButton>
              </span>
            ) : null}
          </div>
          <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-1">
            {deck.map((item, index) => {
              const selected = item.id === resolvedActiveId;
              const naming = renaming?.id === item.id && renaming.place === "chip";
              if (naming) {
                return (
                  <span key={item.id} className="flex shrink-0 items-center gap-1">
                    <span className="text-xs text-[var(--csc-accent)]">{index + 1}.</span>
                    <SlideRenameField
                      value={renameDraft}
                      label={`Rename slide ${index + 1}`}
                      onChange={setRenameDraft}
                      onCommit={finishRename}
                      onCancel={cancelRename}
                    />
                  </span>
                );
              }
              return (
                <button
                  key={item.id}
                  type="button"
                  title="Double-click to rename"
                  onClick={() => selectSlide(item.id)}
                  onDoubleClick={() => beginRename(item, "chip")}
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

        {/* Slide outline and the live stage. Edits happen on the stage. */}
        <div className="mt-5 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-6">
          <aside className="sticky top-16 hidden max-h-[calc(100dvh-5rem)] lg:flex lg:flex-col">
            <div className="mb-2.5 space-y-2">
              <span className="text-xs font-medium text-white/60">
                {sobeca ? "Sections" : "Slides"} ({deck.length})
              </span>
              {structureOpen ? (
                <div className="flex flex-wrap gap-1.5">
                  <EditorButton onClick={() => addSlide(resolvedActiveId)}>+ Add slide</EditorButton>
                  <EditorButton onClick={duplicateActiveSlide} disabled={!activeSlide} ariaLabel="Duplicate this slide">
                    Duplicate
                  </EditorButton>
                  <EditorButton
                    variant="danger"
                    onClick={askDeleteActiveSlide}
                    disabled={!activeSlide || deck.length < 2}
                    ariaLabel="Delete this slide"
                    title={deck.length < 2 ? "A pitch needs at least one slide." : "Delete this slide"}
                  >
                    Delete
                  </EditorButton>
                </div>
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
                    {renaming?.id === item.id && renaming.place === "outline" ? (
                      <span className="flex min-w-0 flex-1 items-center gap-2">
                        <span className="w-5 shrink-0 text-xs tabular-nums font-semibold text-[var(--csc-accent)]">
                          {index + 1}
                        </span>
                        <SlideRenameField
                          value={renameDraft}
                          label={`Rename slide ${index + 1}`}
                          onChange={setRenameDraft}
                          onCommit={finishRename}
                          onCancel={cancelRename}
                        />
                      </span>
                    ) : (
                      <button
                        type="button"
                        title="Double-click to rename"
                        onClick={() => selectSlide(item.id)}
                        onDoubleClick={() => beginRename(item, "outline")}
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
                    )}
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
            {visibleEntries.map(({ slide, index }) => {
              const closingOpen = slide.bottom !== undefined || Boolean(closingOpenBySlide[slide.id]);
              const slideMenuOpen = openSlideMenuId === slide.id;
              const slideFrames = buildSlidePreviewFrames(slide);
              const slideFrame = clampPreviewFrameIndex(previewStepBySlide[slide.id] ?? 0, slideFrames.length);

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
                      {renaming?.id === slide.id && renaming.place === "title" ? (
                        <h2 className="mt-0.5 text-lg font-semibold text-white">
                          <SlideRenameField
                            value={renameDraft}
                            label={`Rename slide ${index + 1}`}
                            onChange={setRenameDraft}
                            onCommit={finishRename}
                            onCancel={cancelRename}
                          />
                        </h2>
                      ) : (
                        <h2
                          className="mt-0.5 truncate text-lg font-semibold text-white"
                          title="Double-click to rename"
                          onDoubleClick={() => beginRename(slide, "title")}
                        >
                          {slideLabel(slide)}
                        </h2>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {structureOpen && slide.reveal === "steps" ? (
                        <span className="rounded border border-white/15 px-2 py-0.5 text-[11px] text-white/55">
                          Step by step
                        </span>
                      ) : null}

                      <button
                        type="button"
                        onClick={() => setMediaTarget({ kind: "slide", slideId: slide.id })}
                        className="rounded-md border border-white/15 px-2.5 py-1 text-xs text-white/75 hover:text-white"
                      >
                        Change media
                      </button>
                      <EditorButton
                        variant={keepBackground ? "active" : "quiet"}
                        ariaLabel="Keep background on all slides"
                        title="Save this slide’s background on every slide"
                        onClick={() => setKeepBackgroundOnAll(true, slide.id)}
                      >
                        Keep on all slides
                      </EditorButton>
                      {keepBackground ? (
                        <EditorButton onClick={() => setKeepBackgroundOnAll(false)}>Only this slide</EditorButton>
                      ) : null}
                      {structureOpen ? (
                        <>
                          <EditorButton onClick={() => handleDuplicateSlide(slide.id)}>Duplicate slide</EditorButton>
                          <EditorButton
                            variant="danger"
                            disabled={deck.length < 2}
                            title={deck.length < 2 ? "A pitch needs at least one slide." : "Delete this slide"}
                            onClick={() => setConfirmDialog({ kind: "delete-slide", slide, index })}
                          >
                            Delete slide
                          </EditorButton>
                        </>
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

                  <div className="mt-4 space-y-3">
                    <PitchLivePreview
                      slide={slide}
                      slideIndex={index}
                      slides={deck}
                      frames={slideFrames}
                      frameIndex={slideFrame}
                      onFrameChange={(nextIdx) => setPreviewFrameForSlide(slide.id, nextIdx)}
                      onSelectSlide={(dotIdx) => {
                        const target = deck[dotIdx];
                        if (target) selectSlide(target.id);
                      }}
                      structureOpen={structureOpen}
                      onRevealModeChange={(mode) => {
                        patchSlide(slide.id, (current) => ({
                          ...current,
                          reveal: mode === "steps" ? "steps" : undefined,
                        }));
                        setPreviewFrameForSlide(slide.id, 0);
                      }}
                      displayClass={displayClass}
                      monoClass={monoClass}
                      logo={resolvedPreviewLogo}
                      sobeca={sobeca}
                      edit={stageSession(slide.id)}
                      playing={playingId === slide.id}
                      onPlayingChange={(next) => {
                        setPlayingId(next ? slide.id : null);
                        if (next) setPreviewFrameForSlide(slide.id, 0);
                      }}
                    />
                    <div className="flex flex-wrap items-center gap-4">
                      {structureOpen ? (
                        <AddBlockMenu onChoose={(choice) => placeBlock(slide.id, slide.blocks.length, choice)} />
                      ) : null}
                      {slashTarget?.slideId === slide.id ? (
                        <AddBlockMenu
                          forceOpen
                          label="Change block"
                          onClose={() => setSlashTarget(null)}
                          onChoose={(choice) => replaceFocusedBlock(slide.id, slashTarget.blockIndex, choice)}
                        />
                      ) : null}
                      {closingOpen ? (
                        <button
                          type="button"
                          onClick={() => {
                            patchSlide(slide.id, (current) => ({ ...current, bottom: undefined }));
                            setClosingOpenBySlide((current) => ({ ...current, [slide.id]: false }));
                          }}
                          className="text-xs text-white/55 hover:text-white"
                        >
                          Remove closing reveal
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setClosingOpenBySlide((current) => ({ ...current, [slide.id]: true }));
                            patchSlide(slide.id, (current) => ({ ...current, bottom: current.bottom ?? "" }));
                            focusStageField(slide.id, { kind: "closing" });
                          }}
                          className="text-xs text-white/55 hover:text-[var(--csc-accent)]"
                        >
                          + Add closing reveal
                        </button>
                      )}
                    </div>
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
                    <span className="mt-1 block text-[11px] text-white/45">
                      Visitors open this link. /2026-wrapped works, and so does /pitch/anthem.
                    </span>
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
            title={
              mediaTarget.kind === "slide"
                ? "Slide background"
                : mediaTarget.kind === "video" || mediaTarget.kind === "new-video"
                  ? "Video"
                  : mediaTarget.kind === "image" || mediaTarget.kind === "new-image"
                    ? "Photo"
                    : "Supporting photo"
            }
            photos={PHOTO_LIBRARY}
            videos={libraryVideos}
            selectedPhoto={
              mediaTarget.kind === "slide"
                ? deck.find((item) => item.id === mediaTarget.slideId)?.image
                : mediaTarget.kind === "image"
                  ? (() => {
                      const block = deck.find((item) => item.id === mediaTarget.slideId)?.blocks[mediaTarget.blockIndex];
                      return block?.type === "image" ? block.src : undefined;
                    })()
                  : undefined
            }
            selectedVideo={
              mediaTarget.kind === "slide"
                ? deck.find((item) => item.id === mediaTarget.slideId)?.video ?? undefined
                : mediaTarget.kind === "video"
                  ? (() => {
                      const block = deck.find((item) => item.id === mediaTarget.slideId)?.blocks[mediaTarget.blockIndex];
                      return block?.type === "video" ? block.src : undefined;
                    })()
                  : mediaTarget.kind === "block" || mediaTarget.kind === "list-item"
                    ? (() => {
                        const media =
                          mediaTarget.kind === "list-item"
                            ? currentListMedia(mediaTarget.slideId, mediaTarget.blockIndex, mediaTarget.itemIndex)
                            : currentBlockMedia(mediaTarget.slideId, mediaTarget.blockIndex);
                        return media?.video ? media.src : undefined;
                      })()
                    : undefined
            }
            allowVideo={
              mediaTarget.kind === "slide" ||
              mediaTarget.kind === "video" ||
              mediaTarget.kind === "new-video" ||
              mediaTarget.kind === "block" ||
              mediaTarget.kind === "list-item"
            }
            videosOnly={mediaTarget.kind === "video" || mediaTarget.kind === "new-video"}
            uploading={Boolean(uploadingId) || Boolean(uploadingInlineKey)}
            statusMessage={mediaUploadStatus}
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
            backgroundScope={
              mediaTarget.kind === "slide"
                ? {
                    all: keepBackground,
                    onChange: (all) => setKeepBackgroundOnAll(all, mediaTarget.slideId),
                  }
                : undefined
            }
            onClose={() => {
              setMediaUploadStatus(null);
              setMediaTarget(null);
            }}
            onPickPhoto={(photo) => {
              const target = mediaTarget;
              rememberHistory();
              if (target.kind === "slide") {
                paintBackground(target.slideId, (current) => ({
                  ...current,
                  image: photo.src,
                  imageAlt: photo.alt,
                  video: undefined,
                  videoLabel: undefined,
                }));
                return;
              }
              if (target.kind === "block") {
                patchSlide(target.slideId, (current) => {
                  const existing = current.blocks[target.blockIndex];
                  if (!existing || !("text" in existing)) return current;
                  const next = { ...existing, image: photo.src, imageAlt: photo.alt };
                  delete next.imageVideo;
                  delete next.imageHeight;
                  return updateBlock(current, target.blockIndex, next);
                });
                return;
              }
              if (target.kind === "image") {
                patchSlide(target.slideId, (current) => {
                  const existing = current.blocks[target.blockIndex];
                  if (existing?.type !== "image") return current;
                  return updateBlock(current, target.blockIndex, {
                    type: "image",
                    src: photo.src,
                    alt: photo.alt,
                    ...(existing.width ? { width: existing.width } : {}),
                  });
                });
                return;
              }
              if (target.kind === "new-image") {
                commitStandalonePhoto(target.slideId, target.index, photo.src, photo.alt, Boolean(target.replace));
                return;
              }
              if (target.kind !== "list-item") return;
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
              const target = mediaTarget;
              rememberHistory();
              if (target.kind === "new-video") {
                commitStandaloneVideo(target.slideId, target.index, video.src, video.label, Boolean(target.replace));
                return;
              }
              if (target.kind === "video") {
                patchSlide(target.slideId, (current) => {
                  const existing = current.blocks[target.blockIndex];
                  if (existing?.type !== "video") return current;
                  return updateBlock(current, target.blockIndex, {
                    type: "video",
                    src: video.src,
                    alt: video.label,
                    ...(existing.width ? { width: existing.width } : {}),
                  });
                });
                return;
              }
              if (target.kind === "block") {
                const current = currentBlockMedia(target.slideId, target.blockIndex);
                applyBlockPhoto(target.slideId, target.blockIndex, {
                  src: video.src,
                  alt: video.label,
                  video: true,
                  ...(current?.side === "right" ? { side: "right" as const } : {}),
                  ...(current?.width ? { width: current.width } : {}),
                  ...(current?.video && current.height ? { height: current.height } : {}),
                });
                return;
              }
              if (target.kind === "list-item") {
                const current = currentListMedia(target.slideId, target.blockIndex, target.itemIndex);
                applyListPhoto(target.slideId, target.blockIndex, target.itemIndex, {
                  src: video.src,
                  alt: video.label,
                  video: true,
                  ...(current?.side === "right" ? { side: "right" as const } : {}),
                  ...(current?.width ? { width: current.width } : {}),
                  ...(current?.video && current.height ? { height: current.height } : {}),
                });
                return;
              }
              if (target.kind !== "slide") return;
              paintBackground(target.slideId, (current) => ({
                ...current,
                video: video.src,
                videoLabel: video.label,
              }));
            }}
            onUseUrl={
              mediaTarget.kind === "video" || mediaTarget.kind === "new-video"
                ? (url) => {
                    rememberHistory();
                    if (mediaTarget.kind === "new-video") {
                      commitStandaloneVideo(mediaTarget.slideId, mediaTarget.index, url, "Video", Boolean(mediaTarget.replace));
                      return;
                    }
                    const next = directVideoUrl(url);
                    if (!next) {
                      showToast("Use an https link, or a YouTube or Vimeo URL.");
                      return;
                    }
                    patchSlide(mediaTarget.slideId, (current) => {
                      const existing = current.blocks[mediaTarget.blockIndex];
                      if (existing?.type !== "video") return current;
                      return updateBlock(current, mediaTarget.blockIndex, {
                        type: "video",
                        src: next,
                        alt: existing.alt || "Video",
                        ...(existing.width ? { width: existing.width } : {}),
                      });
                    });
                  }
                : undefined
            }
            onRemoveVideo={
              mediaTarget.kind === "slide"
                ? () => {
                    rememberHistory();
                    paintBackground(mediaTarget.slideId, (current) => ({
                      ...current,
                      video: undefined,
                      videoLabel: undefined,
                    }));
                  }
                : undefined
            }
            onOverlay={
              mediaTarget.kind === "slide"
                ? (next) => {
                    paintBackground(mediaTarget.slideId, (current) => ({
                      ...current,
                      photoOverlay: next.enabled ? "salmon" : undefined,
                      photoOverlayAmount: next.amount,
                      ...(next.color ? { photoOverlayColor: next.color } : {}),
                    }));
                  }
                : undefined
            }
            onUploadPhoto={(file) => {
              const target = mediaTarget;
              const slide = deck.find((item) => item.id === target.slideId);
              if (!slide) return;
              if (target.kind === "slide") {
                rememberHistory();
                void replaceMedia(slide, file, "image");
                return;
              }
              if (target.kind === "new-image") {
                void uploadInlinePhoto(slide.id, `${slide.id}-new-photo-${target.index}`, file, (url, alt) => {
                  rememberHistory();
                  commitStandalonePhoto(slide.id, target.index, url, alt, Boolean(target.replace));
                });
                return;
              }
              if (target.kind !== "image" && target.kind !== "block" && target.kind !== "list-item") return;
              const key =
                target.kind === "image"
                  ? `${slide.id}-${target.blockIndex}-photo`
                  : target.kind === "block"
                    ? `${slide.id}-${target.blockIndex}-inline`
                    : `${slide.id}-${target.blockIndex}-item-${target.itemIndex}`;
              void uploadInlinePhoto(slide.id, key, file, (url, alt) => {
                rememberHistory();
                if (target.kind === "image") {
                  patchSlide(slide.id, (current) => {
                    const existing = current.blocks[target.blockIndex];
                    if (existing?.type !== "image") return current;
                    return updateBlock(current, target.blockIndex, {
                      type: "image",
                      src: url,
                      alt,
                      ...(existing.width ? { width: existing.width } : {}),
                    });
                  });
                  return;
                }
                if (target.kind === "block") {
                  patchSlide(slide.id, (current) => {
                    const existing = current.blocks[target.blockIndex];
                    if (!existing || !("text" in existing)) return current;
                    const next = { ...existing, image: url, imageAlt: alt };
                    delete next.imageVideo;
                    delete next.imageHeight;
                    return updateBlock(current, target.blockIndex, next);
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
              const target = mediaTarget;
              const slide = deck.find((item) => item.id === target.slideId);
              if (!slide) return;
              if (target.kind === "slide") {
                rememberHistory();
                void replaceMedia(slide, file, "video");
                return;
              }
              if (target.kind === "block" || target.kind === "list-item") {
                const key =
                  target.kind === "block"
                    ? `${slide.id}-${target.blockIndex}-inline`
                    : `${slide.id}-${target.blockIndex}-item-${target.itemIndex}`;
                void uploadInlinePhoto(
                  slide.id,
                  key,
                  file,
                  (url, alt) => {
                    rememberHistory();
                    if (target.kind === "block") {
                      const current = currentBlockMedia(slide.id, target.blockIndex);
                      applyBlockPhoto(slide.id, target.blockIndex, {
                        src: url,
                        alt,
                        video: true,
                        ...(current?.side === "right" ? { side: "right" as const } : {}),
                        ...(current?.width ? { width: current.width } : {}),
                        ...(current?.video && current.height ? { height: current.height } : {}),
                      });
                      return;
                    }
                    const current = currentListMedia(slide.id, target.blockIndex, target.itemIndex);
                    applyListPhoto(slide.id, target.blockIndex, target.itemIndex, {
                      src: url,
                      alt,
                      video: true,
                      ...(current?.side === "right" ? { side: "right" as const } : {}),
                      ...(current?.width ? { width: current.width } : {}),
                      ...(current?.video && current.height ? { height: current.height } : {}),
                    });
                  },
                  "video"
                );
                return;
              }
              if (target.kind !== "new-video" && target.kind !== "video") return;
              const key =
                target.kind === "new-video"
                  ? `${slide.id}-new-video-${target.index}`
                  : `${slide.id}-${target.blockIndex}-video`;
              void uploadInlinePhoto(
                slide.id,
                key,
                file,
                (url, alt) => {
                  rememberHistory();
                  if (target.kind === "new-video") {
                    commitStandaloneVideo(slide.id, target.index, url, alt, Boolean(target.replace));
                    return;
                  }
                  patchSlide(slide.id, (current) => {
                    const existing = current.blocks[target.blockIndex];
                    if (existing?.type !== "video") return current;
                    return updateBlock(current, target.blockIndex, {
                      type: "video",
                      src: url,
                      alt,
                      ...(existing.width ? { width: existing.width } : {}),
                    });
                  });
                },
                "video"
              );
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
