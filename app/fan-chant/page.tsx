import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Fan Chant",
  description: "The fan-sourced soundtrack of your team.",
  robots: { index: false, follow: false },
};

export default function FanChantPitchPage() {
  return (
    <main className="min-h-[100dvh] bg-black text-white">
      <div className="mx-auto grid max-w-5xl md:grid-cols-2 md:items-start">
        <img
          src="/fan-chant/postcard.jpg"
          alt="Fan Chant on the arena screen. Your fans create it. Your crowd brings it to life."
          className="w-full md:sticky md:top-0 md:max-h-[100dvh] md:object-contain"
        />
        <img
          src="/fan-chant/postcard-back.jpg"
          alt="The back of the Fan Chant postcard. The fan-sourced soundtrack of your team."
          className="w-full"
        />
      </div>
      <article className="mx-auto max-w-3xl px-6 py-12 sm:px-10 sm:py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-white/70">Crowdsource Choir</p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-6xl">Fan Chant</h1>
        <p className="mt-6 text-2xl font-medium leading-snug sm:text-3xl">The fan-sourced soundtrack of your team.</p>
        <p className="mt-4 text-lg leading-relaxed text-white/80">
          A season-long creative partnership turning fans’ ideas into original chants the whole stadium sings.
        </p>

        <h2 className="mt-12 text-xl font-semibold underline decoration-white/80 underline-offset-4">How it works</h2>
        <ul className="mt-4 list-disc space-y-3 pl-5 text-lg leading-relaxed">
          <li>
            <span className="font-semibold italic">Fans create.</span> Fans submit chant ideas in the online Chant Garden
            and like their favorites.
          </li>
          <li>
            <span className="font-semibold italic">We produce.</span> We turn top submissions into game-ready chants the
            crowd picks up quickly.
          </li>
        </ul>

        <h2 className="mt-12 text-xl font-semibold underline decoration-white/80 underline-offset-4">
          The undeniable game-day moment
        </h2>
        <ul className="mt-4 list-disc space-y-3 pl-5 text-lg leading-relaxed">
          <li>
            <span className="font-semibold italic">Celebrate the fan.</span> Recognize the creator of the chant.
          </li>
          <li>
            <span className="font-semibold italic">Lead the chant.</span> The beat drops. The lyrics go up. The crowd
            belts out.
          </li>
          <li>
            <span className="font-semibold italic">The crowd goes nuts.</span> Thousands chant. The decibel meter maxes
            out.
          </li>
        </ul>

        <h2 className="mt-12 text-xl font-semibold underline decoration-white/80 underline-offset-4">Why it works</h2>
        <ul className="mt-4 list-disc space-y-3 pl-5 text-lg leading-relaxed">
          <li>A new game-day ritual.</li>
          <li>Stronger fan culture.</li>
          <li>A meaningful moment for sponsors.</li>
        </ul>

        <p className="mt-12 text-2xl font-medium italic">Let’s make some noise!</p>

        <div className="mt-10 flex flex-wrap items-center gap-4">
          <Link
            href="/fan-chant/play"
            className="rounded-full bg-white px-5 py-3 text-sm font-semibold uppercase tracking-[0.14em] text-black"
          >
            Open the demo
          </Link>
          <p className="text-sm text-white/60">The demo asks for a password. It works on a phone and on a computer.</p>
        </div>
        <p className="mt-16 text-xs uppercase tracking-[0.28em] text-white/50">crowdsourcechoir.com</p>
      </article>
    </main>
  );
}
