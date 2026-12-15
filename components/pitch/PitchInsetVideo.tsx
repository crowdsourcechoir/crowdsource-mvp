"use client";

import { directVideoUrl, videoEmbedUrl } from "@/lib/pitches/video-source";

/** A video sitting in the slide the way a photo does. Share links play in their player. Files play in place. */
export function PitchInsetVideo({ src, label, fill = false }: { src: string; label: string; fill?: boolean }) {
  const embed = videoEmbedUrl(src);
  const file = embed ? null : directVideoUrl(src);
  if (!embed && !file) return null;
  return (
    <div className={`overflow-hidden bg-black ${fill ? "h-full" : ""}`} onPointerDown={(event) => event.stopPropagation()}>
      {embed ? (
        <span className={`relative block ${fill ? "h-full" : "aspect-video"}`}>
          <iframe
            src={embed}
            title={label || "Video"}
            className="absolute inset-0 h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </span>
      ) : (
        <video
          src={file ?? undefined}
          className={fill ? "h-full w-full object-cover" : "block w-full"}
          controls
          playsInline
          muted
          loop
          autoPlay
          preload="metadata"
          aria-label={label || "Video"}
        />
      )}
    </div>
  );
}
