import type { LibraryPhoto, LibraryPhotoSource } from "@/lib/pitches/photo-library";

/** Filters for the one shared pitch media library. */
export type MediaLibraryFilter = "all" | "stage-events" | "book" | "site" | "videos";

export const MEDIA_LIBRARY_FILTERS: ReadonlyArray<{ key: MediaLibraryFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "stage-events", label: "Stage & Events" },
  { key: "book", label: "Book" },
  { key: "site", label: "Site" },
  { key: "videos", label: "Videos" },
];

const STAGE_EVENT_SOURCES = new Set<LibraryPhotoSource>(["event", "story", "fan-chant"]);

export function photoMatchesLibraryFilter(photo: Pick<LibraryPhoto, "source">, filter: MediaLibraryFilter): boolean {
  if (filter === "all" || filter === "videos") return filter !== "videos";
  if (filter === "book") return photo.source === "book";
  if (filter === "site") return photo.source === "site";
  return STAGE_EVENT_SOURCES.has(photo.source);
}

export function filterLibraryPhotos(
  photos: readonly LibraryPhoto[],
  filter: MediaLibraryFilter,
  query: string
): LibraryPhoto[] {
  const needle = query.trim().toLowerCase();
  return photos.filter((photo) => {
    if (!photoMatchesLibraryFilter(photo, filter)) return false;
    if (!needle) return true;
    return photo.alt.toLowerCase().includes(needle) || photo.id.toLowerCase().includes(needle);
  });
}

export function filterLibraryVideos<T extends { label: string; src: string }>(
  videos: readonly T[],
  filter: MediaLibraryFilter,
  query: string
): T[] {
  if (filter !== "all" && filter !== "videos") return [];
  const needle = query.trim().toLowerCase();
  if (!needle) return videos.slice();
  return videos.filter((video) => video.label.toLowerCase().includes(needle) || video.src.toLowerCase().includes(needle));
}
