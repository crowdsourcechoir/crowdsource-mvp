"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { CopyBlock, InlineMediaSide, ListItemMedia, PitchSlide } from "@/app/sobeca-song-garden/content";
import { DEFAULT_COPY_COLOR } from "@/lib/sobeca-pitch/copy";
import { PHOTO_LIBRARY, type LibraryPhoto } from "@/lib/pitches/photo-library";
import { uploadedLibraryVideos, videoTitleFromFilename, type LibraryVideo } from "@/lib/pitches/video-library";
import { plainPitchText, toggleBoldMarkup } from "@/lib/pitches/rich-text";
import { paragraphIndentChoice, sectionIndentDefault } from "@/lib/pitches/section-indent";
import { SOBECA_PITCH_ID } from "@/lib/pitches/model";
import { pitchDraftKey, shouldApplySavedDraft } from "@/lib/pitches/autosave";
import {
  addListBlock,
  addListItem,
  addTableBlock,
  addTableRow,
  addTextBlock,
  insertSlide,
  moveBlock,
  moveSlide,
  removeBlock,
  removeListItem,
  removeSlide,
  removeTableRow,
  type SlideEdit,
} from "@/lib/pitches/structure";
import { GradedPhoto } from "@/components/pitch/GradedPhoto";
import {
  DEFAULT_PITCH_LOGO_ID,
  LOGO_LIBRARY,
  type PitchLogo,
} from "@/lib/pitches/logo-library";
import { SALMON_OVERLAY_COLOR } from "@/lib/pitches/photo-overlay";
import PitchLogosSection from "@/components/settings/PitchLogosSection";
import PitchOrgField from "@/components/settings/PitchOrgField";
import { PITCH_CATEGORY_OPTIONS, PITCH_WORK_OPTIONS } from "@/lib/pitches/library";
import { SettingsButton } from "@/components/settings/ui";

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

function slideLabel(slide: PitchSlide): string {
  const titled = slide.blocks.find((block) => block.type === "title" || block.type === "heading");
  return titled && "text" in titled ? titled.text : slide.id;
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

type PhotoFilterKey = "all" | "story" | "fan-chant" | "event" | "stage";

const PHOTO_FILTERS: ReadonlyArray<{ key: PhotoFilterKey; label: string }> = [
  { key: "all", label: "All" },
  { key: "story", label: "Story" },
  { key: "fan-chant", label: "Fan Chant" },
  { key: "event", label: "Events" },
  { key: "stage", label: "Stage" },
];

function filterLibraryPhotos(filter: PhotoFilterKey): readonly LibraryPhoto[] {
  if (filter === "all") return PHOTO_LIBRARY;
  if (filter === "stage") return PHOTO_LIBRARY.filter((photo) => photo.source === "site" || photo.source === "book");
  return PHOTO_LIBRARY.filter((photo) => photo.source === filter);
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
  children: string;
}) {
  return (
    <button
      type="button"
      className="csc-btn-circle shrink-0 text-sm disabled:cursor-not-allowed disabled:opacity-40"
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
}: {
  label: string;
  index: number;
  count: number;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}) {
  return (
    <span className="flex items-center gap-1">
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

function FitText({
  value,
  onChange,
  label,
  styleName,
  onStyle,
  bold = false,
  onToggleBold,
  rule = false,
  onToggleRule,
  indent = false,
  onToggleIndent,
  nextClick = false,
  onNextClick,
  inlineMedia = null,
  onInlineMedia,
  onUploadInlineMedia,
  uploadingInline = false,
  tools,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  styleName?: string;
  onStyle?: (style: (typeof TEXT_STYLES)[number]) => void;
  bold?: boolean;
  onToggleBold?: () => void;
  rule?: boolean;
  onToggleRule?: () => void;
  indent?: boolean;
  onToggleIndent?: () => void;
  nextClick?: boolean;
  onNextClick?: () => void;
  inlineMedia?: ListItemMedia | null;
  onInlineMedia?: (next: ListItemMedia | null) => void;
  onUploadInlineMedia?: (file: File) => void;
  uploadingInline?: boolean;
  tools?: ReactNode;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [photoFilter, setPhotoFilter] = useState<PhotoFilterKey>("all");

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
  const filteredPhotos = photoOpen ? filterLibraryPhotos(photoFilter) : PHOTO_LIBRARY;

  const textareaNode = (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      aria-label={label}
      onChange={(event) => onChange(event.target.value)}
      className={`min-w-0 flex-1 resize-none bg-transparent leading-snug text-white focus:outline-none ${
        styleName === "heading3" ? "font-mono text-base" : "text-sm"
      } ${bold ? "font-bold" : ""} ${indent && styleName === "paragraph" ? "pl-4" : ""}`}
    />
  );

  const previewThumb = hasPhoto && inlineMedia ? (
    <button
      type="button"
      onClick={() => setPhotoOpen((open) => !open)}
      title="Change or remove inline photo"
      aria-label={`Edit inline photo for ${label}`}
      className="h-12 w-20 shrink-0 overflow-hidden border border-[var(--csc-accent)] bg-black"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={inlineMedia.src} alt={inlineMedia.alt ?? ""} className="h-full w-full object-cover" />
    </button>
  ) : null;

  return (
    <div className="border-b border-[var(--csc-row-divider)] py-2">
      <span className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--csc-accent)]">{label}</span>
        <span className="flex flex-wrap items-center gap-2">
          {onStyle && styleName ? (
            <select
              aria-label={`${label} font style`}
              value={styleName}
              onChange={(event) => {
                const next = event.target.value;
                if ((TEXT_STYLES as readonly string[]).includes(next)) onStyle(next as (typeof TEXT_STYLES)[number]);
              }}
              className="bg-black text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--csc-accent)] focus:outline-none"
            >
              <option value="title">Title</option>
              <option value="heading">Heading</option>
              <option value="heading2">Heading 2</option>
              <option value="heading3">Heading 3</option>
              <option value="kicker">Kicker</option>
              <option value="line">Line</option>
              <option value="paragraph">Paragraph</option>
            </select>
          ) : null}
          {onToggleIndent ? (
            <button
              type="button"
              aria-pressed={indent}
              aria-label={`Indent ${label}`}
              title={
                styleName === "heading2" || styleName === "heading3"
                  ? "Indent the paragraphs under this header until the next header"
                  : "Indent this paragraph"
              }
              onMouseDown={(event) => event.preventDefault()}
              onClick={onToggleIndent}
              className={`text-[10px] uppercase tracking-[0.16em] ${
                indent ? "border border-[var(--csc-accent)] px-1.5 font-bold text-white" : "font-semibold text-[var(--csc-accent)]"
              }`}
            >
              →
            </button>
          ) : null}
          {onToggleRule ? (
            <button
              type="button"
              aria-pressed={rule}
              aria-label={`Lime vertical line on ${label}`}
              title="Lime vertical line beside the first line"
              onMouseDown={(event) => event.preventDefault()}
              onClick={onToggleRule}
              className={`text-[10px] uppercase tracking-[0.16em] ${
                rule ? "border border-[var(--csc-accent)] px-1.5 font-bold text-white" : "font-semibold text-[var(--csc-accent)]"
              }`}
            >
              Bar
            </button>
          ) : null}
          {onNextClick ? (
            <button
              type="button"
              aria-pressed={nextClick}
              aria-label={`Put ${label} at the bottom on the next click`}
              title="Put this text at the bottom on the next click"
              onMouseDown={(event) => event.preventDefault()}
              onClick={onNextClick}
              className={`text-[10px] uppercase tracking-[0.16em] ${
                nextClick ? "border border-[var(--csc-accent)] px-1.5 font-bold text-white" : "font-semibold text-[var(--csc-accent)]"
              }`}
            >
              Next click
            </button>
          ) : null}
          {onStyle ? (
            <button
              type="button"
              aria-pressed={bold}
              aria-label={`Bold ${label}`}
              title="Bold the line, or the selected words"
              onMouseDown={(event) => event.preventDefault()}
              onClick={applyBold}
              className={`text-[10px] uppercase tracking-[0.16em] ${
                bold ? "border border-[var(--csc-accent)] px-1.5 font-bold text-white" : "font-semibold text-[var(--csc-accent)]"
              }`}
            >
              Bold
            </button>
          ) : null}
          {onInlineMedia ? (
            <button
              type="button"
              aria-pressed={hasPhoto || photoOpen}
              aria-label={`Inline photo for ${label}`}
              title="Place a supporting photo in line with this text"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setPhotoOpen((open) => !open)}
              className={`text-[10px] uppercase tracking-[0.16em] ${
                hasPhoto || photoOpen
                  ? "border border-[var(--csc-accent)] px-1.5 font-bold text-white"
                  : "font-semibold text-[var(--csc-accent)]"
              }`}
            >
              Photo
            </button>
          ) : null}
          {tools}
        </span>
      </span>

      <div className="mt-1 flex items-center gap-3">
        {currentSide === "left" ? previewThumb : null}
        {textareaNode}
        {currentSide === "right" ? previewThumb : null}
      </div>

      {onInlineMedia && photoOpen ? (
        <div className="mt-2 border-t border-[var(--csc-row-divider)] pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {PHOTO_FILTERS.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  aria-pressed={photoFilter === option.key}
                  onClick={() => setPhotoFilter(option.key)}
                  className={`px-2 py-0.5 text-[10px] uppercase tracking-[0.16em] ${
                    photoFilter === option.key
                      ? "border border-[var(--csc-accent)] font-bold text-white"
                      : "border border-[var(--csc-row-divider)] text-white/70 hover:text-white"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {hasPhoto && inlineMedia ? (
                <>
                  <button
                    type="button"
                    aria-pressed={currentSide === "left"}
                    onClick={() =>
                      onInlineMedia({
                        src: inlineMedia.src,
                        alt: inlineMedia.alt,
                        side: undefined,
                      })
                    }
                    className={`px-1.5 py-0.5 text-[10px] uppercase tracking-[0.16em] ${
                      currentSide === "left"
                        ? "border border-[var(--csc-accent)] font-bold text-white"
                        : "text-[var(--csc-accent)]"
                    }`}
                  >
                    Left
                  </button>
                  <button
                    type="button"
                    aria-pressed={currentSide === "right"}
                    onClick={() =>
                      onInlineMedia({
                        src: inlineMedia.src,
                        alt: inlineMedia.alt,
                        side: "right",
                      })
                    }
                    className={`px-1.5 py-0.5 text-[10px] uppercase tracking-[0.16em] ${
                      currentSide === "right"
                        ? "border border-[var(--csc-accent)] font-bold text-white"
                        : "text-[var(--csc-accent)]"
                    }`}
                  >
                    Right
                  </button>
                </>
              ) : null}
              {onUploadInlineMedia ? (
                <label className="csc-link cursor-pointer text-[11px]">
                  {uploadingInline ? "Uploading…" : "Upload photo"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="sr-only"
                    disabled={uploadingInline}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (file) onUploadInlineMedia(file);
                    }}
                  />
                </label>
              ) : null}
              {hasPhoto ? (
                <button
                  type="button"
                  onClick={() => onInlineMedia(null)}
                  className="csc-link text-[11px]"
                >
                  Remove photo
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setPhotoOpen(false)}
                className="text-[11px] text-white/60 hover:text-white"
              >
                Done
              </button>
            </div>
          </div>

          <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
            {filteredPhotos.map((photo) => {
              const selected = inlineMedia?.src === photo.src;
              return (
                <button
                  key={photo.id}
                  type="button"
                  aria-label={`Inline photo: ${photo.alt}`}
                  title={photo.alt}
                  aria-pressed={selected}
                  className="h-14 w-24 shrink-0 overflow-hidden border-2 bg-black"
                  style={{ borderColor: selected ? "var(--csc-accent)" : "transparent" }}
                  onClick={() =>
                    onInlineMedia({
                      src: photo.src,
                      alt: photo.alt,
                      ...(currentSide === "right" ? { side: "right" } : {}),
                    })
                  }
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.src} alt="" className="h-full w-full object-cover" />
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function PitchEditor({ id }: { id: string }) {
  const router = useRouter();
  const [pitch, setPitch] = useState<PitchPayload | null>(null);
  const [name, setName] = useState("");
  const [prompt, setPrompt] = useState("");
  const [slides, setSlides] = useState<PitchSlide[] | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [uploadingInlineKey, setUploadingInlineKey] = useState<string | null>(null);
  const [libraryFilter, setLibraryFilter] = useState<PhotoFilterKey>("all");
  const [pagePassword, setPagePassword] = useState("");
  const [passwordOn, setPasswordOn] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [live, setLive] = useState(true);
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const [organizationName, setOrganizationName] = useState<string | null>(null);
  const [category, setCategory] = useState("");
  const [workstream, setWorkstream] = useState("");
  const [logo, setLogo] = useState(DEFAULT_PITCH_LOGO_ID);
  const [logos, setLogos] = useState<PitchLogo[]>([...LOGO_LIBRARY]);
  const [href, setHref] = useState("");
  const [otherVideos, setOtherVideos] = useState<LibraryVideo[]>([]);
  const savedCategory = useRef("");
  const savedWorkstream = useRef("");
  const savedLogo = useRef(DEFAULT_PITCH_LOGO_ID);
  const savedHref = useRef("");
  const slidesRef = useRef<PitchSlide[] | null>(null);
  const nameRef = useRef("");
  const promptRef = useRef("");
  const savedKey = useRef<string | null>(null);
  const saveGeneration = useRef(0);
  const saveAbort = useRef<AbortController | null>(null);
  const saveTimer = useRef<number | null>(null);
  const saveDraftRef = useRef<(reset: boolean) => Promise<void>>(async () => {});
  slidesRef.current = slides;
  nameRef.current = name;
  promptRef.current = prompt;

  function currentDraftKey() {
    const currentSlides = slidesRef.current;
    if (!currentSlides) return null;
    return pitchDraftKey({ name: nameRef.current, prompt: promptRef.current, slides: currentSlides });
  }

  function applyPitch(next: PitchPayload, message: string) {
    savedKey.current = pitchDraftKey({ name: next.name, prompt: next.prompt, slides: next.slides });
    setPitch(next);
    setName(next.name);
    setPrompt(next.prompt);
    setSlides(next.slides);
    setLive(next.live);
    setOrganizationId(next.organizationId ?? null);
    setOrganizationName(next.organizationName ?? null);
    setActiveId((current) => (next.slides.some((slide) => slide.id === current) ? current : next.slides[0]?.id ?? null));
    setStatus(message);
  }

  function queueSave(delay: number) {
    if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      saveTimer.current = null;
      void saveDraftRef.current(false);
    }, delay);
  }

  async function saveDraft(reset: boolean) {
    const currentSlides = slidesRef.current;
    if (!currentSlides) return;
    const sentKey = pitchDraftKey({ name: nameRef.current, prompt: promptRef.current, slides: currentSlides });
    if (!reset && sentKey === savedKey.current) return;
    saveAbort.current?.abort();
    const controller = new AbortController();
    saveAbort.current = controller;
    const generation = ++saveGeneration.current;
    if (!reset) setStatus("Saving…");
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
      if (generation !== saveGeneration.current) return;
      const next = data.pitch as PitchPayload;
      const latestKey = currentDraftKey();
      if (!reset && (latestKey === null || !shouldApplySavedDraft(latestKey, sentKey))) {
        queueSave(200);
        return;
      }
      applyPitch(next, reset ? "Reset." : "Saved.");
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      if (generation !== saveGeneration.current) return;
      setStatus(err instanceof Error ? err.message : "Save failed");
    }
  }
  saveDraftRef.current = saveDraft;

  useEffect(() => {
    let cancelled = false;
    savedKey.current = null;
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
      })
      .catch((err) => {
        if (!cancelled) setStatus(err instanceof Error ? err.message : "Could not load the pitch");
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
    if (key === savedKey.current) return;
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

  async function toggleLive() {
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch(`/api/pitches/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ live: !live }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not update the page");
      setLive(Boolean(data.pitch?.live));
      setStatus(data.pitch?.live ? "This pitch is live." : "This pitch is hidden.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not update the page");
    } finally {
      setSaving(false);
    }
  }

  async function replaceMedia(slide: PitchSlide, file: File, kind: "image" | "video") {
    setUploadingId(slide.id);
    setStatus(null);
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
      setStatus(kind === "video" ? "Video uploaded." : null);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Upload failed");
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
    setStatus(null);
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
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingInlineKey(null);
    }
  }

  if (!slides || !pitch) {
    return <p className="text-sm text-white/70">{status ?? "Loading pitch…"}</p>;
  }

  const deck = slides;
  const libraryVideos = uploadedLibraryVideos([
    { name, slides: deck },
    { slides: otherVideos.map((video) => ({ video: video.src, videoLabel: video.label })) },
  ]);
  const structureOpen = pitch.id !== SOBECA_PITCH_ID;

  function jump(sectionId: string) {
    setActiveId(sectionId);
    document.getElementById(`pitch-${sectionId}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function patchSlide(sectionId: string, recipe: (slide: PitchSlide) => PitchSlide) {
    setSlides((current) => {
      const next = current?.map((item) => (item.id === sectionId ? recipe(item) : item)) ?? current;
      slidesRef.current = next;
      return next;
    });
    setStatus(null);
  }

  function commit(result: SlideEdit) {
    if ("error" in result) {
      setStatus(result.error);
      return null;
    }
    slidesRef.current = result.slides;
    setSlides(result.slides);
    setStatus(null);
    return result;
  }

  function addSlide(afterId: string | null) {
    const current = slidesRef.current ?? deck;
    const result = commit(insertSlide(current, afterId));
    if (!result?.id) return;
    setActiveId(result.id);
    window.setTimeout(() => {
      document.getElementById(`pitch-${result.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 0);
  }

  function deleteSlide(slide: PitchSlide, index: number) {
    const current = slidesRef.current ?? deck;
    if (current.length <= 1) return;
    const label = slideLabel(slide).trim().slice(0, 80) || `Slide ${index + 1}`;
    if (!window.confirm(`Delete slide ${index + 1}, "${label}"?`)) return;
    const neighbor = current[index + 1]?.id ?? current[index - 1]?.id ?? null;
    if (commit(removeSlide(current, slide.id))) setActiveId(neighbor);
  }

  function revealBlock(slideId: string, blockIndex: number) {
    window.setTimeout(() => {
      document.getElementById(`block-${slideId}-${blockIndex}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 0);
  }

  return (
    <div>
      <div className="sticky top-0 z-20 flex flex-wrap items-center gap-2 border-b border-[var(--csc-row-divider)] bg-black py-3">
        <SettingsButton
          variant="primary"
          disabled={saving}
          onClick={() => {
            if (saveTimer.current !== null) {
              window.clearTimeout(saveTimer.current);
              saveTimer.current = null;
            }
            void saveDraft(false);
          }}
        >
          Save
        </SettingsButton>
        <SettingsButton
          disabled={saving}
          title={pitch.builtin ? "Return to the original deck" : "Rebuild the sections from the prompt"}
          onClick={() => {
            if (saveTimer.current !== null) {
              window.clearTimeout(saveTimer.current);
              saveTimer.current = null;
            }
            void saveDraft(true);
          }}
        >
          Reset
        </SettingsButton>
        <SettingsButton href={pitch.href} target="_blank">
          View
        </SettingsButton>
        <SettingsButton
          disabled={saving}
          onClick={() => {
            setSaving(true);
            setStatus(null);
            void fetch(`/api/pitches/${id}/duplicate`, { method: "POST" })
              .then(async (res) => {
                const data = await res.json();
                if (!res.ok) throw new Error(data.error ?? "Could not duplicate the pitch");
                router.push(`/admin/settings/pitches/${data.pitch.id}`);
              })
              .catch((err) => {
                setStatus(err instanceof Error ? err.message : "Could not duplicate the pitch");
                setSaving(false);
              });
          }}
        >
          Duplicate
        </SettingsButton>
        <SettingsButton variant={live ? "primary" : "ghost"} disabled={saving} onClick={() => void toggleLive()}>
          {live ? "Live" : "Hidden"}
        </SettingsButton>
        <SettingsButton onClick={() => setShowPassword((open) => !open)}>
          {passwordOn ? "Password on" : "Password"}
        </SettingsButton>
        {status ? <p className="text-sm text-white/70">{status}</p> : null}
      </div>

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
                setStatus(data.error ?? "Could not save the logo");
                setLogo(savedLogo.current);
                return;
              }
              savedLogo.current = data.pitch?.logo ?? nextLogo;
              setLogo(savedLogo.current);
              setStatus("Logo saved.");
            });
          }}
        />
      ) : null}

      <details className="border-b border-[var(--csc-row-divider)]">
        <summary className="cursor-pointer py-3 text-sm text-white">Brief</summary>
        <label className="block border-b border-[var(--csc-row-divider)] py-3">
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--csc-accent)]">Address</span>
          <input
            value={href}
            aria-label="Address"
            spellCheck={false}
            onChange={(event) => setHref(event.target.value)}
            onBlur={() => {
              const next = href.trim();
              if (!next || next === savedHref.current) return;
              void fetch(`/api/pitches/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ slug: next }),
              }).then(async (res) => {
                const data = await res.json();
                if (!res.ok) {
                  setStatus(data.error ?? "Could not save that address");
                  setHref(savedHref.current);
                  return;
                }
                const saved = data.pitch?.href ?? next;
                savedHref.current = saved;
                setHref(saved);
                setPitch((current) => (current ? { ...current, href: saved } : current));
              });
            }}
            className="mt-1 w-full bg-transparent font-mono text-sm text-white focus:outline-none"
          />
        </label>
        <label className="block border-b border-[var(--csc-row-divider)] py-3">
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--csc-accent)]">Internal name</span>
          <input
            value={name}
            aria-label="Internal name"
            onChange={(event) => setName(event.target.value)}
            className="mt-1 w-full bg-transparent text-sm text-white focus:outline-none"
          />
        </label>
        <div className="flex flex-wrap gap-2 border-b border-[var(--csc-row-divider)] py-3">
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
                  setStatus(data.error ?? "Could not save the work");
                  return;
                }
                savedWorkstream.current = data.pitch?.workstream ?? "";
                setWorkstream(savedWorkstream.current);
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
                  setStatus(data.error ?? "Could not save the category");
                  return;
                }
                savedCategory.current = data.pitch?.category ?? "";
                setCategory(savedCategory.current);
              });
            }}
          />
        </div>
        <label className="block py-3">
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--csc-accent)]">Prompt</span>
          <textarea
            value={prompt}
            rows={3}
            aria-label="Prompt"
            onChange={(event) => setPrompt(event.target.value)}
            className="mt-1 w-full resize-y bg-transparent text-sm leading-relaxed text-white focus:outline-none"
          />
        </label>
      </details>

      {showPassword ? (
        <form
          className="flex flex-wrap items-center gap-2 border-b border-[var(--csc-row-divider)] py-3"
          onSubmit={async (event) => {
            event.preventDefault();
            setSaving(true);
            setStatus(null);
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
              setStatus("Password saved.");
            } catch (err) {
              setStatus(err instanceof Error ? err.message : "Could not save the password");
            } finally {
              setSaving(false);
            }
          }}
        >
          <p className="text-sm text-white/70">{passwordOn ? "This page asks for a password." : "This page is public."}</p>
          <input
            type="password"
            value={pagePassword}
            autoComplete="new-password"
            aria-label="Page password"
            placeholder={passwordOn ? "New password" : "Set a password"}
            onChange={(event) => setPagePassword(event.target.value)}
            className="w-48 bg-transparent text-sm text-white focus:outline-none"
          />
          <SettingsButton type="submit" variant="primary" disabled={saving || !pagePassword.trim()}>
            Save password
          </SettingsButton>
          {passwordOn ? (
            <SettingsButton
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                setStatus(null);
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
                  setStatus("Password removed.");
                } catch (err) {
                  setStatus(err instanceof Error ? err.message : "Could not remove the password");
                } finally {
                  setSaving(false);
                }
              }}
            >
              Remove
            </SettingsButton>
          ) : null}
        </form>
      ) : null}

      <div className="sticky top-0 z-10 -mx-4 mt-3 border-b border-[var(--csc-row-divider)] bg-black px-4 py-2 lg:hidden">
        <p className="csc-eyebrow">Sections</p>
        <div className="mt-2 flex items-center gap-2 overflow-x-auto pb-1">
          {slides.map((item, index) => {
            const selected = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => jump(item.id)}
                className={`shrink-0 border px-3 py-1.5 text-xs ${
                  selected ? "border-[var(--csc-accent)] text-[var(--csc-accent)]" : "border-white/15 text-white"
                }`}
              >
                {index + 1}. {slideLabel(item)}
              </button>
            );
          })}
          {structureOpen ? (
            <SettingsButton onClick={() => addSlide(null)}>Add slide</SettingsButton>
          ) : null}
        </div>
      </div>

      <div className="mt-4 lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-8">
        <div className="sticky top-4 hidden max-h-[calc(100dvh-8rem)] lg:flex lg:flex-col">
          <nav className="csc-list min-h-0 overflow-y-auto">
            {slides.map((item, index) => {
              const selected = item.id === activeId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => jump(item.id)}
                  className="csc-list-row w-full text-left"
                  aria-current={selected ? "true" : undefined}
                  style={selected ? { outlineColor: "var(--csc-accent)" } : undefined}
                >
                  <span className="w-5 shrink-0 text-xs text-white/50">{index + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-sm text-white">{slideLabel(item)}</span>
                </button>
              );
            })}
          </nav>
          {structureOpen ? (
            <div className="pt-3">
              <SettingsButton onClick={() => addSlide(null)}>Add slide</SettingsButton>
            </div>
          ) : null}
        </div>

        <div>
          {slides.map((slide, index) => (
            <section key={slide.id} id={`pitch-${slide.id}`} className="scroll-mt-24 border-b border-[var(--csc-row-divider)] py-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="truncate text-base font-semibold text-white">
                  <span className="mr-2 text-white/40">{index + 1}</span>
                  {slideLabel(slide)}
                </h2>
                <label className="flex shrink-0 items-center gap-2 text-xs text-white/70">
                  <input
                    type="color"
                    value={slide.copyColor || DEFAULT_COPY_COLOR}
                    aria-label={`Copy color for ${slideLabel(slide)}`}
                    className="h-6 w-8 cursor-pointer bg-transparent"
                    onChange={(event) =>
                      patchSlide(slide.id, (current) => ({ ...current, copyColor: event.target.value.toUpperCase() }))
                    }
                  />
                  <span className="font-mono">{slide.copyColor || DEFAULT_COPY_COLOR}</span>
                </label>
              </div>

              <label className="mt-3 block border-b border-[var(--csc-row-divider)] pb-3">
                <span className="csc-eyebrow">Next click</span>
                <textarea
                  rows={2}
                  value={slide.bottom ?? ""}
                  aria-label={`Text at the bottom of slide ${index + 1} on the next click`}
                  placeholder="Shown at the bottom on the next click"
                  onChange={(event) => {
                    const value = event.target.value;
                    patchSlide(slide.id, (current) => ({ ...current, bottom: value ? value : undefined }));
                  }}
                  className="mt-1 w-full resize-y bg-transparent text-sm leading-snug text-white focus:outline-none"
                />
              </label>

              {structureOpen ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <SettingsButton
                    variant={slide.reveal === "steps" ? "ghost" : "primary"}
                    title="Every line is on the slide. One extra click still holds the last line."
                    onClick={() => patchSlide(slide.id, (current) => ({ ...current, reveal: undefined }))}
                  >
                    All at once
                  </SettingsButton>
                  <SettingsButton
                    variant={slide.reveal === "steps" ? "primary" : "ghost"}
                    title="Each click brings in the next line, bullet, or row."
                    onClick={() => patchSlide(slide.id, (current) => ({ ...current, reveal: "steps" }))}
                  >
                    One at a time
                  </SettingsButton>
                  <SettingsButton
                    onClick={() => {
                      const result = commit(addTextBlock(slidesRef.current ?? deck, slide.id));
                      const count = result?.slides.find((item) => item.id === slide.id)?.blocks.length ?? 0;
                      if (count) revealBlock(slide.id, count - 1);
                    }}
                  >
                    Add text
                  </SettingsButton>
                  <SettingsButton
                    onClick={() => {
                      const result = commit(addTextBlock(slidesRef.current ?? deck, slide.id, "heading2"));
                      const count = result?.slides.find((item) => item.id === slide.id)?.blocks.length ?? 0;
                      if (count) revealBlock(slide.id, count - 1);
                    }}
                  >
                    Add heading 2
                  </SettingsButton>
                  <SettingsButton
                    onClick={() => {
                      const result = commit(addTextBlock(slidesRef.current ?? deck, slide.id, "heading3"));
                      const count = result?.slides.find((item) => item.id === slide.id)?.blocks.length ?? 0;
                      if (count) revealBlock(slide.id, count - 1);
                    }}
                  >
                    Add heading 3
                  </SettingsButton>
                  <SettingsButton
                    onClick={() => {
                      const result = commit(addListBlock(slidesRef.current ?? deck, slide.id));
                      const count = result?.slides.find((item) => item.id === slide.id)?.blocks.length ?? 0;
                      if (count) revealBlock(slide.id, count - 1);
                    }}
                  >
                    Add list
                  </SettingsButton>
                  <SettingsButton
                    onClick={() => {
                      const result = commit(addTableBlock(slidesRef.current ?? deck, slide.id));
                      const count = result?.slides.find((item) => item.id === slide.id)?.blocks.length ?? 0;
                      if (count) revealBlock(slide.id, count - 1);
                    }}
                  >
                    Add table
                  </SettingsButton>
                  <SettingsButton onClick={() => addSlide(slide.id)}>Add slide</SettingsButton>
                  <SettingsButton disabled={index === 0} onClick={() => commit(moveSlide(slidesRef.current ?? deck, slide.id, -1))}>
                    Move up
                  </SettingsButton>
                  <SettingsButton
                    disabled={index === deck.length - 1}
                    onClick={() => commit(moveSlide(slidesRef.current ?? deck, slide.id, 1))}
                  >
                    Move down
                  </SettingsButton>
                  <SettingsButton
                    variant="danger"
                    disabled={deck.length < 2}
                    title={deck.length < 2 ? "A pitch needs at least one slide." : "Delete this slide"}
                    onClick={() => deleteSlide(slide, index)}
                  >
                    Delete slide
                  </SettingsButton>
                </div>
              ) : null}

              <div className="relative mt-3">
                <div className="relative h-28 w-full overflow-hidden bg-black">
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
                      aria-label="Slide background video preview"
                    />
                  ) : null}
                </div>
                <div className="absolute bottom-2 right-2 z-10 flex flex-wrap justify-end gap-1">
                  <label className="csc-link bg-black/70 px-2 py-1 text-xs">
                    {uploadingId === slide.id ? "Uploading…" : "Upload photo"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="sr-only"
                      disabled={uploadingId !== null || saving}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (file) void replaceMedia(slide, file, "image");
                      }}
                    />
                  </label>
                  <label className="csc-link bg-black/70 px-2 py-1 text-xs">
                    {uploadingId === slide.id ? "Uploading…" : slide.video ? "Replace video" : "Upload video"}
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime"
                      className="sr-only"
                      disabled={uploadingId !== null || saving}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (file) void replaceMedia(slide, file, "video");
                      }}
                    />
                  </label>
                  {slide.video ? (
                    <button
                      type="button"
                      className="csc-link bg-black/70 px-2 py-1 text-xs"
                      disabled={uploadingId !== null || saving}
                      onClick={() => patchSlide(slide.id, (current) => ({ ...current, video: undefined, videoLabel: undefined }))}
                    >
                      Remove video
                    </button>
                  ) : null}
                </div>
              </div>
              {structureOpen ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="csc-eyebrow">Color overlay</span>
                  <SettingsButton
                    variant={slide.photoOverlay === "salmon" ? "ghost" : "primary"}
                    title="Leave the photo as it was shot."
                    onClick={() => patchSlide(slide.id, (current) => ({ ...current, photoOverlay: undefined }))}
                  >
                    None
                  </SettingsButton>
                  <SettingsButton
                    variant={slide.photoOverlay === "salmon" ? "primary" : "ghost"}
                    title="Pink grade so this photo matches the salmon library photos."
                    onClick={() => patchSlide(slide.id, (current) => ({ ...current, photoOverlay: "salmon" }))}
                  >
                    Salmon
                  </SettingsButton>
                </div>
              ) : null}
              {structureOpen && slide.photoOverlay === "salmon" ? (
                <label className="mt-3 flex max-w-md items-center gap-3">
                  <span className="csc-eyebrow shrink-0">
                    Transparency {Math.round((1 - (slide.photoOverlayAmount ?? 1)) * 100)}%
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    aria-label="Overlay transparency"
                    title="0% is the full color. 100% shows the photo as it was shot."
                    value={Math.round((1 - (slide.photoOverlayAmount ?? 1)) * 100)}
                    onChange={(event) => {
                      const transparency = Number(event.target.value) / 100;
                      patchSlide(slide.id, (current) => ({
                        ...current,
                        photoOverlayAmount: Math.round((1 - transparency) * 100) / 100,
                      }));
                    }}
                    className="w-full accent-[var(--csc-accent)]"
                  />
                  <span className="csc-eyebrow shrink-0">Color</span>
                  <input
                    type="color"
                    aria-label="Overlay color"
                    title="Color of the photo grade"
                    value={slide.photoOverlayColor || SALMON_OVERLAY_COLOR}
                    className="h-6 w-8 cursor-pointer bg-transparent"
                    onChange={(event) =>
                      patchSlide(slide.id, (current) => ({
                        ...current,
                        photoOverlayColor: event.target.value.toUpperCase(),
                      }))
                    }
                  />
                  <span className="font-mono text-xs text-white/70">{slide.photoOverlayColor || SALMON_OVERLAY_COLOR}</span>
                </label>
              ) : null}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="csc-eyebrow">Library</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {PHOTO_FILTERS.map((option) => (
                    <button
                      key={option.key}
                      type="button"
                      aria-pressed={libraryFilter === option.key}
                      onClick={() => setLibraryFilter(option.key)}
                      className={`px-2 py-0.5 text-[10px] uppercase tracking-[0.16em] ${
                        libraryFilter === option.key
                          ? "border border-[var(--csc-accent)] font-bold text-white"
                          : "border border-[var(--csc-row-divider)] text-white/70 hover:text-white"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
              {libraryVideos.length > 0 ? (
                <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                  {libraryVideos.map((video) => {
                    const selected = slide.video === video.src;
                    return (
                      <button
                        key={video.src}
                        type="button"
                        aria-label={`Use ${video.label}`}
                        title={video.label}
                        aria-pressed={selected}
                        className="w-40 shrink-0 text-left"
                        onClick={() =>
                          patchSlide(slide.id, (current) => ({
                            ...current,
                            video: video.src,
                            videoLabel: video.label,
                          }))
                        }
                      >
                        <span
                          className="relative block h-16 overflow-hidden border-2"
                          style={{ borderColor: selected ? "var(--csc-accent)" : "var(--csc-row-divider)" }}
                        >
                          <video
                            src={video.src}
                            muted
                            playsInline
                            preload="metadata"
                            className="pointer-events-none h-full w-full object-cover"
                          />
                        </span>
                        <span className="mt-1 block text-[11px] leading-tight text-white/80">{video.label}</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
              <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                {filterLibraryPhotos(libraryFilter).map((photo) => {
                  const selected = slide.image === photo.src;
                  return (
                    <button
                      key={photo.id}
                      type="button"
                      aria-label={`Use ${photo.alt}`}
                      title={photo.alt}
                      aria-pressed={selected}
                      className="h-16 w-24 shrink-0 overflow-hidden border-2"
                      style={{ borderColor: selected ? "var(--csc-accent)" : "transparent" }}
                      onClick={() =>
                        patchSlide(slide.id, (current) => ({
                          ...current,
                          image: photo.src,
                          imageAlt: photo.alt,
                          video: undefined,
                          videoLabel: undefined,
                        }))
                      }
                    >
                      <GradedPhoto
                        src={photo.src}
                        alt=""
                        overlay={slide.photoOverlay}
                        amount={slide.photoOverlayAmount ?? 1}
                        color={slide.photoOverlayColor}
                        className="h-full w-full"
                      />
                    </button>
                  );
                })}
              </div>

              <div className="mt-2">
                {slide.blocks.map((block, blockIndex) => {
                  const order = structureOpen ? (
                    <BlockOrder
                      label={(BLOCK_LABEL[block.type] ?? block.type).toLowerCase()}
                      index={blockIndex}
                      count={slide.blocks.length}
                      onMove={(direction) => commit(moveBlock(slidesRef.current ?? deck, slide.id, blockIndex, direction))}
                      onRemove={() => commit(removeBlock(slidesRef.current ?? deck, slide.id, blockIndex))}
                    />
                  ) : null;

                  if (block.type === "image") {
                    if (!structureOpen) return null;
                    return (
                      <div
                        key={blockIndex}
                        id={`block-${slide.id}-${blockIndex}`}
                        className="flex items-center justify-between gap-3 border-b border-[var(--csc-row-divider)] py-2"
                      >
                        <span className="min-w-0">
                          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--csc-accent)]">
                            Image
                          </span>
                          <span className="mt-1 block truncate text-sm text-white">{block.alt}</span>
                        </span>
                        {order}
                      </div>
                    );
                  }
                  if (block.type === "list") {
                    return (
                      <div key={blockIndex} id={`block-${slide.id}-${blockIndex}`} className="border-b border-[var(--csc-row-divider)] py-2">
                        <span className="flex flex-wrap items-center justify-between gap-3">
                          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--csc-accent)]">
                            List
                          </span>
                          {order}
                        </span>
                        {block.items.map((item, itemIndex) => {
                          const itemKey = `${slide.id}-${blockIndex}-item-${itemIndex}`;
                          const currentItemMedia = block.itemMedia?.[itemIndex] ?? null;
                          function applyListItemMedia(nextMedia: ListItemMedia | null) {
                            patchSlide(slide.id, (current) => {
                              const existing = current.blocks[blockIndex];
                              if (existing?.type !== "list") return current;
                              const mediaList = Array.from(
                                { length: existing.items.length },
                                (_, idx) => (idx === itemIndex ? nextMedia : existing.itemMedia?.[idx] ?? null)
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
                              label={`Item ${itemIndex + 1}`}
                              value={item}
                              nextClick={slide.bottom?.trim() === item.trim() && item.trim().length > 0}
                              onNextClick={() => {
                                const plain = item.trim();
                                if (!plain) return;
                                patchSlide(slide.id, (current) => ({
                                  ...current,
                                  bottom: current.bottom?.trim() === plain ? undefined : plain,
                                }));
                              }}
                              inlineMedia={currentItemMedia}
                              onInlineMedia={applyListItemMedia}
                              uploadingInline={uploadingInlineKey === itemKey}
                              onUploadInlineMedia={(file) =>
                                void uploadInlinePhoto(slide.id, itemKey, file, (url, alt) =>
                                  applyListItemMedia({
                                    src: url,
                                    alt,
                                    ...(currentItemMedia?.side === "right" ? { side: "right" } : {}),
                                  })
                                )
                              }
                              tools={
                                structureOpen && block.items.length > 1 ? (
                                  <RoundButton
                                    label={`Delete item ${itemIndex + 1}`}
                                    onClick={() => commit(removeListItem(slidesRef.current ?? deck, slide.id, blockIndex, itemIndex))}
                                  >
                                    ×
                                  </RoundButton>
                                ) : undefined
                              }
                              onChange={(value) =>
                                patchSlide(slide.id, (current) => {
                                  const existing = current.blocks[blockIndex];
                                  if (existing?.type !== "list") return current;
                                  const items = existing.items.slice();
                                  items[itemIndex] = value;
                                  return updateBlock(current, blockIndex, { ...existing, items });
                                })
                              }
                            />
                          );
                        })}
                        {structureOpen ? (
                          <div className="pt-2">
                            <SettingsButton onClick={() => commit(addListItem(slidesRef.current ?? deck, slide.id, blockIndex))}>
                              Add line
                            </SettingsButton>
                          </div>
                        ) : null}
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
                        : { gridTemplateColumns: `repeat(${Math.max(block.headers.length, 1)}, minmax(0, 1fr))` };
                    return (
                      <div key={blockIndex} id={`block-${slide.id}-${blockIndex}`} className="mt-2">
                        <span className="flex flex-wrap items-center justify-between gap-3">
                          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--csc-accent)]">
                            Table
                          </span>
                          {order}
                        </span>
                        <div className={columns} style={columnStyle}>
                          {block.headers.map((header, headerIndex) => (
                            <FitText
                              key={`header-${headerIndex}`}
                              label={`Header ${headerIndex + 1}`}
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
                                  onChange={(value) =>
                                    patchSlide(slide.id, (current) => {
                                      const existing = current.blocks[blockIndex];
                                      if (existing?.type !== "table") return current;
                                      const rows = existing.rows.map((currentRow) => currentRow.slice());
                                      rows[rowIndex][cellIndex] = value;
                                      return updateBlock(current, blockIndex, { ...existing, rows });
                                    })
                                  }
                                />
                              ))}
                            </div>
                            {structureOpen && block.rows.length > 1 ? (
                              <div className="pt-2">
                                <RoundButton
                                  label={`Delete row ${rowIndex + 1}`}
                                  onClick={() => commit(removeTableRow(slidesRef.current ?? deck, slide.id, blockIndex, rowIndex))}
                                >
                                  ×
                                </RoundButton>
                              </div>
                            ) : null}
                          </div>
                        ))}
                        {structureOpen ? (
                          <div className="pt-2">
                            <SettingsButton onClick={() => commit(addTableRow(slidesRef.current ?? deck, slide.id, blockIndex))}>
                              Add row
                            </SettingsButton>
                          </div>
                        ) : null}
                      </div>
                    );
                  }
                  const blockInlineKey = `${slide.id}-${blockIndex}-inline`;
                  const currentBlockMedia: ListItemMedia | null = block.image
                    ? {
                        src: block.image,
                        alt: block.imageAlt,
                        ...(block.imageSide === "right" ? { side: "right" } : {}),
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
                        return updateBlock(current, blockIndex, cleared);
                      }
                      return updateBlock(current, blockIndex, {
                        ...existing,
                        image: nextMedia.src,
                        ...(nextMedia.alt ? { imageAlt: nextMedia.alt } : { imageAlt: undefined }),
                        ...(nextMedia.side === "right" ? { imageSide: "right" } : { imageSide: undefined }),
                      });
                    });
                  }
                  return (
                    <div key={blockIndex} id={`block-${slide.id}-${blockIndex}`}>
                      <FitText
                        label={BLOCK_LABEL[block.type] ?? block.type}
                        styleName={block.type}
                        bold={block.bold === true}
                        nextClick={
                          slide.bottom?.trim() === plainPitchText(block.text).trim() && plainPitchText(block.text).trim().length > 0
                        }
                        onNextClick={() => {
                          const plain = plainPitchText(block.text).trim();
                          if (!plain) return;
                          patchSlide(slide.id, (current) => ({
                            ...current,
                            bottom: current.bottom?.trim() === plain ? undefined : plain,
                          }));
                        }}
                        indent={
                          block.type === "heading2" || block.type === "heading3"
                            ? block.indent !== false
                            : block.type === "paragraph" && paragraphIndentChoice(slide.blocks, blockIndex)
                        }
                        onToggleIndent={
                          block.type === "heading2" || block.type === "heading3" || block.type === "paragraph"
                            ? () =>
                                patchSlide(slide.id, (current) => {
                                  const existing = current.blocks[blockIndex];
                                  if (!existing) return current;
                                  if (existing.type === "heading2" || existing.type === "heading3") {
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
                                })
                            : undefined
                        }
                        rule={block.type === "paragraph" && block.rule === true}
                        onToggleRule={
                          block.type === "paragraph"
                            ? () =>
                                patchSlide(slide.id, (current) => {
                                  const existing = current.blocks[blockIndex];
                                  if (existing?.type !== "paragraph") return current;
                                  return updateBlock(current, blockIndex, {
                                    ...existing,
                                    rule: existing.rule ? undefined : true,
                                  });
                                })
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
                            })
                          )
                        }
                        tools={order}
                        value={block.text}
                        onToggleBold={() =>
                          patchSlide(slide.id, (current) => {
                            const existing = current.blocks[blockIndex];
                            if (!existing || !("text" in existing)) return current;
                            return updateBlock(current, blockIndex, { ...existing, bold: existing.bold ? undefined : true });
                          })
                        }
                        onStyle={(style) =>
                          patchSlide(slide.id, (current) => {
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
                              ...(style === "paragraph" && existing.type === "paragraph" && existing.rule
                                ? { rule: true }
                                : {}),
                              ...(keepIndent ? { indent: existing.indent } : {}),
                              ...(existing.image ? { image: existing.image } : {}),
                              ...(existing.image && existing.imageAlt ? { imageAlt: existing.imageAlt } : {}),
                              ...(existing.image && existing.imageSide === "right" ? { imageSide: "right" } : {}),
                            });
                          })
                        }
                        onChange={(value) =>
                          patchSlide(slide.id, (current) => {
                            const existing = current.blocks[blockIndex];
                            if (!existing || !("text" in existing)) return current;
                            return updateBlock(current, blockIndex, { ...existing, text: value });
                          })
                        }
                      />
                    </div>
                  );
                })}
              </div>

              {index < deck.length - 1 ? (
                <button type="button" onClick={() => jump(deck[index + 1].id)} className="csc-link mt-3 text-sm">
                  Next: {slideLabel(deck[index + 1])}
                </button>
              ) : null}
            </section>
          ))}
        </div>
      </div>
    </div>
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
    <label className="block min-w-[12rem] flex-1">
      <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--csc-accent)]">{label}</span>
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full bg-transparent text-sm text-white focus:outline-none"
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
