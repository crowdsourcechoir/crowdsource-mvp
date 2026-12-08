import { CROWDSOURCE_CHOIR_LOGO, type PitchLogo } from "@/lib/pitches/logo-library";

export default function PitchUnavailable({
  title,
  logo,
}: {
  title: string;
  logo?: PitchLogo;
}) {
  const activeLogo = logo ?? CROWDSOURCE_CHOIR_LOGO;
  const coBranded = activeLogo.coBrandCrowdsourceChoir && activeLogo.id !== CROWDSOURCE_CHOIR_LOGO.id;

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-black px-6 text-center text-white">
      <div>
        {coBranded ? (
          <div className="mb-8 flex flex-col items-center gap-3">
            <span className={activeLogo.tone === "dark" ? "inline-block bg-white px-4 py-2" : "inline-block"}>
              <img src={activeLogo.src} alt={activeLogo.alt} className="mx-auto h-16 w-auto sm:h-20" />
            </span>
            <img src={CROWDSOURCE_CHOIR_LOGO.src} alt={CROWDSOURCE_CHOIR_LOGO.alt} className="mx-auto h-6 w-auto opacity-85" />
          </div>
        ) : (
          <img src={CROWDSOURCE_CHOIR_LOGO.src} alt={CROWDSOURCE_CHOIR_LOGO.alt} className="mx-auto mb-8 h-10 w-auto" />
        )}
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mt-2 text-sm text-white/70">This page is not live.</p>
      </div>
    </main>
  );
}
