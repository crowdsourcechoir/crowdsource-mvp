import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { Bebas_Neue, Space_Mono } from "next/font/google";
import PitchSlideshow from "@/components/pitch/PitchSlideshow";
import WrappedCarousel from "@/components/pitch/WrappedCarousel";
import PitchPasswordGate from "@/components/pitch/PitchPasswordGate";
import PitchUnavailable from "@/components/pitch/PitchUnavailable";
import PitchDeck from "@/app/sobeca-song-garden/PitchDeck";
import { pitchGateCookie } from "@/lib/pitches/gate";
import { pitchDescription, SOBECA_PITCH_ID, WRAPPED_2026_ID } from "@/lib/pitches/model";
import { loadPitch } from "@/lib/pitches/service";
import { placedPitchHrefFor } from "@/lib/spaces/service";
import { signedInOwner } from "@/lib/operators/current";

export const dynamic = "force-dynamic";

const display = Bebas_Neue({ weight: "400", subsets: ["latin"] });
const mono = Space_Mono({ weight: ["400", "700"], subsets: ["latin"] });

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
  const placed = await placedPitchHrefFor(pitch.id);
  if (placed) redirect(placed);

  const owner = await signedInOwner();
  if (!pitch.live && !owner) return <PitchUnavailable title={pitch.title} logo={pitch.logoAsset} />;

  if (pitch.passwordHash) {
    const cookie = pitchGateCookie({ id: pitch.id, href: pitch.href, passwordHash: pitch.passwordHash });
    const token = (await cookies()).get(cookie.name)?.value;
    if (token !== cookie.value) {
      return <PitchPasswordGate title={pitch.title} pitchId={pitch.id} logo={pitch.logoAsset} />;
    }
  }

  if (pitch.id === SOBECA_PITCH_ID) {
    return <PitchDeck slides={pitch.slides} displayClass={display.className} monoClass={mono.className} />;
  }
  if (pitch.id === WRAPPED_2026_ID) {
    return (
      <WrappedCarousel
        slides={pitch.slides}
        displayClass={display.className}
        monoClass={mono.className}
        logo={pitch.logoAsset}
      />
    );
  }
  return <PitchSlideshow slides={pitch.slides} displayClass={display.className} monoClass={mono.className} logo={pitch.logoAsset} />;
}
