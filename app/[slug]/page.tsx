import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PublicPitchView from "@/components/pitch/PublicPitchView";
import { pitchDescription } from "@/lib/pitches/model";
import { loadPitch } from "@/lib/pitches/service";

export const dynamic = "force-dynamic";

type PageProps = { params: { slug: string } };

function rootHref(slug: string): string {
  return `/${slug}`;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  if (!/^[a-z0-9-]{1,60}$/.test(params.slug)) {
    return { title: "Not found", robots: { index: false, follow: false } };
  }
  const pitch = await loadPitch(params.slug);
  if (!pitch || pitch.href !== rootHref(params.slug)) {
    return { title: "Not found", robots: { index: false, follow: false } };
  }
  return {
    title: pitch.title,
    description: pitchDescription(pitch.slides, pitch.prompt),
    robots: { index: false, follow: false },
  };
}

/** A pitch whose public address is a root path, such as /2026-wrapped. */
export default async function RootPitchPage({ params }: PageProps) {
  if (!/^[a-z0-9-]{1,60}$/.test(params.slug)) notFound();
  const pitch = await loadPitch(params.slug);
  if (!pitch || pitch.href !== rootHref(params.slug)) notFound();
  return <PublicPitchView pitch={pitch} />;
}
