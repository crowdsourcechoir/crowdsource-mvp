import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Bebas_Neue, Space_Mono } from "next/font/google";
import PitchSlideshow from "@/components/pitch/PitchSlideshow";
import PitchPasswordGate from "@/components/pitch/PitchPasswordGate";
import PitchUnavailable from "@/components/pitch/PitchUnavailable";
import { GATHER_META } from "@/lib/gather/content";
import { signedInOwner } from "@/lib/operators/current";
import { pitchGateCookie } from "@/lib/pitches/gate";
import { gatherSlides } from "@/lib/pitches/gather";
import { CROWDSOURCE_CHOIR_LOGO } from "@/lib/pitches/logo-library";
import { GATHER_PITCH_ID, pitchDescription } from "@/lib/pitches/model";
import { loadPitch } from "@/lib/pitches/service";
import { placedPitchHrefFor } from "@/lib/spaces/service";

export const dynamic = "force-dynamic";

const display = Bebas_Neue({ weight: "400", subsets: ["latin"] });
const mono = Space_Mono({ weight: ["400", "700"], subsets: ["latin"] });

export async function generateMetadata(): Promise<Metadata> {
  const pitch = await loadPitch(GATHER_PITCH_ID);
  const title = pitch ? `${pitch.title} — Crowdsource Choir at Gather Boston` : GATHER_META.title;
  const description = pitch ? pitchDescription(pitch.slides, GATHER_META.description) : GATHER_META.description;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: [{ url: GATHER_META.ogImage }],
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [GATHER_META.ogImage],
    },
  };
}

export default async function GatherPage() {
  const pitch = await loadPitch(GATHER_PITCH_ID);
  if (!pitch) {
    return (
      <PitchSlideshow
        slides={gatherSlides}
        displayClass={display.className}
        monoClass={mono.className}
        logo={CROWDSOURCE_CHOIR_LOGO}
      />
    );
  }

  if (pitch.href !== "/gather") redirect(pitch.href);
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

  return (
    <PitchSlideshow
      slides={pitch.slides}
      displayClass={display.className}
      monoClass={mono.className}
      logo={pitch.logoAsset}
    />
  );
}
