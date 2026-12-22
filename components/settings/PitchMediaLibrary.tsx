"use client";

import { useEffect, useMemo, useState } from "react";
import { GradedPhoto, GradedVideo } from "@/components/pitch/GradedPhoto";
import type { LibraryPhoto } from "@/lib/pitches/photo-library";
import type { LibraryVideo } from "@/lib/pitches/video-library";
import {
  MEDIA_LIBRARY_FILTERS,
  filterLibraryPhotos,
  filterLibraryVideos,
  type MediaLibraryFilter,
} from "@/lib/pitches/media-library";
import { SALMON_OVERLAY_COLOR } from "@/lib/pitches/photo-overlay";
import { ToggleRow } from "@/components/settings/ui";

export function PitchMediaLibrary({
  title,
  photos,
  videos,
  selectedPhoto,
  selectedVideo,
  allowVideo,
  videosOnly = false,
  overlay,
  uploading,
  statusMessage = null,
  onClose,
  onPickPhoto,
  onPickVideo,
  onUploadPhoto,
  onUploadVideo,
  onUseUrl,
  onRemoveVideo,
  onOverlay,
  backgroundScope,
}: {
  title: string;
  photos: readonly LibraryPhoto[];
  videos: readonly LibraryVideo[];
  selectedPhoto?: string;
  selectedVideo?: string;
  allowVideo: boolean;
  /** Inset video: upload, paste a URL, or pick a video. Photos stay hidden. */
  videosOnly?: boolean;
  overlay?: { enabled: boolean; amount: number; color?: string };
  uploading: boolean;
  /** Shown in the dialog so upload errors aren’t hidden behind the modal. */
  statusMessage?: string | null;
  onClose: () => void;
  onPickPhoto: (photo: LibraryPhoto) => void;
  onPickVideo?: (video: LibraryVideo) => void;
  onUploadPhoto: (file: File) => void;
  onUploadVideo?: (file: File) => void;
  onUseUrl?: (url: string) => void;
  onRemoveVideo?: () => void;
  onOverlay?: (next: { enabled: boolean; amount: number; color?: string }) => void;
  /** Slide background: save this photo or video on every slide. */
  backgroundScope?: { all: boolean; onChange: (all: boolean) => void };
}) {
  const [filter, setFilter] = useState<MediaLibraryFilter>(videosOnly ? "videos" : "all");
  const [query, setQuery] = useState("");
  const [url, setUrl] = useState("");
  const shownPhotos = useMemo(() => filterLibraryPhotos(photos, filter, query), [photos, filter, query]);
  const shownVideos = useMemo(
    () => (allowVideo ? filterLibraryVideos(videos, filter, query) : []),
    [allowVideo, videos, filter, query]
  );

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center">
      <button type="button" aria-label="Close media library" className="absolute inset-0 bg-black/75" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative z-10 flex max-h-[88dvh] w-full max-w-4xl flex-col border border-[var(--csc-row-divider)] bg-[var(--csc-shell-bg)] p-4 text-white shadow-2xl sm:rounded-lg sm:p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="csc-eyebrow">Media library</p>
            <h2 className="mt-1 text-lg font-semibold">{title}</h2>
          </div>
          <button type="button" onClick={onClose} className="text-xs text-white/60 hover:text-white">
            Done
          </button>
        </div>
        {backgroundScope ? (
          <div className="mt-3">
            <ToggleRow
              label="Keep on all slides"
              hint={
                backgroundScope.all
                  ? "This background is saved on every slide. Later changes follow."
                  : "Save this background on every slide."
              }
              checked={backgroundScope.all}
              onChange={backgroundScope.onChange}
            />
          </div>
        ) : null}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={videosOnly ? "Search videos" : "Search photos and videos"}
            aria-label="Search media"
            className="min-w-[12rem] flex-1 rounded border border-white/15 bg-black px-2.5 py-1.5 text-sm text-white placeholder:text-white/35 focus:border-[var(--csc-accent)] focus:outline-none"
          />
          <label className="csc-link cursor-pointer text-xs font-medium">
            {uploading ? "Uploading…" : "Upload"}
            <input
              type="file"
              accept={
                videosOnly
                  ? "video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                  : allowVideo
                    ? "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                    : "image/jpeg,image/png,image/webp,image/gif"
              }
              className="sr-only"
              disabled={uploading}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                if ((videosOnly || file.type.startsWith("video/") || /\.(mp4|webm|mov)$/i.test(file.name)) && onUploadVideo) {
                  onUploadVideo(file);
                } else {
                  onUploadPhoto(file);
                }
              }}
            />
          </label>
        </div>

        {statusMessage ? (
          <p
            role="status"
            aria-live="polite"
            className={`mt-3 rounded border px-3 py-2 text-sm ${
              uploading
                ? "border-[var(--csc-accent)]/40 text-[var(--csc-accent)]"
                : "border-amber-500/50 bg-amber-950/40 text-amber-100"
            }`}
          >
            {statusMessage}
          </p>
        ) : null}

        {videosOnly ? null : (
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Media filters">
          {MEDIA_LIBRARY_FILTERS.filter((option) => allowVideo || option.key !== "videos").map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={filter === option.key}
              onClick={() => setFilter(option.key)}
              className={`rounded border px-2 py-0.5 text-xs ${
                filter === option.key
                  ? "border-[var(--csc-accent)] font-medium text-[var(--csc-accent)]"
                  : "border-white/15 text-white/65 hover:text-white"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        )}

        {onUseUrl ? (
          <form
            className="mt-3 flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              onUseUrl(url);
            }}
          >
            <input
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://… or a YouTube or Vimeo link"
              aria-label="Video URL"
              className="min-w-0 flex-1 rounded border border-white/15 bg-black px-2.5 py-1.5 text-sm text-white placeholder:text-white/35 focus:border-[var(--csc-accent)] focus:outline-none"
            />
            <button type="submit" className="csc-link text-xs font-medium">
              Use URL
            </button>
          </form>
        ) : null}

        <div className="mt-3 min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
          {(videosOnly || filter === "videos") && shownVideos.length === 0 ? (
            <p className="text-sm text-white/55">
              {videosOnly
                ? "Upload a video or paste a link. Videos already on a pitch show up here."
                : "No videos match that search."}
            </p>
          ) : null}
          {shownVideos.length > 0 ? (
            <div>
              <p className="text-xs font-medium text-white/55">Videos</p>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {shownVideos.map((video) => {
                  const selected = selectedVideo === video.src;
                  return (
                    <button
                      key={video.src}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onPickVideo?.(video)}
                      className="text-left"
                    >
                      <span
                        className="relative block aspect-video overflow-hidden rounded border-2 bg-black"
                        style={{ borderColor: selected ? "var(--csc-accent)" : "var(--csc-row-divider)" }}
                      >
                        <GradedVideo
                          src={video.src}
                          overlay={overlay?.enabled ? "salmon" : undefined}
                          amount={overlay?.amount ?? 1}
                          color={overlay?.color}
                          className="h-full w-full"
                        />
                        <span className="absolute left-1.5 top-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[10px] text-white">
                          Video
                        </span>
                      </span>
                      <span className="mt-1 block truncate text-[11px] text-white/75">{video.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {!videosOnly && filter !== "videos" ? (
            <div>
              <p className="text-xs font-medium text-white/55">Photos ({shownPhotos.length})</p>
              {shownPhotos.length === 0 ? (
                <p className="mt-2 text-sm text-white/55">No photos match that search.</p>
              ) : (
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {shownPhotos.map((photo) => {
                    const selected = !selectedVideo && selectedPhoto === photo.src;
                    return (
                      <button key={photo.id} type="button" aria-pressed={selected} onClick={() => onPickPhoto(photo)} className="text-left">
                        <span
                          className="relative block aspect-video overflow-hidden rounded border-2 bg-black"
                          style={{ borderColor: selected ? "var(--csc-accent)" : "transparent" }}
                        >
                          <GradedPhoto
                            src={photo.src}
                            alt=""
                            overlay={overlay?.enabled ? "salmon" : undefined}
                            amount={overlay?.amount ?? 1}
                            color={overlay?.color}
                            className="h-full w-full"
                            imgClassName="!object-contain"
                          />
                        </span>
                        <span className="mt-1 block truncate text-[11px] text-white/70">{photo.alt}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}
        </div>

        {allowVideo && onOverlay ? (
          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-[var(--csc-row-divider)] pt-3">
            <span className="text-xs font-medium text-white/60">Color overlay</span>
            <button
              type="button"
              aria-pressed={overlay?.enabled === true}
              onClick={() =>
                onOverlay({
                  enabled: !overlay?.enabled,
                  amount: overlay?.amount ?? 1,
                  color: overlay?.color,
                })
              }
              className={`rounded border px-2 py-0.5 text-xs ${
                overlay?.enabled
                  ? "border-[var(--csc-accent)] text-[var(--csc-accent)]"
                  : "border-white/15 text-white/65"
              }`}
            >
              {overlay?.enabled ? "Tint on" : "Tint off"}
            </button>
            {overlay?.enabled ? (
              <>
                <span
                  aria-hidden="true"
                  className="h-4 w-4 rounded-full border border-white/30"
                  style={{ background: overlay.color || SALMON_OVERLAY_COLOR }}
                />
                <label className="flex items-center gap-2 text-xs text-white/65">
                  Transparency {Math.round((1 - overlay.amount) * 100)}%
                  <input
                    type="range"
                    min={0}
                    max={100}
                    aria-label="Overlay transparency"
                    value={Math.round((1 - overlay.amount) * 100)}
                    onChange={(event) =>
                      onOverlay({
                        enabled: true,
                        amount: Math.round((1 - Number(event.target.value) / 100) * 100) / 100,
                        color: overlay.color,
                      })
                    }
                    className="w-28 accent-[var(--csc-accent)]"
                  />
                </label>
                <input
                  type="color"
                  aria-label="Overlay color"
                  value={overlay.color || SALMON_OVERLAY_COLOR}
                  className="h-5 w-6 cursor-pointer bg-transparent"
                  onChange={(event) =>
                    onOverlay({ enabled: true, amount: overlay.amount, color: event.target.value.toUpperCase() })
                  }
                />
              </>
            ) : null}
            {selectedVideo && onRemoveVideo ? (
              <button type="button" onClick={onRemoveVideo} className="text-xs text-white/60 hover:text-white">
                Remove video
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
