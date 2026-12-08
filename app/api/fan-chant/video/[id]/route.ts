import { NextResponse } from "next/server";
import { demoUnlocked } from "@/lib/fan-chant/access";
import { readVideo } from "@/lib/fan-chant/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: { id: string } }) {
  if (!(await demoUnlocked())) {
    return NextResponse.json({ error: "Password required." }, { status: 401 });
  }
  const video = await readVideo(context.params.id);
  if (!video) return NextResponse.json({ error: "No video." }, { status: 404 });
  const bytes = new Uint8Array(video.bytes);
  const total = bytes.byteLength;
  const shared = {
    "Content-Type": video.mimeType,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
  };
  const range = request.headers.get("range");
  const match = range ? /^bytes=(\d*)-(\d*)$/.exec(range.trim()) : null;
  if (match && total > 0) {
    const start = match[1] ? Number(match[1]) : Math.max(0, total - Number(match[2] || 0));
    const end = match[2] && match[1] ? Number(match[2]) : total - 1;
    if (start <= end && start < total) {
      const slice = bytes.subarray(start, Math.min(end, total - 1) + 1);
      return new NextResponse(slice, {
        status: 206,
        headers: {
          ...shared,
          "Content-Range": `bytes ${start}-${start + slice.byteLength - 1}/${total}`,
          "Content-Length": String(slice.byteLength),
        },
      });
    }
  }
  return new NextResponse(bytes, {
    headers: { ...shared, "Content-Length": String(total) },
  });
}
