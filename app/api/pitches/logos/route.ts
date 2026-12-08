import { NextResponse } from "next/server";
import { signedInOwner } from "@/lib/operators/current";
import { listPitchLogos, registerMasterPitchLogo } from "@/lib/pitches/service";
import { supabaseAdmin } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

const BUCKET = process.env.SONG_GARDEN_MEDIA_BUCKET || "song-garden-world-media";
const MAX_LOGO_BYTES = 10 * 1024 * 1024;

function extFor(name: string, contentType: string): string {
  const fromName = /\.(png|svg|webp|jpe?g|gif)$/i.exec(name)?.[1]?.toLowerCase();
  if (fromName === "jpeg") return "jpg";
  if (fromName) return fromName;
  if (contentType.includes("svg")) return "svg";
  if (contentType.includes("webp")) return "webp";
  if (contentType.includes("gif")) return "gif";
  if (contentType.includes("jpeg") || contentType.includes("jpg")) return "jpg";
  return "png";
}

export async function GET() {
  if (!(await signedInOwner())) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  const listed = await listPitchLogos();
  return NextResponse.json(listed, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!(await signedInOwner())) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as {
    action?: string;
    name?: string;
    contentType?: string;
    size?: number;
    label?: string;
    src?: string;
    tone?: string;
  };

  if (body.action === "prepare") {
    if (!supabaseAdmin) {
      return NextResponse.json({ error: "Storage not configured." }, { status: 503 });
    }
    const rawType = typeof body.contentType === "string" ? body.contentType.trim().toLowerCase() : "";
    if (rawType && !rawType.startsWith("image/")) {
      return NextResponse.json({ error: "Upload a PNG, SVG, or WebP logo image." }, { status: 400 });
    }
    const size = Number(body.size) || 0;
    if (size <= 0 || size > MAX_LOGO_BYTES) {
      return NextResponse.json({ error: "Logo file must be under 10MB." }, { status: 400 });
    }
    const contentType = rawType || "image/png";
    const safeStem = (body.name || "logo")
      .replace(/\.[^.]+$/, "")
      .replace(/[^a-z0-9-]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase()
      .slice(0, 40) || "logo";
    const path = `pitch-decks/logos/${safeStem}-${Date.now()}.${extFor(body.name || "", contentType)}`;
    const { data, error } = await supabaseAdmin.storage.from(BUCKET).createSignedUploadUrl(path, { upsert: true });
    if (error || !data) {
      return NextResponse.json({ error: error?.message || "Could not prepare upload." }, { status: 500 });
    }
    const { data: pub } = supabaseAdmin.storage.from(BUCKET).getPublicUrl(path);
    return NextResponse.json({
      upload: { signedUrl: data.signedUrl, publicUrl: pub.publicUrl, contentType },
    });
  }

  const registered = await registerMasterPitchLogo({
    label: typeof body.label === "string" ? body.label : undefined,
    filename: typeof body.name === "string" ? body.name : undefined,
    src: typeof body.src === "string" ? body.src : "",
    tone: body.tone === "dark" ? "dark" : "light",
  });
  if (!registered.logo) {
    return NextResponse.json({ error: registered.error ?? "Could not save logo." }, { status: registered.status });
  }
  return NextResponse.json({ logo: registered.logo, logos: registered.logos });
}
