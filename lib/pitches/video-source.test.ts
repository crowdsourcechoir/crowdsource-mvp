import assert from "node:assert/strict";
import { directVideoUrl, videoEmbedUrl } from "./video-source";

assert.equal(directVideoUrl("  https://cdn.example/loop.mp4  "), "https://cdn.example/loop.mp4");
assert.equal(directVideoUrl("/pitch/library/loop.mp4"), "/pitch/library/loop.mp4");
assert.equal(directVideoUrl("javascript:alert(1)"), null);
assert.equal(directVideoUrl("http://cdn.example/loop.mp4"), null);
assert.equal(directVideoUrl("   "), null);

assert.equal(
  videoEmbedUrl("https://youtu.be/dQw4w9WgXcQ"),
  "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"
);
assert.equal(
  videoEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=12"),
  "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"
);
assert.equal(
  videoEmbedUrl("https://www.youtube.com/shorts/dQw4w9WgXcQ"),
  "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"
);
assert.equal(videoEmbedUrl("https://vimeo.com/123456789"), "https://player.vimeo.com/video/123456789");
assert.equal(videoEmbedUrl("https://cdn.example/loop.mp4"), null);
assert.equal(videoEmbedUrl("javascript:alert(1)"), null);

console.log("video source ok");
