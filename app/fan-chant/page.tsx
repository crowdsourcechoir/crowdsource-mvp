import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Fan Chant",
  description: "Your fans create it. Your crowd brings it to life.",
  robots: { index: false, follow: false },
};

export default function FanChantPitchPage() {
  return (
    <main className="min-h-[100dvh] bg-black text-white">
      <div className="mx-auto grid max-w-6xl md:grid-cols-[minmax(0,420px)_minmax(0,1fr)] md:items-start">
        <img
          src="/fan-chant/postcard.jpg"
          alt="Fan Chant on the arena screen. Your fans create it. Your crowd brings it to life."
          className="w-full md:sticky md:top-0 md:max-h-[100dvh] md:object-contain"
        />
        <article className="px-6 py-10 sm:px-10 sm:py-16">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-white/70">Crowdsource Choir</p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-6xl">Fan Chant</h1>
          <p className="mt-6 max-w-xl text-2xl font-medium leading-snug sm:text-3xl">Your fans create it.</p>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-white/80">
            Between games, the Chant Garden stays open. A fan opens it on their phone, watches the people who already
            chanted, hearts the ones they love, and records a short video of their own. Face and voice, ready for the
            screen.
          </p>
          <p className="mt-10 max-w-xl text-2xl font-medium leading-snug sm:text-3xl">Your crowd brings it to life.</p>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-white/80">
            On Rivalry Night, those videos go up in the building. The hearts show which ones are leading. The team
            chooses what the arena actually plays.
          </p>
          <div className="mt-10 overflow-hidden">
            <img src="/fan-chant/crowd.jpg" alt="A crowd with their hands up, facing the dark arena screen." className="w-full" />
          </div>
          <p className="mt-8 max-w-xl text-lg leading-relaxed text-white/80">
            The garden lasts the season. A game is one night inside it. The same videos a fan hearted on the train are
            the ones that can fill the screen at tip-off.
          </p>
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
      </div>
    </main>
  );
}
