"use client";

/* eslint-disable @next/next/no-img-element -- brand marks on the entry screen */
import { useEffect, useState } from "react";
import { DEFAULT_CONTRIBUTION_CONSENT_TEXT } from "@/lib/participant-journey/contribution-consent";

function storageKey(teamId: string): string {
  return `fan-chant-permission:${teamId}`;
}

/** The same permission the Song Garden journey asks for before a fan continues. */
export default function FanChantEntry({
  teamId,
  name,
  children,
}: {
  teamId: string;
  name: string;
  children: React.ReactNode;
}) {
  const [accepted, setAccepted] = useState<boolean | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    setAccepted(window.sessionStorage.getItem(storageKey(teamId)) === "1");
  }, [teamId]);

  if (accepted === null) return <main className="min-h-[100dvh] bg-black" />;
  if (accepted) return <>{children}</>;

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-black px-6 text-white">
      <form
        className="w-full max-w-sm text-center"
        onSubmit={(event) => {
          event.preventDefault();
          if (!checked) return;
          window.sessionStorage.setItem(storageKey(teamId), "1");
          setAccepted(true);
        }}
      >
        <div className="mb-8 flex flex-col items-center gap-4">
          <img src="/brand/crowdsource-choir-logo.png" alt="Crowdsource Choir" className="h-8 w-auto" />
          <img src="/brand/fan-chant/retro-white.png" alt="Fan Chant" className="h-16 w-auto" />
        </div>
        <h1 className="text-3xl font-semibold">{name}</h1>
        <label className="mt-6 flex items-start gap-2.5 border-t border-white/10 pt-4 text-left">
          <input
            type="checkbox"
            checked={checked}
            onChange={(event) => setChecked(event.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0"
            style={{ accentColor: "var(--csc-accent, #CFFF81)" }}
          />
          <span className="font-mono text-[11px] leading-snug text-white/55">{DEFAULT_CONTRIBUTION_CONSENT_TEXT}</span>
        </label>
        <button
          type="submit"
          disabled={!checked}
          className="mt-4 w-full rounded-2xl bg-white px-6 py-3 text-sm font-semibold text-black disabled:cursor-not-allowed disabled:opacity-40"
        >
          Enter
        </button>
      </form>
    </main>
  );
}
