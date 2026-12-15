"use client";

import { useState } from "react";

export default function PasswordGate({ team = "fan-chant", name = "Fan Chant" }: { team?: string; name?: string }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/fan-chant/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, team }),
      });
      if (!res.ok) {
        setError("That password did not match.");
        return;
      }
      window.location.reload();
    } catch {
      setError("Could not check the password.");
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-black px-6 text-white">
      <form onSubmit={submit} className="w-full max-w-sm text-center">
        <div className="mb-8 flex flex-col items-center gap-4">
          <img src="/brand/crowdsource-choir-logo.png" alt="Crowdsource Choir" className="h-8 w-auto" />
          <img src="/brand/fan-chant/retro-white.png" alt="Fan Chant" className="h-16 w-auto" />
        </div>
        <h1 className="text-3xl font-semibold">{name}</h1>
        <p className="mt-3 text-sm text-white/70">Enter the password to watch, heart, and record chants.</p>
        <input
          type="password"
          value={password}
          autoFocus
          onChange={(event) => setPassword(event.target.value)}
          className="mt-6 w-full border border-white/20 bg-black px-3 py-3 text-white focus:border-white focus:outline-none"
          aria-label="Password"
        />
        {error ? <p className="mt-3 text-sm text-white">{error}</p> : null}
        <button
          type="submit"
          disabled={sending || !password.trim()}
          className="mt-4 rounded-full bg-white px-5 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-black disabled:opacity-50"
        >
          {sending ? "Checking…" : "Come in"}
        </button>
      </form>
    </main>
  );
}
