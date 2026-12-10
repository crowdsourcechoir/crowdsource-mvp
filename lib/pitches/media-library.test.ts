import assert from "node:assert/strict";
import { filterLibraryPhotos, filterLibraryVideos } from "./media-library";
import type { LibraryPhoto } from "./photo-library";

const photos: LibraryPhoto[] = [
  { id: "arena", src: "/a.jpg", alt: "Packed arena under purple light", source: "event" },
  { id: "book-room", src: "/b.jpg", alt: "A room from the book", source: "book" },
  { id: "site-stage", src: "/c.jpg", alt: "Band on the website stage", source: "site" },
  { id: "story", src: "/d.jpg", alt: "Fan leads the chant", source: "story" },
];

assert.equal(filterLibraryPhotos(photos, "all", "").length, 4);
assert.deepEqual(
  filterLibraryPhotos(photos, "stage-events", "").map((photo) => photo.id),
  ["arena", "story"]
);
assert.deepEqual(
  filterLibraryPhotos(photos, "book", "room").map((photo) => photo.id),
  ["book-room"]
);
assert.equal(filterLibraryPhotos(photos, "videos", "").length, 0);
assert.deepEqual(
  filterLibraryVideos(
    [
      { src: "/v.mp4", label: "Crowd roar" },
      { src: "/w.mp4", label: "Quiet hall" },
    ],
    "videos",
    "roar"
  ).map((video) => video.label),
  ["Crowd roar"]
);
assert.equal(filterLibraryVideos([{ src: "/v.mp4", label: "Crowd roar" }], "book", "").length, 0);

console.log("media library filters ok");
