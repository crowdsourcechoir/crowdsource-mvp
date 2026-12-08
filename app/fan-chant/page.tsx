import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { Bebas_Neue, Space_Mono } from "next/font/google";
import PitchSlideshow from "@/components/pitch/PitchSlideshow";
import PitchPasswordGate from "@/components/pitch/PitchPasswordGate";
import PitchUnavailable from "@/components/pitch/PitchUnavailable";
import { pitchGateCookie } from "@/lib/pitches/gate";
import { FAN_CHANT_ID, pitchDescription } from "@/lib/pitches/model";
import { loadPitch } from "@/lib/pitches/service";
import { placedPitchHrefFor } from "@/lib/spaces/service";
import { signedInOwner } from "@/lib/operators/current";

export const dynamic = "force-dynamic";

const display = Bebas_Neue({ weight: "400", subsets: ["latin"] });
const mono = Space_Mono({ weight: ["400", "700"], subsets: ["latin"] });

export async function generateMetadata(): Promise<Metadata> {
  const pitch = await loadPitch(FAN_CHANT_ID);
  if (!pitch) return { title: "Fan Chant", robots: { index: false, follow: false } };
  return {
    title: pitch.title,
    description: pitchDescription(pitch.slides, pitch.prompt),
    robots: { index: false, follow: false },
  };
}

export default async function FanChantPitchPage() {
  const pitch = await loadPitch(FAN_CHANT_ID);
  if (!pitch) notFound();
  if (pitch.href !== "/fan-chant") redirect(pitch.href);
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
