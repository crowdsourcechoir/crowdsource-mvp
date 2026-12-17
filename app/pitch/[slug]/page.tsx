import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import PublicPitchView from "@/components/pitch/PublicPitchView";
import { pitchDescription } from "@/lib/pitches/model";
import { loadPitch } from "@/lib/pitches/service";

export const dynamic = "force-dynamic";

type PageProps = { params: { slug: string } };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const pitch = await loadPitch(params.slug);
  if (!pitch) {
    return { title: "Pitch", robots: { index: false, follow: false } };
  }
  return {
    title: pitch.title,
    description: pitchDescription(pitch.slides, pitch.prompt),
    robots: { index: false, follow: false },
  };
}

export default async function PitchPage({ params }: PageProps) {
  if (!/^[a-z0-9-]{1,60}$/.test(params.slug)) notFound();
  const pitch = await loadPitch(params.slug);
  if (!pitch) notFound();
  if (pitch.href !== `/pitch/${params.slug}`) redirect(pitch.href);
  return <PublicPitchView pitch={pitch} />;
}
